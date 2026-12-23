/**
 * The terminal: a command line across the bottom of the window, opened with ` or from the footer.
 * A small file system from /terminal.json (built from profile.ts and the work collection):
 * ls, cd, pwd, cat, tree, open and a few more. `cd` into a folder moves the page there,
 * and the path in the prompt follows the page. When a command leads to another page, the terminal
 * keeps its state in sessionStorage and opens again there. A modal dialog keeps focus inside;
 * Escape or `exit` closes it and focus returns to where it was.
 */
import css from './terminal.css?inline';
import {
  MAX_BLOCKS,
  MAX_COMMAND,
  MAX_HISTORY,
  rebuild,
  restoreState,
  saveState,
} from './terminal-state';
import type { DirNode, Node as FsNode, TerminalData } from './terminal-data';
import { SEOUL, clockText, utcLabel } from '../lib/zones';
import { browserZone, cityOf, difference, secondPlace } from '../lib/visitor';

const USER = 'milan@seoul';

let dialog: HTMLDialogElement | undefined;
let output: HTMLElement;
let input: HTMLInputElement;
let promptPath: HTMLElement;
let mirror: HTMLElement;
let returnTo: HTMLElement | null = null;
let data: Promise<TerminalData> | undefined;
/** The loaded data, for completion, which has to answer at once. */
let ready: TerminalData | undefined;
let history: string[] = [];
let recall = 0;
/** Current folder as path segments below ~. */
let cwd: string[] = [];
/** Set while a command leads to another page: the terminal closes but stays open in the saved state. */
let leaving = false;
let session = 0;
let needsPageFolder = true;

const current = (id: number): boolean =>
  id === session && dialog?.open === true && !leaving;

/** page: the page this state belongs to, the one we are about to open when a command leads away. */
function save(open: boolean, page = location.pathname): void {
  saveState({ open, page, cwd, history }, output);
}

const load = (): Promise<TerminalData> => {
  data ??= fetch('/terminal.json').then((response) => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json() as Promise<TerminalData>;
  });
  data.then(
    (d) => {
      ready = d;
    },
    () => {
      data = undefined;
    },
  );
  return data;
};

function el(
  tag: string,
  className: string,
  ...children: (Node | string)[]
): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

const line = (text: string, className = ''): HTMLElement =>
  el('p', className, text);

function link(text: string, href: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text;
  return a;
}

function appendBlock(block: HTMLElement): void {
  output.append(block);
  while (output.children.length > MAX_BLOCKS)
    output.firstElementChild?.remove();
  output.scrollTop = output.scrollHeight;
}

function print(...lines: (HTMLElement | string)[]): void {
  appendBlock(
    el(
      'div',
      't-block',
      ...lines.map((l) => (typeof l === 'string' ? line(l) : l)),
    ),
  );
}

const error = (text: string): void => print(line(text, 't-error'));

// Paths.

const shown = (segments: string[]): string =>
  segments.length ? `~/${segments.join('/')}` : '~';

/** Resolves a path against the current folder. "~" and "/" are both the top. */
function resolve(path: string): string[] {
  const absolute =
    path.startsWith('/') || path === '~' || path.startsWith('~/');
  const parts = path.replace(/^~/, '').split('/').filter(Boolean);
  const out = absolute ? [] : [...cwd];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out;
}

function nodeAt(root: DirNode, segments: string[]): FsNode | undefined {
  let node: FsNode = root;
  for (const segment of segments) {
    if (node.kind !== 'dir') return undefined;
    if (!Object.hasOwn(node.children, segment)) return undefined;
    const next: FsNode | undefined = node.children[segment];
    if (!next) return undefined;
    node = next;
  }
  return node;
}

/** The folder that belongs to the page we are on, so the prompt follows the page. */
function pageFolder(root: DirNode): string[] {
  const here = location.pathname;
  const walk = (node: DirNode, at: string[]): string[] | undefined => {
    for (const [name, child] of Object.entries(node.children)) {
      if (child.kind !== 'dir') continue;
      if (child.href === here) return [...at, name];
      const found = walk(child, [...at, name]);
      if (found) return found;
    }
    return undefined;
  };
  return walk(root, []) ?? [];
}

