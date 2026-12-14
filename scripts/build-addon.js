import { cpSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const rootDirectory = join(import.meta.dir, '..');
const serverDistDirectory = join(rootDirectory, 'dist');
const addonDirectory = join(serverDistDirectory, 'addon');

const serverBuild = Bun.spawn([process.execPath, 'run', 'build'], {
  cwd: rootDirectory,
  stderr: 'inherit',
  stdout: 'inherit',
});
if ((await serverBuild.exited) !== 0) {
  throw new Error('The server build failed; add-on artifacts were not generated');
}

rmSync(addonDirectory, { recursive: true, force: true });
for (const artifact of readdirSync(serverDistDirectory)) {
  cpSync(join(serverDistDirectory, artifact), join(addonDirectory, 'app', artifact), {
    recursive: true,
  });
}
cpSync(join(rootDirectory, 'addon'), addonDirectory, { recursive: true });

const { version } = JSON.parse(await Bun.file(join(rootDirectory, 'package.json')).text());
const configPath = join(addonDirectory, 'config.yaml');
const addonConfig = Bun.YAML.parse(await Bun.file(configPath).text());
addonConfig.version = version;
await Bun.write(configPath, Bun.YAML.stringify(addonConfig, null, 2));
