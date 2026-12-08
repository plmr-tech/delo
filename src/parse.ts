import { parseDate } from './dates.js';
import { DeloError } from './errors.js';
import type { Priority } from './types.js';

export interface ParsedInput {
  text: string;
  boards: string[];
  tags: string[];
  priority?: Priority;
  due?: string | null;
}

const PRIORITIES: Record<string, Priority> = {
  '1': 1, normal: 1, n: 1,
  '2': 2, high: 2, h: 2,
  '3': 3, urgent: 3, u: 3,
};

export const PRIORITY_NAMES: Record<Priority, string> = { 1: 'normal', 2: 'high', 3: 'urgent' };

export function parsePriority(value: string): Priority {
  const priority = PRIORITIES[value.trim().toLowerCase()];
  if (!priority) throw new DeloError(`Invalid priority "${value}". Use 1|normal, 2|high or 3|urgent`);
  return priority;
}

export function parseDue(value: string, now = new Date()): string | null {
  if (['none', 'no', '-', 'clear'].includes(value.trim().toLowerCase())) return null;
  const due = parseDate(value, now);
  if (!due) {
    throw new DeloError(`Invalid date "${value}". Examples: today, tomorrow, fri, +3d, 2w, 25.12, 2026-12-25`);
  }
  return due;
}

function pushUnique(list: string[], value: string): void {
  if (value && !list.includes(value)) list.push(value);
}

export function parseInput(words: string[], now = new Date()): ParsedInput {
  const result: ParsedInput = { text: '', boards: [], tags: [] };
  const text: string[] = [];

  for (const word of words.flatMap((w) => w.split(/\s+/)).filter(Boolean)) {
    const lower = word.toLowerCase();
    if (word.length > 1 && word.startsWith('@')) pushUnique(result.boards, word.slice(1));
    else if (lower.startsWith('b:') && word.length > 2) pushUnique(result.boards, word.slice(2));
    else if (word.length > 1 && word.startsWith('+')) pushUnique(result.tags, word.slice(1));
    else if (lower.startsWith('p:') && word.length > 2) result.priority = parsePriority(word.slice(2));
    else if (lower.startsWith('due:') && word.length > 4) result.due = parseDue(word.slice(4), now);
    else text.push(word);
  }

  result.text = text.join(' ');
  return result;
}
