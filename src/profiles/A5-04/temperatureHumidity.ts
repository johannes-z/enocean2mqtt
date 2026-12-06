import { isRecord } from '../../util';
import type { EepProfile, JsonValue, ProfilePacket, ProfileStateField } from '../types';

type TemperatureHumidityState = {
  temperature: number;
  humidity: number;
  db0_1?: boolean;
};

interface TemperatureHumidityProfileOptions {
  id: 'A5-04-01' | 'A5-04-02';
  description: string;
  temperatureRange: { min: number; max: number };
  decodeTemperature: (db1: number) => number;
  requireZeroDb3: boolean;
}

export function createTemperatureHumidityProfile({
  id,
  description,
  temperatureRange,
  decodeTemperature,
  requireZeroDb3,
}: TemperatureHumidityProfileOptions): EepProfile {
  function readOnly(): never {
    throw new Error(`${id} temperature and humidity sensors are read-only`);
  }

  function state(value: unknown, field: ProfileStateField): TemperatureHumidityState {
    if (!isRecord(value)) throw new Error(`Invalid ${field} for ${id}`);
    const { temperature, humidity, db0_1 } = value;
    if (
      typeof temperature !== 'number' ||
      !Number.isFinite(temperature) ||
      temperature < temperatureRange.min ||
      temperature > temperatureRange.max ||
      typeof humidity !== 'number' ||
      !Number.isFinite(humidity) ||
      humidity < 0 ||
      humidity > 100 ||
      (db0_1 !== undefined && typeof db0_1 !== 'boolean')
    ) {
      throw new Error(`Invalid ${field} for ${id}`);
    }
    return { temperature, humidity, ...(db0_1 === undefined ? {} : { db0_1 }) };
  }

  function decode(packet: ProfilePacket): TemperatureHumidityState | undefined {
    const data = Array.from(packet.payload);
    if (
      packet.RORG !== 0xa5 ||
      packet.teachIn ||
      data.length !== 4 ||
      data.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255) ||
      (requireZeroDb3 && data[0] !== 0) ||
      (data[3] & 0x08) === 0 ||
      data[1] > 250 ||
      data[2] > 250
    ) {
      return undefined;
    }
    return state(
      {
        temperature: decodeTemperature(data[2]),
        humidity: (data[1] * 100) / 250,
        db0_1: (data[3] & 0x02) !== 0,
      },
      'reportedState',
    );
  }

  return {
    receiveOnly: true,
    metadata: { id, rorg: 0xa5, description },
    entity: {
      describe: () => ({
        kind: 'sensor',
        jsonState: true,
        discoveryEntities: [
          {
            key: 'temperature',
            name: 'Temperature',
            kind: 'sensor',
            deviceClass: 'temperature',
            unit: '°C',
            stateClass: 'measurement',
            valueTemplate: '{{ value_json.temperature }}',
          },
          {
            key: 'humidity',
            name: 'Humidity',
            kind: 'sensor',
            deviceClass: 'humidity',
            unit: '%',
            stateClass: 'measurement',
            valueTemplate: '{{ value_json.humidity }}',
          },
          {
            key: 'tsensor',
            name: 'T-Sensor',
            kind: 'binary_sensor',
            entityCategory: 'diagnostic',
            valueTemplate: "{{ 'ON' if value_json.db0_1 else 'OFF' }}",
          },
        ],
        deprecatedDiscoveryEntities: [{ key: 'db0_1', kind: 'binary_sensor' }],
        protocol: `${id} temperature and humidity sensor`,
        power: false,
        commands: [],
      }),
      projectState: (context) => {
        if (context.reportedState === undefined) return { isOn: false };
        return { isOn: true, attributes: state(context.reportedState, 'reportedState') };
      },
      parseCommand: readOnly,
    },
    defaultCapabilities: () => ['temperature', 'humidity'],
    validateCapabilities(value: unknown): JsonValue {
      if (
        !Array.isArray(value) ||
        value.length !== 2 ||
        value[0] !== 'temperature' ||
        value[1] !== 'humidity'
      ) {
        throw new Error(`Invalid ${id} capabilities`);
      }
      return ['temperature', 'humidity'];
    },
    validateState(value, field) {
      if (field === 'desiredState') return readOnly();
      return state(value, field);
    },
    decodeIngress(_context, packet) {
      const value = decode(packet);
      if (!value) return { kind: 'ignored' };
      return { kind: 'reported', value, reportedState: value, clearDesiredState: true };
    },
    parseCommand: readOnly,
    encodeCommand: readOnly,
  };
}
