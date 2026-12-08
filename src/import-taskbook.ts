import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DeloError } from './errors.js';
import { DEFAULT_BOARD } from './ops.js';
import type { Data, Item, Priority } from './types.js';

interface TaskbookEntry {
  _timestamp?: number;
  _isTask?: boolean;
  description?: string;
  isStarred?: boolean;
  boards?: string[];
  isComplete?: boolean;
  inProgress?: boolean;
  priority?: number;
}

async function readEntries(file: string): Promise<TaskbookEntry[] | null> {
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
  try {
    return Object.values(JSON.parse(raw) as Record<string, TaskbookEntry>);
  } catch {
    throw new DeloError(`Cannot parse ${file}`);
  }
}

function convertBoard(board: string): string {
  const name = board.replace(/^@/, '').trim();
  return name === 'My Board' ? DEFAULT_BOARD : name.replace(/\s+/g, '-');
}

export function convertEntry(entry: TaskbookEntry, id: number, now = new Date()): Item | null {
  const text = entry.description?.trim();
  if (!text) return null;
  const created = new Date(entry._timestamp ?? now.getTime()).toISOString();
  const boards = [...new Set((entry.boards ?? []).map(convertBoard).filter(Boolean))];
  const base = {
    id,
    text,
    boards: boards.length ? boards : [DEFAULT_BOARD],
    tags: [],
    starred: Boolean(entry.isStarred),
    createdAt: created,
    updatedAt: now.toISOString(),
  };
  if (entry._isTask === false) return { ...base, kind: 'note' };
  const priority = Math.min(3, Math.max(1, Math.round(entry.priority ?? 1))) as Priority;
  const status = entry.isComplete ? 'done' : entry.inProgress ? 'doing' : 'todo';
  return { ...base, kind: 'task', status, priority };
}

export async function importTaskbook(data: Data, dir: string, now = new Date()) {
  const active = await readEntries(join(dir, 'storage', 'storage.json'));
  const archived = await readEntries(join(dir, 'archive', 'archive.json'));
  if (!active && !archived) throw new DeloError(`No taskbook data found in ${dir}`);

  const convert = (entries: TaskbookEntry[] | null): Item[] =>
    (entries ?? []).flatMap((entry) => {
      const item = convertEntry(entry, data.nextId, now);
      if (!item) return [];
      data.nextId++;
      return [item];
    });

  const items = convert(active);
  const archive = convert(archived);
  data.items.push(...items);
  data.archive.push(...archive);
  return { items: items.length, archived: archive.length };
}
