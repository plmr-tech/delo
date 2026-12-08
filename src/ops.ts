import { DeloError } from './errors.js';
import type { ParsedInput } from './parse.js';
import type { Data, Item, Priority, Status, Task } from './types.js';

export const DEFAULT_BOARD = 'inbox';

export function emptyData(): Data {
  return { version: 1, nextId: 1, items: [], archive: [] };
}

function touch(item: Item, now: Date): void {
  item.updatedAt = now.toISOString();
}

export function addItem(data: Data, kind: Item['kind'], input: ParsedInput, now = new Date()): Item {
  if (!input.text) throw new DeloError('Text is empty');
  if (kind === 'note' && (input.priority || input.due)) {
    throw new DeloError('Notes have no priority or due date');
  }
  const timestamp = now.toISOString();
  const base = {
    id: data.nextId++,
    text: input.text,
    boards: input.boards.length ? [...input.boards] : [DEFAULT_BOARD],
    tags: [...input.tags],
    starred: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const item: Item =
    kind === 'task'
      ? { ...base, kind, status: 'todo', priority: input.priority ?? 1, ...(input.due ? { due: input.due } : {}) }
      : { ...base, kind };
  data.items.push(item);
  return item;
}

function pick(list: Item[], ids: number[], where: string): Item[] {
  const missing = ids.filter((id) => !list.some((item) => item.id === id));
  if (missing.length) throw new DeloError(`Not found${where}: ${missing.join(', ')}`);
  return ids.map((id) => list.find((item) => item.id === id) as Item);
}

export function getItems(data: Data, ids: number[]): Item[] {
  return pick(data.items, ids, '');
}

export function getTasks(data: Data, ids: number[]): Task[] {
  const items = getItems(data, ids);
  const notes = items.filter((item) => item.kind === 'note');
  if (notes.length) throw new DeloError(`Not a task: ${notes.map((n) => n.id).join(', ')}`);
  return items as Task[];
}

export function setStatus(data: Data, ids: number[], status: Status, now = new Date()): Task[] {
  const tasks = getTasks(data, ids);
  for (const task of tasks) {
    task.status = status;
    if (status === 'done') task.doneAt = now.toISOString();
    else delete task.doneAt;
    touch(task, now);
  }
  return tasks;
}

export function toggleStar(data: Data, ids: number[], now = new Date()): Item[] {
  const items = getItems(data, ids);
  for (const item of items) {
    item.starred = !item.starred;
    touch(item, now);
  }
  return items;
}

export function editItem(data: Data, id: number, input: ParsedInput, now = new Date()): Item {
  const [item] = getItems(data, [id]) as [Item];
  if (item.kind === 'note' && (input.priority || input.due)) {
    throw new DeloError('Notes have no priority or due date');
  }
  if (input.text) item.text = input.text;
  if (input.boards.length) item.boards = [...input.boards];
  for (const tag of input.tags) if (!item.tags.includes(tag)) item.tags.push(tag);
  if (item.kind === 'task') {
    if (input.priority) item.priority = input.priority;
    if (input.due) item.due = input.due;
    else if (input.due === null) delete item.due;
  }
  touch(item, now);
  return item;
}

export function moveItems(data: Data, ids: number[], boards: string[], now = new Date()): Item[] {
  if (!boards.length) throw new DeloError('No board given. Example: delo mv 3 @work');
  const items = getItems(data, ids);
  for (const item of items) {
    item.boards = [...boards];
    touch(item, now);
  }
  return items;
}

export function setPriority(data: Data, ids: number[], priority: Priority, now = new Date()): Task[] {
  const tasks = getTasks(data, ids);
  for (const task of tasks) {
    task.priority = priority;
    touch(task, now);
  }
  return tasks;
}

export function setDue(data: Data, ids: number[], due: string | null, now = new Date()): Task[] {
  const tasks = getTasks(data, ids);
  for (const task of tasks) {
    if (due) task.due = due;
    else delete task.due;
    touch(task, now);
  }
  return tasks;
}

export function addTags(data: Data, ids: number[], tags: string[], now = new Date()): Item[] {
  if (!tags.length) throw new DeloError('No tags given. Example: delo tag 3 +urgent');
  const items = getItems(data, ids);
  for (const item of items) {
    for (const tag of tags) if (!item.tags.includes(tag)) item.tags.push(tag);
    touch(item, now);
  }
  return items;
}

export function removeTags(data: Data, ids: number[], tags: string[], now = new Date()): Item[] {
  if (!tags.length) throw new DeloError('No tags given. Example: delo untag 3 +urgent');
  const items = getItems(data, ids);
  for (const item of items) {
    item.tags = item.tags.filter((tag) => !tags.includes(tag));
    touch(item, now);
  }
  return items;
}

export function archiveItems(data: Data, ids: number[]): Item[] {
  const items = getItems(data, ids);
  data.items = data.items.filter((item) => !ids.includes(item.id));
  data.archive.push(...items);
  return items;
}

export function restoreItems(data: Data, ids: number[]): Item[] {
  const items = pick(data.archive, ids, ' in archive');
  data.archive = data.archive.filter((item) => !ids.includes(item.id));
  data.items.push(...items);
  return items;
}

export function clearDone(data: Data): Item[] {
  const done = data.items.filter((item) => item.kind === 'task' && item.status === 'done');
  return archiveItems(data, done.map((item) => item.id));
}

export function purgeArchive(data: Data): number {
  const count = data.archive.length;
  data.archive = [];
  return count;
}
