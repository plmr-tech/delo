# ✅ DELO

[![npm](https://img.shields.io/npm/v/@palmieri/delo?logo=npm&color=CB3837)](https://www.npmjs.com/package/@palmieri/delo)
![Node](https://img.shields.io/badge/Node-22.12+-339933?logo=node.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)
![License](https://img.shields.io/badge/license-proprietary-red)

Tasks, notes and boards in your terminal.

One command: `delo`.

Due dates, tags, filters and a full-screen interactive mode.

Everything stays in one JSON file on your machine.

```
  @inbox [1/2]
    2. ◐ Buy milk (today) +shop
    5. ✔ Call the bank
    3. • Wi-Fi password is on the fridge ★

  @work [0/2]
    1. ☐ !! Fix login bug (tomorrow) +backend
    4. ☐ Old report (overdue 5d)

  25% done · 1 done · 1 in progress · 2 pending · 1 note · 1 overdue
```

## ✨ Features

- 📋 Tasks and notes on boards.
- ⏰ Due dates: `fri`, `+3d`, `25.12`, `tomorrow`, `завтра`.
- 🔥 Overdue tasks in red, `delo today` for what matters now.
- 🏷️ Tags, priorities and stars.
- 🔍 Filters by board, tag, status and date.
- 🖥️ Interactive mode with keyboard control.
- 🗃️ Archive instead of deletion, with restore.
- 📤 Export to Markdown and JSON.
- 📥 Import from taskbook.
- 🪟 Windows, macOS and Linux, with a PowerShell-friendly syntax.

## 📦 Install

You need Node.js 22.12 or newer.

```bash
npm install -g @palmieri/delo
```

Or with pnpm:

```bash
pnpm add -g @palmieri/delo
```

## ▶️ Quick start

```bash
delo add Fix login bug @work +backend p:3 due:fri
delo note Wi-Fi password is on the fridge @home
delo
delo today
delo done 1
delo ui
```

## ✍️ Inline syntax

Works in `add`, `note`, `edit` and `ls`.

| Token | What it does |
| --- | --- |
| `@work` | Board, several allowed |
| `b:work` | Board, the form for PowerShell |
| `+tag` | Tag |
| `p:1` … `p:3` | Priority: normal, high, urgent |
| `due:<date>` | Due date, `due:none` clears it |

### 📅 Dates

`due:`, `-d` and `delo due` understand these forms.

| Date | Example |
| --- | --- |
| Words | `today`, `tomorrow`, `сегодня`, `завтра`, `послезавтра` |
| Weekdays | `mon` … `sun`, `пн` … `вс` |
| Relative | `+3d`, `2w` |
| Day and month | `25.12`, `25.12.2027` |
| ISO | `2027-01-15` |

Ids take lists and ranges: `delo done 1,4 7-9`.

## ⌨️ Commands

| Command | What it does |
| --- | --- |
| `delo` | All boards |
| `delo add <text>` | Add a task, `-p <level>`, `-d <date>` |
| `delo note <text>` | Add a note |
| `delo ls [query]` | Search by text, `@board`, `+tag` |
| `delo today` | Overdue, due today and in progress |
| `delo done <ids>` | Mark as done |
| `delo undo <ids>` | Mark as not done |
| `delo start <ids>` | Mark as in progress |
| `delo star <ids>` | Star or unstar |
| `delo edit <id> <text>` | Change the text |
| `delo mv <ids> @board` | Move to boards |
| `delo prio <ids> <level>` | Set priority |
| `delo due <ids> <date>` | Set or clear the due date |
| `delo tag <ids> +tag` | Add tags |
| `delo untag <ids> +tag` | Remove tags |
| `delo rm <ids>` | Move to the archive |
| `delo restore <ids>` | Bring back from the archive |
| `delo clear` | Archive completed tasks |
| `delo archive` | Show the archive, `--purge` empties it |
| `delo export` | Markdown or JSON, `-f json`, `-o file` |
| `delo import [dir]` | Import from taskbook, `~/.taskbook` by default |
| `delo ui` | Interactive mode |

### 🔍 Filters

`delo ls` takes text, `@board` and `+tag`, plus these flags.

| Flag | What it shows |
| --- | --- |
| `--open` | Unfinished tasks |
| `--doing` | Tasks in progress |
| `--done` | Completed tasks |
| `--tasks`, `--notes` | Only tasks or only notes |
| `--starred` | Starred items |
| `--overdue` | Overdue tasks |
| `--week` | Due within 7 days |
| `--archive` | The archive |
| `--timeline` | Grouped by creation date |
| `--json` | JSON output |

## 🖥️ Interactive mode

`delo ui` opens a full-screen list.

| Key | What it does |
| --- | --- |
| `↑` `↓` or `k` `j` | Move |
| `Space` or `x` | Toggle done |
| `s` | Toggle in progress |
| `f` | Star |
| `p` | Cycle priority |
| `a` / `n` | Add a task / a note |
| `e` | Edit the text |
| `d` | Archive |
| `/` | Filter: `@board +tag text` |
| `h` | Hide or show completed |
| `q` or `Esc` | Quit |

## ⚙️ Data

| What | Where |
| --- | --- |
| Data file | `~/.delo/data.json` |
| Another folder | `DELO_HOME` environment variable |

The file is written atomically.

A crash mid-save does not corrupt it.

## 📜 License

Proprietary.

Free to install from npm and use.

Copying, modifying and redistributing the code is not allowed.

See [LICENSE](LICENSE).

## 📬 Contact

Issues: [github.com/plmr-tech/delo/issues](https://github.com/plmr-tech/delo/issues).
