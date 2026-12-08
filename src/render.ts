import pc from 'picocolors';
import { daysUntil, describeDue, toISODate } from './dates.js';
import { DEFAULT_BOARD } from './ops.js';
import { isForToday, isOverdue, sortItems } from './query.js';
import type { Item, Task } from './types.js';

export interface LineOptions {
  showBoards?: boolean;
}

function icon(item: Item): string {
  if (item.kind === 'note') return pc.blue('•');
  if (item.status === 'done') return pc.green('✔');
  if (item.status === 'doing') return pc.yellow('◐');
  return pc.magenta('☐');
}

function dueLabel(task: Task & { due: string }, now: Date): string {
  const label = `(${describeDue(task.due, now)})`;
  if (task.status === 'done') return pc.dim(label);
  const days = daysUntil(task.due, now);
  if (days < 0) return pc.red(label);
  if (days === 0) return pc.yellow(label);
  return pc.dim(label);
}

export function itemLine(item: Item, now = new Date(), options: LineOptions = {}): string {
  const parts = [pc.dim(`${String(item.id).padStart(3)}.`), icon(item)];
  const done = item.kind === 'task' && item.status === 'done';

  if (item.kind === 'task' && !done && item.priority > 1) {
    parts.push(item.priority === 3 ? pc.red('!!') : pc.yellow('!'));
  }
  parts.push(done ? pc.dim(item.text) : item.text);
  if (item.kind === 'task' && item.due) parts.push(dueLabel(item as Task & { due: string }, now));
  if (item.tags.length) parts.push(pc.cyan(item.tags.map((t) => `+${t}`).join(' ')));
  if (options.showBoards) parts.push(pc.dim(item.boards.map((b) => `@${b}`).join(' ')));
  if (item.starred) parts.push(pc.yellow('★'));

  return `  ${parts.join(' ')}`;
}

function boardNames(items: Item[]): string[] {
  const names = new Set(items.flatMap((item) => item.boards));
  return [...names].sort((a, b) => {
    if (a === DEFAULT_BOARD) return -1;
    if (b === DEFAULT_BOARD) return 1;
    return a.localeCompare(b);
  });
}

export function summary(items: Item[], now = new Date()): string {
  const tasks = items.filter((item): item is Task => item.kind === 'task');
  const done = tasks.filter((t) => t.status === 'done').length;
  const doing = tasks.filter((t) => t.status === 'doing').length;
  const todo = tasks.length - done - doing;
  const notes = items.length - tasks.length;
  const overdue = tasks.filter((t) => isOverdue(t, now)).length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  const parts = [
    `${percent}% done`,
    pc.green(`${done} done`),
    pc.yellow(`${doing} in progress`),
    pc.magenta(`${todo} pending`),
    pc.blue(`${notes} ${notes === 1 ? 'note' : 'notes'}`),
  ];
  if (overdue) parts.push(pc.red(`${overdue} overdue`));
  return `  ${parts.join(pc.dim(' · '))}`;
}

const EMPTY_HINT = `  Nothing here yet. Try: ${pc.cyan('delo add Buy milk @home due:tomorrow')}`;

export function renderBoards(items: Item[], now = new Date()): string {
  if (!items.length) return EMPTY_HINT;
  const lines: string[] = [''];
  for (const board of boardNames(items)) {
    const boardItems = sortItems(items.filter((item) => item.boards.includes(board)));
    const tasks = boardItems.filter((item): item is Task => item.kind === 'task');
    const done = tasks.filter((t) => t.status === 'done').length;
    lines.push(`  ${pc.bold(pc.underline(`@${board}`))} ${pc.dim(`[${done}/${tasks.length}]`)}`);
    for (const item of boardItems) lines.push(itemLine(item, now));
    lines.push('');
  }
  lines.push(summary(items, now), '');
  return lines.join('\n');
}

export function renderList(items: Item[], now = new Date()): string {
  if (!items.length) return '  No matching items';
  return sortItems(items).map((item) => itemLine(item, now, { showBoards: true })).join('\n');
}

export function renderTimeline(items: Item[], now = new Date()): string {
  if (!items.length) return '  No matching items';
  const today = toISODate(now);
  const byDay = new Map<string, Item[]>();
  for (const item of [...items].sort((a, b) => b.id - a.id)) {
    const day = toISODate(new Date(item.createdAt));
    byDay.set(day, [...(byDay.get(day) ?? []), item]);
  }
  const lines: string[] = [''];
  for (const [day, dayItems] of byDay) {
    lines.push(`  ${pc.bold(pc.underline(day === today ? `${day} (today)` : day))}`);
    for (const item of dayItems) lines.push(itemLine(item, now, { showBoards: true }));
    lines.push('');
  }
  return lines.join('\n');
}

export function renderToday(items: Item[], now = new Date()): string {
  const relevant = items.filter((item) => isForToday(item, now));
  if (!relevant.length) return `  ${pc.green('Nothing due today.')}`;
  const overdue = relevant.filter((item) => isOverdue(item, now));
  const dueToday = relevant.filter((item) => item.kind === 'task' && item.due !== undefined && daysUntil(item.due, now) === 0);
  const inProgress = relevant.filter((item) => !overdue.includes(item) && !dueToday.includes(item));
  const sections: [string, Item[]][] = [
    ['Overdue', overdue],
    ['Due today', dueToday],
    ['In progress', inProgress],
  ];
  const lines: string[] = [''];
  for (const [title, list] of sections) {
    if (!list.length) continue;
    lines.push(`  ${pc.bold(pc.underline(title))}`);
    for (const item of sortItems(list)) lines.push(itemLine(item, now, { showBoards: true }));
    lines.push('');
  }
  return lines.join('\n');
}
