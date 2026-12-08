#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import pc from 'picocolors';
import { DeloError } from './errors.js';
import { toJSON, toMarkdown } from './export.js';
import { applyGroups, banner, footer, helpStyle } from './help.js';
import { parseIds } from './ids.js';
import { importTaskbook } from './import-taskbook.js';
import {
  addItem,
  addTags,
  archiveItems,
  clearDone,
  editItem,
  moveItems,
  purgeArchive,
  removeTags,
  restoreItems,
  setDue,
  setPriority,
  setStatus,
  toggleStar,
} from './ops.js';
import { parseDue, parseInput, parsePriority, PRIORITY_NAMES } from './parse.js';
import { matches, sortItems, type Filter } from './query.js';
import { renderBoards, renderList, renderTimeline, renderToday } from './render.js';
import { loadData, saveData } from './store.js';
import { runTui } from './tui/index.js';
import type { Data, Item } from './types.js';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

async function read<T>(fn: (data: Data) => T): Promise<Awaited<T>> {
  return await fn(await loadData());
}

async function change<T>(fn: (data: Data) => T): Promise<Awaited<T>> {
  const data = await loadData();
  const result = await fn(data);
  await saveData(data);
  return result;
}

function print(text: string): void {
  console.log(text);
}

function ok(message: string): void {
  console.log(`  ${pc.green('✔')} ${message}`);
}

function ids(items: Item[]): string {
  return items.map((item) => item.id).join(', ');
}

function splitIdsAndRest(args: string[]): { ids: number[]; rest: string } {
  const last = args.at(-1);
  if (args.length < 2 || last === undefined) throw new DeloError('Expected ids followed by a value');
  return { ids: parseIds(args.slice(0, -1)), rest: last };
}

const program = new Command()
  .name('delo')
  .description('Tasks, notes and boards in your terminal')
  .version(version, '-v, --version')
  .showHelpAfterError('(run delo --help for usage)')
  .configureHelp(helpStyle)
  .addHelpText('before', banner(version))
  .addHelpText('after', footer())
  .allowExcessArguments()
  .action((_options: unknown, command: Command) => {
    const [unknown] = command.args;
    if (unknown) throw new DeloError(`Unknown command "${unknown}". Run delo --help`);
    return read((data) => print(renderBoards(data.items)));
  });

program
  .command('add')
  .alias('a')
  .description('add a task')
  .argument('<text...>', 'task text with optional inline syntax')
  .option('-p, --priority <level>', 'priority: 1|normal, 2|high, 3|urgent')
  .option('-d, --due <date>', 'due date')
  .action((words: string[], opts: { priority?: string; due?: string }) =>
    change((data) => {
      const input = parseInput(words);
      if (opts.priority) input.priority = parsePriority(opts.priority);
      if (opts.due) input.due = parseDue(opts.due);
      const item = addItem(data, 'task', input);
      ok(`Added task ${item.id}${item.kind === 'task' && item.due ? ` due ${item.due}` : ''}`);
    }),
  );

program
  .command('note')
  .alias('n')
  .description('add a note')
  .argument('<text...>', 'note text with optional @board and +tags')
  .action((words: string[]) =>
    change((data) => {
      const item = addItem(data, 'note', parseInput(words));
      ok(`Added note ${item.id}`);
    }),
  );

program
  .command('ls')
  .alias('list')
  .description('list items, filtered by text, @board and +tag')
  .argument('[query...]', 'filter words')
  .option('--open', 'only unfinished tasks')
  .option('--doing', 'only tasks in progress')
  .option('--done', 'only completed tasks')
  .option('--tasks', 'only tasks')
  .option('--notes', 'only notes')
  .option('--starred', 'only starred items')
  .option('--overdue', 'only overdue tasks')
  .option('--week', 'only tasks due within 7 days')
  .option('--archive', 'search the archive instead')
  .option('--timeline', 'group by creation date')
  .option('--json', 'print JSON')
  .action((query: string[], o: Record<string, boolean | undefined>) =>
    read((data) => {
      const input = parseInput(query);
      const filter: Filter = {
        text: input.text || undefined,
        boards: input.boards,
        tags: input.tags,
        kind: o.tasks ? 'task' : o.notes ? 'note' : undefined,
        status: o.done ? 'done' : o.doing ? 'doing' : o.open ? 'open' : undefined,
        starred: o.starred,
        overdue: o.overdue,
        dueWithin: o.week ? 7 : undefined,
      };
      const items = sortItems((o.archive ? data.archive : data.items).filter((item) => matches(item, filter)));
      print(o.json ? toJSON(items) : o.timeline ? renderTimeline(items) : renderList(items));
    }),
  );

program
  .command('today')
  .alias('t')
  .description('show overdue tasks, tasks due today and tasks in progress')
  .action(() => read((data) => print(renderToday(data.items))));

program
  .command('done')
  .alias('check')
  .description('mark tasks as done')
  .argument('<ids...>')
  .action((args: string[]) => change((data) => ok(`Done: ${ids(setStatus(data, parseIds(args), 'done'))}`)));

program
  .command('undo')
  .alias('uncheck')
  .description('mark tasks as not done')
  .argument('<ids...>')
  .action((args: string[]) => change((data) => ok(`Reopened: ${ids(setStatus(data, parseIds(args), 'todo'))}`)));

