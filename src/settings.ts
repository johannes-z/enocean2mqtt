import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { parse, stringify, type ScalarTag } from 'yaml';
import type { GeneralSettings, HomeAssistantSettings, TransportSettings } from './config';
import type { MqttSettings } from './mqtt';
import { formatEnOceanId, isRecord } from './util';

export interface PersistedConfiguration {
  version?: 1;
  general?: { startId?: string | number };
  mqtt?: Record<string, unknown>;
  transport?: Partial<TransportSettings>;
  homeassistant?: Partial<HomeAssistantSettings>;
  devices?: Record<string, unknown>;
  ignoredDevices?: Array<string | number>;
}

const writeQueues = new Map<string, Promise<void>>();

class SecretReference {
  constructor(readonly key: string) {}
}

const secretTag: ScalarTag = {
  tag: '!secret',
  identify: (value) => value instanceof SecretReference,
  resolve: (key) => new SecretReference(key),
  stringify: (node) => stringify((node.value as SecretReference).key).trimEnd(),
};

function validateSection(data: Record<string, unknown>, key: string): void {
  if (data[key] !== undefined && !isRecord(data[key])) {
    throw new Error(`Invalid configuration section: ${key}`);
  }
}

function stringifyYaml(value: unknown): string {
  return stringify(value, { customTags: [secretTag], indent: 2 });
}

function parseDocument(text: string, filePath: string): PersistedConfiguration {
  const data: unknown = parse(text, { customTags: [secretTag] });
  if (!isRecord(data)) throw new Error(`Invalid configuration file: ${filePath}`);
  if (data.version !== undefined && data.version !== 1) {
    throw new Error(`Unsupported configuration version: ${JSON.stringify(data.version)}`);
  }
  validateSection(data, 'mqtt');
  validateSection(data, 'transport');
  validateSection(data, 'homeassistant');
  validateSection(data, 'general');
  validateSection(data, 'devices');
  return data as PersistedConfiguration;
}

function isFileNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

async function readSecretFile(filePath: string): Promise<Record<string, unknown> | undefined> {
  let text: string;
  try {
    text = await readFile(filePath, 'utf8');
  } catch (error) {
    if (isFileNotFound(error)) return undefined;
    throw error;
  }
  const data: unknown = Bun.YAML.parse(text);
  if (!isRecord(data)) throw new Error(`Invalid secrets file: ${filePath}`);
  return data;
}

async function writeFileAtomically(filePath: string, content: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const temporaryPath = join(dirname(filePath), `.${randomUUID()}.${basename(filePath)}`);
  try {
    await writeFile(temporaryPath, content, { encoding: 'utf8', mode: 0o600 });
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

async function resolveSecrets(
  configuration: PersistedConfiguration,
  filePath: string,
): Promise<PersistedConfiguration> {
  const mqtt = configuration.mqtt;
  if (!mqtt) return configuration;
  const resolvedMqtt = { ...mqtt };
  let secrets: Record<string, unknown> | undefined;
  let changed = false;
  for (const field of ['username', 'password'] as const) {
    const value = mqtt[field];
    if (value instanceof SecretReference) {
      const key = value.key;
      const secretFilePath = join(dirname(filePath), 'secrets.yaml');
      secrets ??= await readSecretFile(secretFilePath);
      if (!secrets) throw new Error(`Missing secrets file: ${secretFilePath}`);
      if (!Object.hasOwn(secrets, key)) throw new Error(`Missing secret: ${key}`);
      resolvedMqtt[field] = secrets[key];
      changed = true;
    }
  }

  if (!changed) return configuration;
  return {
    ...configuration,
    mqtt: resolvedMqtt,
  };
}

export async function loadConfiguration(filePath: string): Promise<PersistedConfiguration> {
  try {
    return resolveSecrets(parseDocument(await readFile(filePath, 'utf8'), filePath), filePath);
  } catch (error) {
    if (!isFileNotFound(error)) throw error;
    return {};
  }
}

async function writeSecretFile(filePath: string, key: string, value: string): Promise<void> {
  const secrets = (await readSecretFile(filePath)) ?? {};
  if (secrets[key] === value) return;
  secrets[key] = value;
  await writeFileAtomically(filePath, stringifyYaml(secrets));
}

async function writeConfiguration(
  filePath: string,
  configuration: PersistedConfiguration,
): Promise<void> {
  const data: PersistedConfiguration = { ...configuration, version: 1 };
  const secretFilePath = join(dirname(filePath), 'secrets.yaml');
  for (const [field, key] of [
    ['username', 'mqtt_username'],
    ['password', 'mqtt_password'],
  ] as const) {
    const value = data.mqtt?.[field];
    if (typeof value === 'string' && value) {
      await writeSecretFile(secretFilePath, key, value);
      data.mqtt = { ...data.mqtt, [field]: new SecretReference(key) };
    }
  }
  await writeFileAtomically(filePath, stringifyYaml(data));
}

export async function updateConfiguration(
  filePath: string,
  update: (settings: PersistedConfiguration) => void,
): Promise<void> {
  const previous = writeQueues.get(filePath) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const settings = await loadConfiguration(filePath);
      update(settings);
      await writeConfiguration(filePath, settings);
    });
  const settled = next.catch(() => undefined);
  writeQueues.set(filePath, settled);
  void settled.then(() => {
    if (writeQueues.get(filePath) === settled) writeQueues.delete(filePath);
  });
  await next;
}

export async function saveMqttSettings(filePath: string, settings: MqttSettings): Promise<void> {
  await updateConfiguration(filePath, (stored) => {
    stored.mqtt = { ...settings };
  });
}

export async function saveTransportSettings(
  filePath: string,
  settings: TransportSettings,
): Promise<void> {
  await updateConfiguration(filePath, (stored) => {
    stored.transport = settings;
  });
}

export async function saveHomeAssistantSettings(
  filePath: string,
  settings: HomeAssistantSettings,
): Promise<void> {
  await updateConfiguration(filePath, (stored) => {
    stored.homeassistant = settings;
  });
}

export async function saveGeneralSettings(
  filePath: string,
  settings: GeneralSettings,
): Promise<void> {
  await updateConfiguration(filePath, (stored) => {
    stored.general = {
      ...stored.general,
      startId: formatEnOceanId(settings.startId),
    };
  });
}
