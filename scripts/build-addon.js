import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const rootDirectory = join(import.meta.dir, '..');
const serverDistDirectory = join(rootDirectory, 'dist');
const distDirectory = join(serverDistDirectory, 'addon');
// The server bundle leaves these external, so the add-on image installs them.
const runtimeDependencies = ['bun-serialport'];

const serverBuild = Bun.spawn([process.execPath, 'run', 'build'], {
  cwd: rootDirectory,
  stderr: 'inherit',
  stdout: 'inherit',
});
if ((await serverBuild.exited) !== 0) {
  throw new Error('The server build failed; add-on artifacts were not generated');
}

const serverArtifacts = readdirSync(serverDistDirectory);
mkdirSync(distDirectory, { recursive: true });
for (const artifact of serverArtifacts) {
  cpSync(join(serverDistDirectory, artifact), join(distDirectory, artifact), { recursive: true });
}
cpSync(join(rootDirectory, 'addon'), distDirectory, { recursive: true, force: true });
cpSync(join(rootDirectory, 'public', 'index.html'), join(distDirectory, 'index.html'), {
  force: true,
});
const rootPackage = JSON.parse(await Bun.file(join(rootDirectory, 'package.json')).text());
const packageJson = {
  name: rootPackage.name,
  version: rootPackage.version,
  private: true,
  license: rootPackage.license,
  main: 'index.js',
  scripts: { start: 'bun index.js' },
  dependencies: Object.fromEntries(
    runtimeDependencies.map((name) => {
      const version = rootPackage.dependencies?.[name];
      if (!version) throw new Error(`Missing root dependency for the add-on: ${name}`);
      return [name, version];
    }),
  ),
};
await Bun.write(join(distDirectory, 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`);
const addonConfig = Bun.YAML.parse(await Bun.file(join(distDirectory, 'config.yaml')).text());
addonConfig.version = packageJson.version;
await Bun.write(join(distDirectory, 'config.yaml'), Bun.YAML.stringify(addonConfig));

const rootLock = Bun.JSON5.parse(await Bun.file(join(rootDirectory, 'bun.lock')).text());
const addonPackages = {};
const pendingPackages = Object.keys(packageJson.dependencies ?? {});
while (pendingPackages.length) {
  const packageName = pendingPackages.pop();
  if (!packageName || addonPackages[packageName]) continue;
  const packageEntry = rootLock.packages?.[packageName];
  if (!packageEntry) throw new Error(`Missing lock entry for add-on dependency: ${packageName}`);
  addonPackages[packageName] = packageEntry;
  const dependencies = packageEntry[2]?.dependencies ?? {};
  pendingPackages.push(...Object.keys(dependencies));
}
await Bun.write(
  join(distDirectory, 'bun.lock'),
  `${JSON.stringify(
    {
      lockfileVersion: rootLock.lockfileVersion,
      configVersion: rootLock.configVersion,
      workspaces: {
        '': {
          name: packageJson.name,
          version: packageJson.version,
          dependencies: packageJson.dependencies,
        },
      },
      packages: addonPackages,
    },
    null,
    2,
  )}\n`,
);
