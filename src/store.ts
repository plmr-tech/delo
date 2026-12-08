import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DeloError } from './errors.js';
import { emptyData } from './ops.js';
import type { Data } from './types.js';

export function dataDir(): string {
  return process.env.DELO_HOME || join(homedir(), '.delo');
}

export async function loadData(dir = dataDir()): Promise<Data> {
  const file = join(dir, 'data.json');
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyData();
    throw error;
  }

  let data: Data;
  try {
    data = JSON.parse(raw) as Data;
  } catch {
    throw new DeloError(`Data file is corrupted: ${file}`);
  }
  if (data?.version !== 1 || !Array.isArray(data.items) || !Array.isArray(data.archive)) {
    throw new DeloError(`Unsupported data file format: ${file}`);
  }
  return data;
}

export async function saveData(data: Data, dir = dataDir()): Promise<void> {
  await mkdir(dir, { recursive: true });
  const file = join(dir, 'data.json');
  const temp = `${file}.tmp`;
  await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await rename(temp, file);
}
