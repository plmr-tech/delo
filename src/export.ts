import { DEFAULT_BOARD } from './ops.js';
import { PRIORITY_NAMES } from './parse.js';
import { sortItems } from './query.js';
import type { Item } from './types.js';

function markdownLine(item: Item): string {
  const meta: string[] = [];
  if (item.kind === 'task' && item.priority > 1) meta.push(`priority: ${PRIORITY_NAMES[item.priority]}`);
  if (item.kind === 'task' && item.due) meta.push(`due: ${item.due}`);
  const tags = item.tags.map((t) => `+${t}`).join(' ');
  const star = item.starred ? ' ★' : '';
  const suffix = [tags, meta.length ? `(${meta.join(', ')})` : ''].filter(Boolean).join(' ');
  const body = `${item.text}${suffix ? ` ${suffix}` : ''}${star}`;
  if (item.kind === 'note') return `- ${body}`;
  const box = item.status === 'done' ? '[x]' : '[ ]';
  const doing = item.status === 'doing' ? ' *(in progress)*' : '';
  return `- ${box} ${body}${doing}`;
}

export function toMarkdown(items: Item[]): string {
  const boards = [...new Set(items.flatMap((item) => item.boards))].sort((a, b) => {
    if (a === DEFAULT_BOARD) return -1;
    if (b === DEFAULT_BOARD) return 1;
    return a.localeCompare(b);
  });
  const sections = boards.map((board) => {
    const lines = sortItems(items.filter((item) => item.boards.includes(board))).map(markdownLine);
    return `## @${board}\n\n${lines.join('\n')}`;
  });
  return `# Delo\n\n${sections.join('\n\n')}\n`;
}

export function toJSON(items: Item[]): string {
  return `${JSON.stringify(items, null, 2)}\n`;
}