/** Goes to a page: scrolls on this page, or loads another and comes back open there. */
function go(href: string, folder: string[]): void {
  const url = new URL(href, location.href);
  cwd = folder;
  needsPageFolder = false;
  setPrompt();
  if (url.pathname === location.pathname) {
    const target = url.hash ? document.getElementById(url.hash.slice(1)) : null;
    const smooth = matchMedia(
      '(prefers-reduced-motion: no-preference)',
    ).matches;
    const behavior: ScrollBehavior = smooth ? 'smooth' : 'auto';
    if (target) target.scrollIntoView({ behavior, block: 'start' });
    else window.scrollTo({ top: 0, behavior });
    return;
  }
  save(true, url.pathname);
  // Close before leaving, so the page change can cross-fade; the saved state opens it again there.
  leaving = true;
  dialog?.close();
  // One frame later, so the page without the terminal is what the cross-fade starts from.
  const id = session;
  requestAnimationFrame(() => {
    if (session === id && leaving) location.assign(url.href);
  });
}

function setPrompt(): void {
  promptPath.textContent = shown(cwd);
}

// Commands.

type Command = {
  name: string;
  usage: string;
  about: string;
} & (
  | { run: (args: string[]) => void }
  | { withData: (args: string[], d: TerminalData) => void }
);

function list(d: TerminalData, args: string[]): void {
  const all = args.some((a) => /^-[a-z]*a/.test(a));
  const path = args.find((a) => !a.startsWith('-')) ?? '.';
  const node = nodeAt(d.root, resolve(path));
  if (!node)
    return error(`ls: cannot access '${path}': No such file or directory`);
  if (node.kind === 'file') return print(path);
  const names = Object.entries(node.children)
    .filter(([name]) => all || !name.startsWith('.'))
    .sort(([a], [b]) =>
      a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')),
    );
  if (!names.length) return print(line('(empty)', 't-dim'));
  print(
    el(
      'p',
      't-ls',
      ...names.map(([name, child]) =>
        el(
          'span',
          child.kind === 'dir' ? 't-dir' : 't-file',
          child.kind === 'dir' ? `${name}/` : name,
        ),
      ),
    ),
  );
}

function tree(d: TerminalData, args: string[]): void {
  const all = args.some((a) => /^-[a-z]*a/.test(a));
  const path = args.find((a) => !a.startsWith('-')) ?? '.';
  const start = nodeAt(d.root, resolve(path));
  if (!start) return error(`tree: ${path}: No such file or directory`);
  if (start.kind === 'file') return print(path);
  const rows: string[] = [path === '.' ? shown(cwd) : path];
  let dirs = 0;
  let files = 0;
  const walk = (node: DirNode, prefix: string): void => {
    const entries = Object.entries(node.children).filter(
      ([name]) => all || !name.startsWith('.'),
    );
    entries.forEach(([name, child], i) => {
      const lastOne = i === entries.length - 1;
      rows.push(
        `${prefix}${lastOne ? '└── ' : '├── '}${name}${child.kind === 'dir' ? '/' : ''}`,
      );
      if (child.kind === 'dir') {
        dirs += 1;
        walk(child, `${prefix}${lastOne ? '    ' : '│   '}`);
      } else files += 1;
    });
  };
  walk(start, '');
  rows.push('', `${dirs} directories, ${files} files`);
  print(el('pre', 't-pre', rows.join('\n')));
}

