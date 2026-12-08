import type { Command, Help } from 'commander';
import pc from 'picocolors';

const WIDTH = 64;

const ICONS: Record<string, string> = {
  Usage: '🚀',
  Arguments: '📎',
  Options: '🔧',
  Commands: '📦',
  Capture: '📝',
  View: '👀',
  Progress: '🏁',
  Organize: '📂',
  Cleanup: '🧹',
  Data: '💾',
  'Inline syntax': '🔖',
  Examples: '💡',
};

export const GROUPS: Record<string, string> = {
  add: 'Capture',
  note: 'Capture',
  ls: 'View',
  today: 'View',
  archive: 'View',
  ui: 'View',
  done: 'Progress',
  undo: 'Progress',
  start: 'Progress',
  star: 'Progress',
  edit: 'Organize',
  mv: 'Organize',
  prio: 'Organize',
  due: 'Organize',
  tag: 'Organize',
  untag: 'Organize',
  rm: 'Cleanup',
  restore: 'Cleanup',
  clear: 'Cleanup',
  export: 'Data',
  import: 'Data',
};

function heading(title: string): string {
  const name = title.replace(/:$/, '');
  const label = `${ICONS[name] ?? '▸'} ${name}`;
  if (name === 'Usage') return pc.bold(pc.cyan(label));
  return `${pc.bold(pc.cyan(label))} ${pc.dim('─'.repeat(Math.max(4, WIDTH - name.length - 5)))}`;
}

function colorTerm(term: string, color: (text: string) => string): string {
  return term
    .split(' ')
    .map((part) => (/^[<[]/.test(part) ? pc.yellow(part) : color(part)))
    .join(' ');
}

export const helpStyle: Partial<Help> = {
  styleTitle: heading,
  styleUsage: (text) => text.split(' ').map((part, i) => (i === 0 ? pc.bold(pc.cyan(part)) : /^[<[]/.test(part) ? pc.yellow(part) : pc.green(part))).join(' '),
  styleCommandText: (text) => pc.bold(pc.cyan(text)),
  styleSubcommandTerm: (text) => colorTerm(text, (part) => (part.startsWith('[') ? pc.dim(part) : pc.bold(pc.cyan(part)))),
  styleOptionTerm: (text) => colorTerm(text, pc.green),
  styleArgumentTerm: (text) => pc.yellow(text),
};

export function banner(version: string): string {
  return `\n  ${pc.magenta('▌')} ${pc.bold(pc.magenta('delo'))} ${pc.dim(`v${version}`)}\n`;
}

const row = (term: string, text: string, pad: number): string => `  ${term}${' '.repeat(Math.max(1, pad - stripLength(term)))}${text}`;

function stripLength(text: string): number {
  return text.replace(/\x1b\[[0-9;]*m/g, '').length;
}

export function footer(): string {
  const syntax: [string, string][] = [
    [pc.green('@board') + pc.dim(' or ') + pc.green('b:board'), 'put on a board (use b: in PowerShell)'],
    [pc.magenta('+tag'), 'add a tag'],
    [pc.yellow('p:1|2|3'), 'priority: normal, high, urgent'],
    [pc.blue('due:<date>'), 'today, tomorrow, fri, +3d, 2w, 25.12, 2026-12-25, none'],
  ];
  const examples = [
    'delo add Fix login bug @work +backend p:3 due:fri',
    'delo note Wi-Fi password is on the fridge @home',
    'delo done 1-3',
    'delo ls @work --open',
    'delo ui',
  ];
  const lines = [
    '',
    heading('Inline syntax'),
    pc.dim('  for add, note, edit, ls'),
    ...syntax.map(([term, text]) => row(term, text, 24)),
    '',
    `  ${pc.dim('Ids accept lists and ranges:')} ${pc.yellow('1,2,5-8')}`,
    '',
    heading('Examples'),
    ...examples.map((line) => `  ${pc.dim('$')} ${colorExample(line)}`),
    '',
    `  ${pc.dim('GitHub')}  ${pc.underline(pc.blue('https://github.com/plmr-tech/delo'))}`,
    '',
  ];
  return lines.join('\n');
}

function colorExample(line: string): string {
  return line
    .split(' ')
    .map((word, i) => {
      if (i === 0) return pc.bold(word);
      if (i === 1) return pc.cyan(word);
      if (word.startsWith('@')) return pc.green(word);
      if (word.startsWith('+')) return pc.magenta(word);
      if (/^(p|due):/.test(word)) return pc.yellow(word);
      if (word.startsWith('--')) return pc.dim(word);
      return word;
    })
    .join(' ');
}

export function applyGroups(program: Command): void {
  for (const command of program.commands) {
    const group = GROUPS[command.name()];
    if (group) command.helpGroup(group + ':');
  }
}
