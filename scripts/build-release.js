import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const executables = {
  'linux-x64': 'enocean2mqtt-linux-x64',
  'linux-arm64': 'enocean2mqtt-linux-arm64',
  'darwin-x64': 'enocean2mqtt-darwin-x64',
  'darwin-arm64': 'enocean2mqtt-darwin-arm64',
  'windows-x64': 'enocean2mqtt-windows-x64.exe',
};

// --aot cannot cross-compile, so each platform builds its own release binary.
const target = `${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch}`;
const executable = executables[target];
if (!executable) throw new Error(`No release binary is defined for ${target}`);

const rootDirectory = join(import.meta.dir, '..');
const releaseDirectory = join(rootDirectory, 'release');
mkdirSync(releaseDirectory, { recursive: true });
const output = join(releaseDirectory, executable);

const result = Bun.spawnSync(
  [
    process.execPath,
    'build',
    './src/main.ts',
    '--compile',
    '--aot',
    // The server never formats with Intl; the browser localizes the web UI.
    '--trim-locales=en',
    ...(target === 'windows-x64' ? ['--external', 'bun-serialport'] : []),
    '--outfile',
    output,
  ],
  { cwd: rootDirectory, stderr: 'inherit', stdout: 'inherit' },
);

if (!result.success) throw new Error(`Failed to build ${target} release binary`);
console.log(`Built ${target}: ${output}`);