const commands: Command[] = [
  {
    name: 'help',
    usage: 'help',
    about: 'this list',
    run: () => {
      print(
        ...commands.map((c) =>
          el(
            'p',
            't-row',
            el('span', 't-key', c.usage),
            el('span', 't-dim', c.about),
          ),
        ),
        line(''),
        line(
          'Paths: ~ and / are the top, .. goes up. Tab completes, ↑ ↓ recall.',
          't-dim',
        ),
      );
    },
  },
  {
    name: 'ls',
    usage: 'ls [-a] [path]',
    about: 'list a folder',
    withData: (args, d) => list(d, args),
  },
  {
    name: 'cd',
    usage: 'cd [path]',
    about: 'change folder, and the page with it',
    withData: (args, d) => {
      const path = args[0] ?? '~';
      const target = resolve(path);
      const node = nodeAt(d.root, target);
      if (!node) return error(`cd: no such file or directory: ${path}`);
      if (node.kind !== 'dir') return error(`cd: not a directory: ${path}`);
      if (node.href) go(node.href, target);
      else {
        cwd = target;
        needsPageFolder = false;
        setPrompt();
      }
    },
  },
  {
    name: 'pwd',
    usage: 'pwd',
    about: 'where you are',
    run: () => print(shown(cwd)),
  },
  {
    name: 'cat',
    usage: 'cat <file>',
    about: 'show a file',
    withData: (args, d) => {
      if (!args.length) return error('cat: missing file operand');
      for (const path of args) {
        const node = nodeAt(d.root, resolve(path));
        if (!node) error(`cat: ${path}: No such file or directory`);
        else if (node.kind === 'dir') error(`cat: ${path}: Is a directory`);
        else print(el('pre', 't-pre', node.lines.join('\n')));
      }
    },
  },
  {
    name: 'tree',
    usage: 'tree [-a] [path]',
    about: 'everything below a folder',
    withData: (args, d) => tree(d, args),
  },
  {
    name: 'open',
    usage: 'open <path>',
    about: 'go to the page of a file or folder',
    withData: (args, d) => {
      const path = args[0] ?? '.';
      const target = resolve(path);
      const node = nodeAt(d.root, target);
      if (!node) return error(`open: ${path}: No such file or directory`);
      if (!node.href) return error(`open: ${path}: nothing to open`);
      print(el('p', 't-dim', 'opening ', link(node.href, node.href)));
      go(node.href, node.kind === 'dir' ? target : target.slice(0, -1));
    },
  },
  {
    name: 'whoami',
    usage: 'whoami',
    about: 'who runs this route',
    withData: (_args, d) => {
      const about = nodeAt(d.root, ['about.txt']);
      print(
        'milan',
        ...(about?.kind === 'file' ? about.lines.slice(0, 3) : []),
      );
    },
  },
  {
    name: 'time',
    usage: 'time',
    about: 'Seoul and your time, right now',
    run: () => {
      const now = new Date();
      const other = secondPlace(browserZone(), now);
      const width = Math.max('Seoul'.length, other.name.length) + 2;
      const diff = difference(other.timeZone, now);
      print(
        `${clockText(SEOUL, now)}  ${'Seoul'.padEnd(width)}${utcLabel(SEOUL, now)}`,
        `${clockText(other.timeZone, now)}  ${other.name.padEnd(width)}${utcLabel(other.timeZone, now)}`,
        diff.word === 'same time'
          ? `Seoul and ${other.name} show the same time.`
          : `Seoul is ${diff.spoken} ${diff.word === 'behind' ? 'ahead' : 'behind'}.`,
      );
    },
  },
  {
    name: 'lang',
    usage: 'lang',
    about: 'languages I speak',
    withData: (_args, d) => {
      print(
        ...d.languages.map((l) => {
          const native = el('span', 't-native', l.native);
          native.lang = l.lang;
          return el(
            'p',
            't-row',
            el('span', 't-key', l.level),
            el('span', '', native, l.native === l.name ? '' : `  ${l.name}`),
          );
        }),
      );
    },
  },
  {
    name: 'history',
    usage: 'history',
    about: 'what you typed',
    run: () =>
      print(
        el(
          'pre',
          't-pre',
          history
            .map((h, i) => `${String(i + 1).padStart(4)}  ${h}`)
            .join('\n'),
        ),
      ),
  },
  {
    name: 'clear',
    usage: 'clear',
    about: 'clear the screen',
    run: () => output.replaceChildren(),
  },
  {
    name: 'exit',
    usage: 'exit',
    about: 'close the terminal (or Esc)',
    run: () => dialog?.close(),
  },
];

const echo = (text: string): HTMLElement =>
  el(
    'p',
    't-echo',
    el('span', 't-prompt', `${USER}:${shown(cwd)}$`),
    ` ${text}`,
  );

