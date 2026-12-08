import { describe, expect, it } from 'vitest';
import { addItem, emptyData } from '../src/ops.js';
import { parseInput } from '../src/parse.js';
import { handleKey, initialState, visibleItems, type Key } from '../src/tui/state.js';
import type { Task } from '../src/types.js';

const now = new Date(2026, 11, 6, 12);

function setup() {
  const data = emptyData();
  addItem(data, 'task', parseInput(['First @work'], now), now);
  addItem(data, 'task', parseInput(['Second'], now), now);
  return { data, state: initialState() };
}

const press = (ctx: ReturnType<typeof setup>, ...keys: Key[]) =>
  keys.map((key) => handleKey(ctx.state, key, ctx.data, now));

const char = (c: string): Key => ({ name: c === ' ' ? 'space' : c, sequence: c });
const type = (text: string) => [...text].map(char);

describe('tui state', () => {
  it('moves the cursor within bounds', () => {
    const ctx = setup();
    press(ctx, { name: 'up' });
    expect(ctx.state.cursor).toBe(0);
    press(ctx, char('j'), char('j'), char('j'));
    expect(ctx.state.cursor).toBe(1);
  });

  it('toggles done and reports data changes', () => {
    const ctx = setup();
    expect(press(ctx, char(' '))).toEqual([true]);
    expect((ctx.data.items[0] as Task).status).toBe('done');
  });

  it('moves the selected item to a new board', () => {
    const ctx = setup();
    press(ctx, char('m'), ...type('dev'), { name: 'return' });
    expect(ctx.data.items[0]?.boards).toEqual(['dev']);
    expect(ctx.state.message).toBe('Moved 1 to @dev');
  });

  it('adds a task through the input prompt, using the filtered board', () => {
    const ctx = setup();
    press(ctx, char('/'), ...type('@work'), { name: 'return' });
    expect(visibleItems(ctx.data, ctx.state, now)).toHaveLength(1);
    const changes = press(ctx, char('a'), ...type('Новая задача'), { name: 'backspace' }, { name: 'return' });
    expect(changes.at(-1)).toBe(true);
    expect(ctx.data.items[2]).toMatchObject({ text: 'Новая задач', boards: ['work'] });
  });

  it('cancels input with escape and quits with q', () => {
    const ctx = setup();
    press(ctx, char('a'), ...type('x'), { name: 'escape', sequence: '\x1b' });
    expect(ctx.data.items).toHaveLength(2);
    expect(ctx.state.quit).toBe(false);
    press(ctx, char('q'));
    expect(ctx.state.quit).toBe(true);
  });

  it('shows errors as messages instead of throwing', () => {
    const ctx = setup();
    press(ctx, char('a'), { name: 'return' });
    expect(ctx.state.message).toBe('Text is empty');
  });
});
