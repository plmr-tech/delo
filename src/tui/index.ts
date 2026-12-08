import { emitKeypressEvents } from 'node:readline';
import pc from 'picocolors';
import { DeloError } from '../errors.js';
import { itemLine, summary } from '../render.js';
import type { Data } from '../types.js';
import { handleKey, initialState, visibleItems, type Key, type TuiState } from './state.js';

const PROMPTS = { 'add-task': 'New task', 'add-note': 'New note', edit: 'Edit', filter: 'Filter', move: 'Move to' } as const;

const HELP = [
  '↑↓ move', 'space done', 's start', 'f star', 'p priority', 'a task', 'n note',
  'e edit', 'm move', 'd archive', '/ filter', 'h hide done', 'q quit',
].join(pc.dim(' · '));

function frame(data: Data, state: TuiState, rows: number, now: Date): string {
  const items = visibleItems(data, state, now);
  const listHeight = Math.max(1, rows - 6);
  const offset = Math.max(0, Math.min(state.cursor - Math.floor(listHeight / 2), items.length - listHeight));

  const header = `${pc.bold(pc.inverse(' delo '))}${state.filter ? pc.cyan(`  filter: ${state.filter}`) : ''}`;
  const lines = [header, ''];
  if (!items.length) lines.push(pc.dim('  Nothing here. Press a to add a task.'));
  items.slice(offset, offset + listHeight).forEach((item, index) => {
    const selected = offset + index === state.cursor;
    lines.push(`${selected ? pc.cyan('›') : ' '}${itemLine(item, now, { showBoards: true })}`);
  });
  while (lines.length < listHeight + 2) lines.push('');

  lines.push('', summary(data.items, now));
  if (state.mode.kind === 'input') {
    lines.push(`${pc.bold(PROMPTS[state.mode.purpose])}: ${state.mode.buffer}${pc.inverse(' ')}`);
  } else {
    lines.push(state.message ? pc.yellow(state.message) : pc.dim(HELP));
  }
  return lines.join('\n');
}

export async function runTui(data: Data, save: (data: Data) => Promise<void>): Promise<void> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY || !stdout.isTTY) throw new DeloError('Interactive mode needs a terminal');

  const state = initialState();
  let pending = Promise.resolve();

  const draw = () => {
    stdout.write(`\x1b[H\x1b[2J${frame(data, state, stdout.rows ?? 24, new Date())}`);
  };

  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();
  stdout.write('\x1b[?1049h\x1b[?25l\x1b[?7l');

  await new Promise<void>((resolve) => {
    const onKey = (str: string | undefined, key: Key | undefined) => {
      const changed = handleKey(state, { ...key, sequence: str ?? key?.sequence }, data, new Date());
      if (changed) {
        pending = pending
          .then(() => save(data))
          .catch((error: Error) => {
            state.message = `Save failed: ${error.message}`;
            draw();
          });
      }
      if (!state.quit) {
        draw();
        return;
      }
      stdin.off('keypress', onKey);
      stdout.off('resize', draw);
      resolve();
    };
    stdin.on('keypress', onKey);
    stdout.on('resize', draw);
    draw();
  });

  stdout.write('\x1b[?7h\x1b[?25h\x1b[?1049l');
  stdin.setRawMode(false);
  stdin.pause();
  await pending;
}
