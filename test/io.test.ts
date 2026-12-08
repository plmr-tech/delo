import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DeloError } from '../src/errors.js';
import { toMarkdown } from '../src/export.js';
import { importTaskbook } from '../src/import-taskbook.js';
import { addItem, emptyData, setStatus } from '../src/ops.js';
import { parseInput } from '../src/parse.js';
import { renderBoards } from '../src/render.js';
import { loadData, saveData } from '../src/store.js';

const now = new Date(2026, 11, 6, 12);
const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

describe('store', () => {
  it('returns empty data when nothing is saved and round-trips', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'delo-'));
    expect(await loadData(dir)).toEqual(emptyData());
    const data = emptyData();
    addItem(data, 'task', parseInput(['Test'], now), now);
    await saveData(data, dir);
    expect(await loadData(dir)).toEqual(data);
  });

  it('reports a corrupted file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'delo-'));
    await writeFile(join(dir, 'data.json'), '{oops');
    await expect(loadData(dir)).rejects.toThrow(DeloError);
  });
});

describe('import from taskbook', () => {
  it('converts tasks, notes and archive', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tb-'));
    await mkdir(join(dir, 'storage'));
    await mkdir(join(dir, 'archive'));
    await writeFile(
      join(dir, 'storage', 'storage.json'),
      JSON.stringify({
        1: { _id: 1, _timestamp: 1700000000000, _isTask: true, description: 'Ship it', isStarred: true, boards: ['@work'], isComplete: false, inProgress: true, priority: 3 },
        2: { _id: 2, _timestamp: 1700000000000, _isTask: false, description: 'Idea', boards: ['My Board'] },
        3: { _id: 3, _isTask: true, description: '   ' },
      }),
    );
    await writeFile(
      join(dir, 'archive', 'archive.json'),
      JSON.stringify({ 1: { _id: 1, _isTask: true, description: 'Old', isComplete: true, boards: ['@side project'] } }),
    );

    const data = emptyData();
    addItem(data, 'task', parseInput(['Existing'], now), now);
    expect(await importTaskbook(data, dir, now)).toEqual({ items: 2, archived: 1 });
    expect(data.items[1]).toMatchObject({ id: 2, kind: 'task', status: 'doing', priority: 3, starred: true, boards: ['work'] });
    expect(data.items[2]).toMatchObject({ id: 3, kind: 'note', boards: ['inbox'] });
    expect(data.archive[0]).toMatchObject({ id: 4, status: 'done', boards: ['side-project'] });
  });

  it('fails when the directory has no data', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tb-'));
    await expect(importTaskbook(emptyData(), dir, now)).rejects.toThrow(/No taskbook data/);
  });
});

describe('output', () => {
  const data = emptyData();
  addItem(data, 'task', parseInput(['Report @work p:3 due:today +q4'], now), now);
  addItem(data, 'note', parseInput(['Remember the milk'], now), now);
  addItem(data, 'task', parseInput(['Done thing'], now), now);
  setStatus(data, [3], 'done', now);

  it('renders boards with a summary', () => {
    const text = stripAnsi(renderBoards(data.items, now));
    expect(text).toContain('@inbox [1/1]');
    expect(text).toContain('@work [0/1]');
    expect(text).toContain('1. ☐ !! Report (today) +q4');
    expect(text).toContain('50% done');
  });

  it('exports markdown', () => {
    expect(toMarkdown(data.items)).toBe(
      '# Delo\n\n## @inbox\n\n- [x] Done thing\n- Remember the milk\n\n## @work\n\n- [ ] Report +q4 (priority: urgent, due: 2026-12-06)\n',
    );
  });
});
