import { daysUntil } from './dates.js';
import type { Item, Status, Task } from './types.js';

export interface Filter {
  text?: string;
  boards?: string[];
  tags?: string[];
  kind?: Item['kind'];
  status?: Status | 'open';
  starred?: boolean;
  overdue?: boolean;
  dueWithin?: number;
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function isOpenWithDue(item: Item): item is Task & { due: string } {
  return item.kind === 'task' && item.status !== 'done' && item.due !== undefined;
}

export function isOverdue(item: Item, now = new Date()): boolean {
  return isOpenWithDue(item) && daysUntil(item.due, now) < 0;
}

export function isForToday(item: Item, now = new Date()): boolean {
  if (item.kind !== 'task' || item.status === 'done') return false;
  return item.status === 'doing' || (isOpenWithDue(item) && daysUntil(item.due, now) <= 0);
}

export function matches(item: Item, filter: Filter, now = new Date()): boolean {
  if (filter.kind && item.kind !== filter.kind) return false;
  if (filter.starred && !item.starred) return false;
  if (filter.text && !item.text.toLowerCase().includes(filter.text.toLowerCase())) return false;
  if (filter.boards?.length && !filter.boards.some((b) => item.boards.some((ib) => sameName(ib, b)))) return false;
  if (filter.tags?.length && !filter.tags.every((t) => item.tags.some((it) => sameName(it, t)))) return false;

  if (filter.status) {
    if (item.kind !== 'task') return false;
    if (filter.status === 'open' ? item.status === 'done' : item.status !== filter.status) return false;
  }
  if (filter.overdue && !isOverdue(item, now)) return false;
  if (filter.dueWithin !== undefined && !(isOpenWithDue(item) && daysUntil(item.due, now) <= filter.dueWithin)) {
    return false;
  }
  return true;
}

const STATUS_ORDER: Record<Status, number> = { doing: 0, todo: 1, done: 2 };

export function compareItems(a: Item, b: Item): number {
  if (a.kind !== b.kind) return a.kind === 'task' ? -1 : 1;
  if (a.kind === 'task' && b.kind === 'task') {
    const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (byStatus) return byStatus;
  }
  if (a.starred !== b.starred) return a.starred ? -1 : 1;
  if (a.kind === 'task' && b.kind === 'task') {
    if (a.priority !== b.priority) return b.priority - a.priority;
    if (a.due !== b.due) {
      if (!a.due) return 1;
      if (!b.due) return -1;
      return a.due < b.due ? -1 : 1;
    }
  }
  return a.id - b.id;
}

export function sortItems(items: Item[]): Item[] {
  return [...items].sort(compareItems);
}