async function execute(raw: string): Promise<void> {
  const id = session;
  if (!current(id)) return;
  const text = raw.slice(0, MAX_COMMAND).trim();
  appendBlock(echo(text));
  if (text) {
    if (history[history.length - 1] !== text) history.push(text);
    if (history.length > MAX_HISTORY) history.shift();
    recall = history.length;
    const [name = '', ...args] = text.split(/\s+/);
    const command = commands.find((c) => c.name === name);
    if (!command) {
      error(`${name}: command not found. Type help.`);
    } else {
      try {
        if ('run' in command) command.run(args);
        else {
          const route = await load();
          if (!current(id)) return;
          command.withData(args, route);
        }
      } catch {
        if (!current(id)) return;
        error(
          `${name}: the route data did not load. Check the connection and try again.`,
        );
      }
    }
  }
  if (current(id)) save(true);
}

// Completion.

function commonPrefix(words: string[]): string {
  let prefix = words[0] ?? '';
  for (const w of words)
    while (!w.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix;
}

/** Completes a command or a path. Returns whether it did anything; otherwise Tab moves focus. */
function complete(): boolean {
  const value = input.value;
  const parts = value.split(/\s+/);
  const word = parts[parts.length - 1] ?? '';
  let options: string[];
  let base = '';
  if (parts.length <= 1) {
    options = commands.map((c) => c.name).filter((n) => n.startsWith(word));
    options = options.map((o) => `${o} `);
  } else {
    if (!ready) return false;
    const slash = word.lastIndexOf('/');
    base = slash >= 0 ? word.slice(0, slash + 1) : '';
    const stem = word.slice(slash + 1);
    const folder = nodeAt(ready.root, resolve(base || '.'));
    if (!folder || folder.kind !== 'dir') return false;
    options = Object.entries(folder.children)
      .filter(
        ([name]) =>
          name.startsWith(stem) &&
          (stem.startsWith('.') || !name.startsWith('.')),
      )
      .map(([name, child]) => (child.kind === 'dir' ? `${name}/` : `${name} `));
  }
  if (!options.length) return false;
  const head = value.slice(0, value.length - word.length);
  const prefix = commonPrefix(options);
  const next = `${head}${base}${options.length === 1 ? prefix : prefix.trimEnd()}`;
  if (next !== value) {
    input.value = next;
    renderMirror();
    return true;
  }
  if (options.length > 1) {
    appendBlock(echo(value));
    print(
      el(
        'p',
        't-ls',
        ...options.map((o) =>
          el('span', o.endsWith('/') ? 't-dir' : 't-file', o.trim()),
        ),
      ),
    );
  }
  return false;
}

/**
 * On a phone the keyboard covers the bottom of the window. The bar then sits on top of it:
 * its height and bottom edge follow the visible part of the window.
 */
function fitKeyboard(): void {
  const view = window.visualViewport;
  if (!dialog || !view) return;
  const covered = window.innerHeight - view.height - view.offsetTop;
  if (covered > 40) {
    dialog.style.bottom = `${covered}px`;
    dialog.style.height = `${Math.round(view.height * 0.92)}px`;
  } else {
    dialog.style.bottom = '';
    dialog.style.height = '';
  }
}

window.visualViewport?.addEventListener('resize', () => {
  if (dialog?.open) fitKeyboard();
});

// The command line with its block cursor: the real input lies under a mirror that draws text and cursor.

function renderMirror(): void {
  const value = input.value;
  const at = input.selectionStart ?? value.length;
  const under = value.charAt(at) || ' ';
  const cursor = el('span', 't-cursor', under);
  mirror.replaceChildren(value.slice(0, at), cursor, value.slice(at + 1));
  // A long command scrolls inside the line, so the cursor stays in view.
  const right = cursor.offsetLeft + cursor.offsetWidth;
  if (right > mirror.scrollLeft + mirror.clientWidth) {
    mirror.scrollLeft = right - mirror.clientWidth;
  } else if (cursor.offsetLeft < mirror.scrollLeft) {
    mirror.scrollLeft = cursor.offsetLeft;
  }
}

function build(): HTMLDialogElement {
  // The styles come with the code, so no page carries them before the terminal opens.
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const d = document.createElement('dialog');
  d.className = 'term';
  d.setAttribute('aria-label', 'Terminal');
  d.lang = 'en';

  const hint = el('p', 't-hint', 'type exit or press Esc');
  // A visible way out for touch, where Esc and a typed exit are not obvious.
  const closer = el('button', 't-close', '[x] exit');
  closer.setAttribute('type', 'button');
  closer.setAttribute('aria-label', 'Close terminal');
  closer.addEventListener('click', () => d.close());
  const head = el('div', 'term-head', hint, closer);
  output = el('div', 'term-out');
  output.setAttribute('role', 'log');
  output.setAttribute('aria-live', 'polite');

  const form = document.createElement('form');
  form.className = 'term-line';
  const label = el('label', 'sr-only', 'Command');
  label.setAttribute('for', 'term-in');
  promptPath = el('span', 't-path');
  const prompt = el('span', 't-prompt', `${USER}:`, promptPath, '$');
  prompt.setAttribute('aria-hidden', 'true');
  input = document.createElement('input');
  input.id = 'term-in';
  input.type = 'text';
  input.maxLength = MAX_COMMAND;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  input.enterKeyHint = 'send';
  mirror = el('span', 't-mirror');
  mirror.setAttribute('aria-hidden', 'true');
  const field = el('span', 't-field', mirror, input);
  form.append(label, prompt, field);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    renderMirror();
    void execute(text);
  });

  for (const type of ['input', 'select', 'keyup', 'click', 'focus']) {
    input.addEventListener(type, renderMirror);
  }
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' && history.length) {
      event.preventDefault();
      recall = Math.max(0, recall - 1);
      input.value = history[recall] ?? '';
    } else if (event.key === 'ArrowDown' && history.length) {
      event.preventDefault();
      recall = Math.min(history.length, recall + 1);
      input.value = history[recall] ?? '';
    } else if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
      // Tab completes only when there is something to complete; otherwise it moves focus as usual.
      if (complete()) event.preventDefault();
    }
    requestAnimationFrame(renderMirror);
  });

  d.append(head, output, form);
  // A click on the backdrop closes; a click inside goes to the command line.
  d.addEventListener('click', (event) => {
    if (event.target !== d) return;
    const box = d.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (inside) input.focus();
    else d.close();
  });
  output.addEventListener('click', () => {
    if (!window.getSelection()?.toString()) input.focus();
  });
  d.addEventListener('close', () => {
    if (d.open) return;
    document.documentElement.classList.remove('term-open');
    if (leaving) return;
    session += 1;
    save(false);
    returnTo?.focus();
    returnTo = null;
  });

  document.body.append(d);
  return d;
}

