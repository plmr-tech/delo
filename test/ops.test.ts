import { describe, expect, it } from 'vitest';
import { DeloError } from '../src/errors.js';
import {
  addItem,
  addTags,
  archiveItems,
  clearDone,
  editItem,
  emptyData,
  moveItems,
  removeTags,
  restoreItems,
  setDue,
  setStatus,
  toggleStar,
} from '../src/ops.js';
import { parseInput } from '../src/parse.js';
import { isForToday, matches, sortItems } from '../src/query.js';
import type { Task } from '../src/types.js';

const now = new Date(2026, 11, 6, 12);

function sample() {
  const data = emptyData();
  addItem(data, 'task', parseInput(['Write report @work p:2 due:today'], now), now);
  addItem(data, 'task', parseInput(['Buy milk'], now), now);
  addItem(data, 'note', parseInput(['Door code 1234 @home +info'], now), now);
  addItem(data, 'task', parseInput(['Pay rent @home due:2026-12-01'], now), now);
  return data;
}

describe('ops', () => {
  it('assigns increasing ids and the default board', () => {
    const data = sample();
    expect(data.items.map((i) => i.id)).toEqual([1, 2, 3, 4]);
    expect(data.items[1]?.boards).toEqual(['inbox']);
    expect(data.nextId).toBe(5);
  });

  it('rejects empty text and note-only constraints', () => {
    const data = emptyData();
    expect(() => addItem(data, 'task', parseInput(['@work'], now), now)).toThrow(DeloError);
    expect(() => addItem(data, 'note', parseInput(['x p:2'], now), now)).toThrow(DeloError);
  });

  it('changes status and refuses notes', () => {
    const data = sample();
    const [task] = setStatus(data, [1], 'done', now);
    expect(task?.status).toBe('done');
    expect(task?.doneAt).toBeDefined();
    setStatus(data, [1], 'todo', now);
    expect((data.items[0] as Task).doneAt).toBeUndefined();
    expect(() => setStatus(data, [3], 'done', now)).toThrow(/Not a task: 3/);
    expect(() => setStatus(data, [42], 'done', now)).toThrow(/Not found: 42/);
  });

  it('edits, moves, stars, tags and sets due dates', () => {
    const data = sample();
    editItem(data, 2, parseInput(['Buy oat milk +shop due:tomorrow'], now), now);
    moveItems(data, [2], ['errands'], now);
    toggleStar(data, [2], now);
    addTags(data, [2], ['weekly'], now);
    removeTags(data, [2], ['shop'], now);
    expect(data.items[1]).toMatchObject({
      text: 'Buy oat milk',
      boards: ['errands'],
      tags: ['weekly'],
      starred: true,
      due: '2026-12-07',
    });
    setDue(data, [2], null, now);
    expect((data.items[1] as Task).due).toBeUndefined();
  });

  it('archives, restores and clears completed tasks', () => {
    const data = sample();
    archiveItems(data, [3]);
    expect(data.items.map((i) => i.id)).toEqual([1, 2, 4]);
    restoreItems(data, [3]);
    expect(data.archive).toEqual([]);
    setStatus(data, [1, 2], 'done', now);
    expect(clearDone(data).map((i) => i.id)).toEqual([1, 2]);
    expect(() => restoreItems(data, [9])).toThrow(/in archive/);
  });
});

describe('query', () => {
  it('filters by board, tag, status and dates', () => {
    const data = sample();
    const ids = (filter: Parameters<typeof matches>[1]) =>
      data.items.filter((i) => matches(i, filter, now)).map((i) => i.id);
    expect(ids({ boards: ['HOME'] })).toEqual([3, 4]);
    expect(ids({ tags: ['info'] })).toEqual([3]);
    expect(ids({ status: 'open' })).toEqual([1, 2, 4]);
    expect(ids({ overdue: true })).toEqual([4]);
    expect(ids({ dueWithin: 0 })).toEqual([1, 4]);
    expect(ids({ text: 'MILK' })).toEqual([2]);
  });

  it('finds today items and sorts by status, priority and due date', () => {
    const data = sample();
    setStatus(data, [2], 'doing', now);
    expect(data.items.filter((i) => isForToday(i, now)).map((i) => i.id)).toEqual([1, 2, 4]);
    expect(sortItems(data.items).map((i) => i.id)).toEqual([2, 1, 4, 3]);
  });
});
