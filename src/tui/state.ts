import { DeloError } from '../errors.js';
import { addItem, archiveItems, editItem, moveItems, setPriority, setStatus, toggleStar } from '../ops.js';
import { parseInput } from '../parse.js';
import { matches, sortItems } from '../query.js';
import type { Data, Item, Priority } from '../types.js';

export type InputPurpose = 'add-task' | 'add-note' | 'edit' | 'filter' | 'move';

export type Mode = { kind: 'normal' } | { kind: 'input'; purpose: InputPurpose; buffer: string };

export interface TuiState {
  cursor: number;
  showDone: boolean;
  filter: string;
  mode: Mode;
  message: string;
  quit: boolean;
}

export interface Key {
  name?: string;
  sequence?: string;
  ctrl?: boolean;
  meta?: boolean;
}

export function initialState(): TuiState {
  return { cursor: 0, showDone: true, filter: '', mode: { kind: 'normal' }, message: '', quit: false };
}

export function visibleItems(data: Data, state: TuiState, now = new Date()): Item[] {
  const query = parseInput([state.filter], now);
  const filter = { text: query.text, boards: query.boards, tags: query.tags };
  return sortItems(
    data.items.filter(
      (item) => (state.showDone || item.kind !== 'task' || item.status !== 'done') && matches(item, filter, now),
    ),
  );
}

function clampCursor(state: TuiState, data: Data, now: Date): void {
  const count = visibleItems(data, state, now).length;
  state.cursor = Math.max(0, Math.min(state.cursor, count - 1));
}

function isPrintable(key: Key): boolean {
  const seq = key.sequence;
  if (!seq || key.ctrl || key.meta) return false;
  return [...seq].every((ch) => ch >= ' ' && ch !== '\x7f');
}

function commitInput(state: TuiState, data: Data, purpose: InputPurpose, buffer: string, now: Date): boolean {
  if (purpose === 'filter') {
    state.filter = buffer.trim();
    state.cursor = 0;
    return false;
  }
  const input = parseInput([buffer], now);
  if (purpose === 'move') {
    const item = visibleItems(data, state, now)[state.cursor];
    if (!item) return false;
    moveItems(data, [item.id], input.boards, now);
    state.message = `Moved ${item.id} to ${input.boards.map((board) => `@${board}`).join(' ')}`;
    return true;
  }
  if (purpose === 'edit') {
    const item = visibleItems(data, state, now)[state.cursor];
    if (!item) return false;
    editItem(data, item.id, input, now);
    state.message = `Edited ${item.id}`;
    return true;
  }
  if (!input.boards.length) input.boards = parseInput([state.filter], now).boards;
  const item = addItem(data, purpose === 'add-task' ? 'task' : 'note', input, now);
  state.message = `Added ${item.kind} ${item.id}`;
  return true;
}

function handleInput(state: TuiState, key: Key, data: Data, now: Date): boolean {
  if (state.mode.kind !== 'input') return false;
  const mode = state.mode;
  if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
    state.mode = { kind: 'normal' };
    return false;
  }
  if (key.name === 'return' || key.name === 'enter') {
    state.mode = { kind: 'normal' };
    return commitInput(state, data, mode.purpose, mode.buffer, now);
  }
  if (key.name === 'backspace') {
    mode.buffer = [...mode.buffer].slice(0, -1).join('');
  } else if (key.ctrl && key.name === 'u') {
    mode.buffer = '';
  } else if (isPrintable(key)) {
    mode.buffer += key.sequence;
  }
  return false;
}

function handleNormal(state: TuiState, key: Key, data: Data, now: Date): boolean {
  const items = visibleItems(data, state, now);
  const current = items[state.cursor];
  const startInput = (purpose: InputPurpose, buffer = '') => {
    state.mode = { kind: 'input', purpose, buffer };
  };

  switch (key.name === 'space' ? 'space' : (key.sequence ?? key.name)) {
    case 'q':
      state.quit = true;
      return false;
    case 'k':
      state.cursor--;
      return false;
    case 'j':
      state.cursor++;
      return false;
    case 'g':
      state.cursor = 0;
      return false;
    case 'G':
      state.cursor = items.length - 1;
      return false;
    case 'a':
      startInput('add-task');
      return false;
    case 'n':
      startInput('add-note');
      return false;
    case '/':
      startInput('filter', state.filter);
      return false;
    case 'h':
      state.showDone = !state.showDone;
      state.message = state.showDone ? 'Showing completed tasks' : 'Hiding completed tasks';
      return false;
    case 'e':
      if (current) startInput('edit', current.text);
      return false;
    case 'm':
      if (current) startInput('move', '@');
      return false;
    case 'space':
    case 'x':
      if (current?.kind !== 'task') return false;
      setStatus(data, [current.id], current.status === 'done' ? 'todo' : 'done', now);
      return true;
    case 's':
      if (current?.kind !== 'task') return false;
      setStatus(data, [current.id], current.status === 'doing' ? 'todo' : 'doing', now);
      return true;
    case 'f':
    case '*':
      if (!current) return false;
      toggleStar(data, [current.id], now);
      return true;
    case 'p':
      if (current?.kind !== 'task') return false;
      setPriority(data, [current.id], ((current.priority % 3) + 1) as Priority, now);
      return true;
    case 'd':
      if (!current) return false;
      archiveItems(data, [current.id]);
      state.message = `Archived ${current.id} (restore: delo restore ${current.id})`;
      return true;
  }

  switch (key.name) {
    case 'escape':
      state.quit = true;
      return false;
    case 'up':
      state.cursor--;
      return false;
    case 'down':
      state.cursor++;
      return false;
    case 'home':
      state.cursor = 0;
      return false;
    case 'end':
      state.cursor = items.length - 1;
      return false;
    case 'delete':
      return handleNormal(state, { sequence: 'd' }, data, now);
  }
  if (key.ctrl && key.name === 'c') state.quit = true;
  return false;
}

export function handleKey(state: TuiState, key: Key, data: Data, now = new Date()): boolean {
  state.message = '';
  let changed = false;
  try {
    changed = state.mode.kind === 'input' ? handleInput(state, key, data, now) : handleNormal(state, key, data, now);
  } catch (error) {
    if (!(error instanceof DeloError)) throw error;
    state.message = error.message;
  }
  clampCursor(state, data, now);
  return changed;
}
