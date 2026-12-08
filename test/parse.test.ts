import { describe, expect, it } from 'vitest';
import { DeloError } from '../src/errors.js';
import { parseIds } from '../src/ids.js';
import { parseInput } from '../src/parse.js';

const now = new Date(2026, 11, 6);

describe('parseInput', () => {
  it('extracts boards, tags, priority and due date', () => {
    expect(parseInput(['Fix', 'bug @work b:Home +backend p:urgent due:tomorrow'], now)).toEqual({
      text: 'Fix bug',
      boards: ['work', 'Home'],
      tags: ['backend'],
      priority: 3,
      due: '2026-12-07',
    });
  });

  it('keeps lone symbols as text', () => {
    expect(parseInput(['2 + 2 @ home'], now).text).toBe('2 + 2 @ home');
  });

  it('supports clearing the due date', () => {
    expect(parseInput(['due:none'], now).due).toBeNull();
  });

  it('rejects bad values', () => {
    expect(() => parseInput(['p:9'], now)).toThrow(DeloError);
    expect(() => parseInput(['due:someday'], now)).toThrow(DeloError);
  });
});

describe('parseIds', () => {
  it('parses lists and ranges without duplicates', () => {
    expect(parseIds(['1,3', '5-7', '3'])).toEqual([1, 3, 5, 6, 7]);
  });

  it('rejects invalid input', () => {
    expect(() => parseIds(['abc'])).toThrow(DeloError);
    expect(() => parseIds(['5-2'])).toThrow(DeloError);
    expect(() => parseIds([])).toThrow(DeloError);
  });
});