program
  .command('start')
  .description('mark tasks as in progress')
  .argument('<ids...>')
  .action((args: string[]) => change((data) => ok(`In progress: ${ids(setStatus(data, parseIds(args), 'doing'))}`)));

program
  .command('star')
  .description('star or unstar items')
  .argument('<ids...>')
  .action((args: string[]) =>
    change((data) => {
      for (const item of toggleStar(data, parseIds(args))) ok(`${item.starred ? 'Starred' : 'Unstarred'} ${item.id}`);
    }),
  );

program
  .command('edit')
  .alias('e')
  .description('change text; inline @board, +tag, p: and due: are applied too')
  .argument('<id>')
  .argument('<text...>')
  .action((id: string, words: string[]) =>
    change((data) => {
      const [itemId] = parseIds([id]) as [number];
      ok(`Edited ${editItem(data, itemId, parseInput(words)).id}`);
    }),
  );

program
  .command('mv')
  .alias('move')
  .description('move items to boards: delo mv 1 2 @work')
  .argument('<args...>', 'ids and @boards')
  .action((args: string[]) =>
    change((data) => {
      const input = parseInput(args);
      const items = moveItems(data, parseIds([input.text]), input.boards);
      ok(`Moved ${ids(items)} to ${input.boards.map((b) => `@${b}`).join(' ')}`);
    }),
  );

program
  .command('prio')
  .alias('priority')
  .description('set priority: delo prio 3 urgent')
  .argument('<args...>', 'ids followed by 1|normal, 2|high or 3|urgent')
  .action((args: string[]) =>
    change((data) => {
      const { ids: itemIds, rest } = splitIdsAndRest(args);
      const priority = parsePriority(rest);
      ok(`Priority ${PRIORITY_NAMES[priority]}: ${ids(setPriority(data, itemIds, priority))}`);
    }),
  );

program
  .command('due')
  .description('set due date: delo due 3 fri, delo due 3 none')
  .argument('<args...>', 'ids followed by a date or "none"')
  .action((args: string[]) =>
    change((data) => {
      const { ids: itemIds, rest } = splitIdsAndRest(args);
      const due = parseDue(rest);
      ok(`${due ? `Due ${due}` : 'Due date cleared'}: ${ids(setDue(data, itemIds, due))}`);
    }),
  );

program
  .command('tag')
  .description('add tags: delo tag 3 4 +work +urgent')
  .argument('<args...>', 'ids and +tags')
  .action((args: string[]) =>
    change((data) => {
      const input = parseInput(args);
      ok(`Tagged ${ids(addTags(data, parseIds([input.text]), input.tags))}`);
    }),
  );

program
  .command('untag')
  .description('remove tags: delo untag 3 +urgent')
  .argument('<args...>', 'ids and +tags')
  .action((args: string[]) =>
    change((data) => {
      const input = parseInput(args);
      ok(`Untagged ${ids(removeTags(data, parseIds([input.text]), input.tags))}`);
    }),
  );

program
  .command('rm')
  .alias('delete')
  .description('move items to the archive')
  .argument('<ids...>')
  .action((args: string[]) => change((data) => ok(`Archived: ${ids(archiveItems(data, parseIds(args)))}`)));

program
  .command('restore')
  .description('bring items back from the archive')
  .argument('<ids...>')
  .action((args: string[]) => change((data) => ok(`Restored: ${ids(restoreItems(data, parseIds(args)))}`)));

program
  .command('clear')
  .description('move all completed tasks to the archive')
  .action(() =>
    change((data) => {
      const items = clearDone(data);
      ok(items.length ? `Archived completed tasks: ${ids(items)}` : 'No completed tasks');
    }),
  );

program
  .command('archive')
  .description('show the archive')
  .option('--purge', 'delete everything in the archive permanently')
  .action((o: { purge?: boolean }) =>
    o.purge
      ? change((data) => ok(`Deleted ${purgeArchive(data)} archived items`))
      : read((data) => print(renderList(data.archive))),
  );

program
  .command('export')
  .description('export items as Markdown or JSON')
  .option('-f, --format <format>', 'md or json', 'md')
  .option('-o, --output <file>', 'write to a file instead of stdout')
  .action((o: { format: string; output?: string }) =>
    read(async (data) => {
      if (!['md', 'json'].includes(o.format)) throw new DeloError(`Unknown format "${o.format}". Use md or json`);
      const text = o.format === 'json' ? toJSON(data.items) : toMarkdown(data.items);
      if (!o.output) return print(text);
      await writeFile(o.output, text, 'utf8');
      ok(`Exported ${data.items.length} items to ${o.output}`);
    }),
  );

program
  .command('import')
  .description('import items from a taskbook directory (default ~/.taskbook)')
  .argument('[dir]', 'taskbook directory', join(homedir(), '.taskbook'))
  .action((dir: string) =>
    loadData().then(async (data) => {
      const result = await importTaskbook(data, dir);
      await saveData(data);
      ok(`Imported ${result.items} items and ${result.archived} archived items from ${dir}`);
    }),
  );

program
  .command('ui')
  .alias('i')
  .description('interactive mode')
  .action(async () => runTui(await loadData(), (data) => saveData(data)));

applyGroups(program);

program.parseAsync().catch((error: unknown) => {
  if (!(error instanceof DeloError)) throw error;
  console.error(`  ${pc.red('✖')} ${error.message}`);
  process.exitCode = 1;
});