/** "Mon 30 Nov 14:05", the visitor's own time, as a login banner shows it. */
function loginTime(timeZone: string | undefined): string {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(now);
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(now);
    return `${parts.replace(',', '')} ${time}`;
  } catch {
    return clockText(SEOUL, now);
  }
}

/** "Last login: Fri 11 Dec 08:05 from Berlin." Without a city in the time zone, no "from". */
function loginLine(): string {
  const zone = browserZone();
  const city = cityOf(zone);
  return `Last login: ${loginTime(zone)}${city ? ` from ${city}` : ''}. 1 secret directory.`;
}

export function open(): void {
  const first = !dialog;
  dialog ??= build();
  if (dialog.open) {
    input.focus();
    return;
  }
  leaving = false;
  const id = ++session;
  returnTo =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  if (first) {
    const saved = restoreState();
    if (saved) {
      history = saved.history;
      recall = history.length;
      output.replaceChildren(...saved.output.map(rebuild));
    } else {
      print(
        line(loginLine(), 't-dim'),
        el(
          'p',
          '',
          'mkoncz.me, on your time. Type ',
          el('span', 't-key', 'help'),
          ', or ',
          el('span', 't-key', 'ls'),
          ' to look around.',
        ),
      );
    }
    needsPageFolder = saved?.page !== location.pathname;
    if (saved && !needsPageFolder) cwd = saved.cwd;
  }
  if (needsPageFolder || !ready) {
    void load().then(
      (d) => {
        if (!current(id)) return;
        if (needsPageFolder || nodeAt(d.root, cwd)?.kind !== 'dir')
          cwd = pageFolder(d.root);
        needsPageFolder = false;
        setPrompt();
      },
      () => undefined,
    );
  }
  setPrompt();
  document.documentElement.classList.add('term-open');
  dialog.showModal();
  fitKeyboard();
  input.focus();
  renderMirror();
  output.scrollTop = output.scrollHeight;
}
