import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function writeSeedConfiguration(directory: string): Promise<string> {
  const filePath = join(directory, 'configuration.yaml');
  await copyFile(join(import.meta.dir, 'configuration.yaml'), filePath);
  return filePath;
}
