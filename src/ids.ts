import { DeloError } from './errors.js';

const MAX_RANGE = 1000;

export function parseIds(tokens: string[]): number[] {
  const ids: number[] = [];
  const add = (id: number) => {
    if (!ids.includes(id)) ids.push(id);
  };

  for (const token of tokens.flatMap((t) => t.split(/[\s,]+/)).filter(Boolean)) {
    const range = /^(\d+)-(\d+)$/.exec(token);
    if (range) {
      const from = Number(range[1]);
      const to = Number(range[2]);
      if (to < from || to - from >= MAX_RANGE) throw new DeloError(`Invalid id range: ${token}`);
      for (let id = from; id <= to; id++) add(id);
    } else if (/^\d+$/.test(token)) {
      add(Number(token));
    } else {
      throw new DeloError(`Invalid id: ${token}`);
    }
  }

  if (!ids.length) throw new DeloError('No ids given');
  return ids;
}
