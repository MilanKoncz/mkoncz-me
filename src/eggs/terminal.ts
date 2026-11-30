/**
 * The terminal: a small command line over the page, opened with ` or from the footer.
 * A modal dialog keeps focus inside; Escape closes it and focus returns to where it was.
 * Content comes from /terminal.json, built from profile.ts at build time.
 */
import css from './terminal.css?inline';
import type { TerminalData } from './terminal-data';
import { GERMANY, SEOUL, clockText, seoulAhead, utcLabel } from '../lib/zones';

type Line = Node | string;

interface Command {
  name: string;
  /** Shown in help. */
  about: string;
  /** Takes a project name. */
  arg?: string;
  run: (arg: string) => void | Promise<void>;
}

const PROMPT = 'seoul:~$';

let dialog: HTMLDialogElement | undefined;
let output: HTMLElement;
let input: HTMLInputElement;
let returnTo: HTMLElement | null = null;
let data: Promise<TerminalData> | undefined;
/** The loaded data, for completion, which has to answer at once. */
let ready: TerminalData | undefined;
const history: string[] = [];
let recall = 0;

const load = (): Promise<TerminalData> => {
  data ??= fetch('/terminal.json').then((response) => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json() as Promise<TerminalData>;
  });
  data.then(
    (d) => {
      ready = d;
    },
    () => undefined,
  );
  data.catch(() => {
    data = undefined;
  });
  return data;
};

/** Builds an element: el('p', 'class', child, child). */
function el(tag: string, className: string, ...children: Line[]): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

const value = (text: string): HTMLElement => el('span', 't-v', text);
const word = (text: string): HTMLElement => el('span', 't-w', text);

function link(text: string, href: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text;
  return a;
}

/** One block of output, added after the echoed command. */
function print(...lines: Line[]): void {
  output.append(el('div', 't-block', ...lines));
  output.scrollTop = output.scrollHeight;
}

/** A row: value on the left (mono), words on the right. */
const row = (left: Line, ...right: Line[]): HTMLElement =>
  el('p', 't-row', el('span', 't-key', left), el('span', 't-words', ...right));

const sentence = (...parts: Line[]): HTMLElement => el('p', 't-say', ...parts);

/** "8,610" with the comma at half a cell. */
function km(n: number): HTMLElement {
  const span = el('span', 't-v');
  n.toLocaleString('en-GB')
    .split(',')
    .forEach((part, i) => {
      if (i > 0) span.append(el('span', 'sep', ','));
      span.append(part);
    });
  return span;
}

function clock(zone: string, now: Date): HTMLElement {
  const [h = '', m = ''] = clockText(zone, now).split(':');
  return el('span', 't-v', h, el('span', 'sep', ':'), m);
}

function findProject(d: TerminalData, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return (
    d.work.find((p) => p.slug === q) ??
    d.work.find(
      (p) => p.slug.startsWith(q) || p.title.toLowerCase().startsWith(q),
    )
  );
}

const commands: Command[] = [
  {
    name: 'help',
    about: 'This list.',
    run: () => {
      print(
        ...commands.map((c) =>
          row(
            el('span', 't-cmd', c.arg ? `${c.name} <${c.arg}>` : c.name),
            c.about,
          ),
        ),
        sentence(
          'Tab completes, ↑ and ↓ go through what you typed, Esc closes.',
        ),
      );
    },
  },
  {
    name: 'whoami',
    about: 'Who runs this route.',
    run: async () => {
      const d = await load();
      print(
        el('p', 't-title', d.name),
        sentence(`${d.role} at the ${d.university}.`),
        sentence(
          `Now in ${d.now.city} at ${d.now.institution} for ${d.now.period}, on the ${d.now.scholarship}.`,
        ),
        sentence(`Next: ${d.next.text}`),
      );
    },
  },
  {
    name: 'route',
    about: 'The stops, in kilometres from Budapest.',
    run: async () => {
      const d = await load();
      print(
        ...d.route.map((stop) =>
          row(
            el('span', '', value('km '), km(stop.post)),
            el('strong', '', stop.name),
            `, ${stop.country}. ${stop.role}.`,
          ),
        ),
        row(
          el('span', 't-v', '…'),
          el('strong', '', 'Next'),
          `: ${d.next.text}`,
        ),
        sentence(km(d.totalKm), ' km so far.'),
      );
    },
  },
  {
    name: 'work',
    about: 'Projects alongside the route.',
    run: async () => {
      const d = await load();
      print(
        ...d.work.map((p) =>
          row(
            el('span', 't-cmd', p.slug),
            el('strong', '', p.title),
            p.year ? ` (${p.year})` : '',
            `. ${p.summary}`,
          ),
        ),
        sentence(
          'Type ',
          el('span', 't-cmd', 'open <project>'),
          ' to go there.',
        ),
      );
    },
  },
  {
    name: 'open',
    arg: 'project',
    about: 'Go to a project page.',
    run: async (arg) => {
      const d = await load();
      const project = findProject(d, arg);
      if (!project) {
        print(
          sentence(
            arg ? `No project called “${arg}”. ` : 'Which one? ',
            'Try ',
            ...d.work.flatMap((p, i) => [
              i ? ', ' : '',
              el('span', 't-cmd', p.slug),
            ]),
            '.',
          ),
        );
        return;
      }
      print(sentence('Opening ', link(project.title, project.href), ' …'));
      window.location.assign(project.href);
    },
  },
  {
    name: 'contact',
    about: 'How to reach me.',
    run: async () => {
      const d = await load();
      print(
        row(word('Email'), link(d.contact.email, d.contact.href)),
        ...d.contact.links.map((l) =>
          row(
            word(l.label),
            link(l.href.replace(/^https?:\/\/(www\.)?/, ''), l.href),
          ),
        ),
      );
    },
  },
  {
    name: 'time',
    about: 'Seoul and Germany, right now.',
    run: () => {
      const now = new Date();
      const ahead = seoulAhead(now);
      print(
        row(
          clock(SEOUL, now),
          el('strong', '', 'Seoul'),
          ` ${utcLabel(SEOUL, now)}`,
        ),
        row(
          clock(GERMANY, now),
          el('strong', '', 'Germany'),
          ` ${utcLabel(GERMANY, now)}`,
        ),
        sentence(`Seoul is ${ahead} hours ahead.`),
      );
    },
  },
  {
    name: 'lang',
    about: 'Languages I speak.',
    run: async () => {
      const d = await load();
      print(
        ...d.languages.map((l) => {
          const native = el('strong', 't-native', l.native);
          native.lang = l.lang;
          return row(
            word(l.level),
            native,
            l.native === l.name ? '' : ` ${l.name}`,
          );
        }),
      );
    },
  },
  {
    name: 'secret',
    about: 'A hint.',
    run: () => {
      print(
        sentence('Past the end of the route there is a depot with six tracks.'),
        sentence(
          'Type ',
          el('span', 't-cmd', '↑ ↑ ↓ ↓ ← → ← → B A'),
          ' on any page, or ',
          link('walk there', '/secret/'),
          '.',
        ),
      );
    },
  },
  {
    name: 'clear',
    about: 'Clear the screen.',
    run: () => {
      output.replaceChildren();
    },
  },
  {
    name: 'exit',
    about: 'Close the terminal.',
    run: () => {
      dialog?.close();
    },
  },
];

async function execute(raw: string): Promise<void> {
  const text = raw.trim();
  output.append(el('p', 't-echo', el('span', 't-prompt', PROMPT), ` ${text}`));
  if (!text) return;
  if (history[history.length - 1] !== text) history.push(text);
  recall = history.length;
  const [name = '', ...rest] = text.split(/\s+/);
  const command = commands.find((c) => c.name === name.toLowerCase());
  if (!command) {
    print(
      sentence(
        `Not a command: ${name}. Type `,
        el('span', 't-cmd', 'help'),
        '.',
      ),
    );
    return;
  }
  try {
    await command.run(rest.join(' '));
  } catch {
    print(
      sentence(
        'The route data did not load. Check the connection and try again.',
      ),
    );
  }
  output.scrollTop = output.scrollHeight;
}

/**
 * Completes a command, or a project after "open ". Returns whether it did anything;
 * when there is nothing to complete, Tab keeps moving focus.
 */
function complete(): boolean {
  const text = input.value.replace(/^\s+/, '');
  const open = /^open\s+(.*)$/i.exec(text);
  let options: string[];
  let prefix = '';
  let stem: string;
  if (open) {
    stem = (open[1] ?? '').toLowerCase();
    prefix = 'open ';
    options = (ready?.work ?? [])
      .map((p) => p.slug)
      .filter((s) => s.startsWith(stem));
  } else {
    stem = text.toLowerCase();
    options = commands.map((c) => c.name).filter((n) => n.startsWith(stem));
  }
  if (options.length === 1) {
    const only = options[0] ?? '';
    const needsArg = !open && commands.find((c) => c.name === only)?.arg;
    const value = `${prefix}${only}${needsArg ? ' ' : ''}`;
    if (value === input.value) return false;
    input.value = value;
    return true;
  }
  if (options.length > 1) {
    output.append(
      el('p', 't-echo', el('span', 't-prompt', PROMPT), ` ${text}`),
    );
    print(
      el(
        'p',
        't-say',
        ...options.flatMap((o, i) => [i ? '   ' : '', el('span', 't-cmd', o)]),
      ),
    );
    return true;
  }
  return false;
}

function build(): HTMLDialogElement {
  // The styles come with the code, so no page carries them before the terminal opens.
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  const d = document.createElement('dialog');
  d.className = 'term';
  d.setAttribute('aria-labelledby', 'term-title');
  d.lang = 'en';

  const title = el('h2', 'term-title', 'Terminal');
  title.id = 'term-title';
  const close = el('button', 'term-close', 'Close') as HTMLButtonElement;
  close.type = 'button';
  close.addEventListener('click', () => d.close());

  output = el('div', 'term-out');
  output.setAttribute('role', 'log');
  output.setAttribute('aria-live', 'polite');

  const form = document.createElement('form');
  form.className = 'term-line';
  const label = el('label', 'sr-only', 'Command');
  label.setAttribute('for', 'term-in');
  input = document.createElement('input');
  input.id = 'term-in';
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  input.enterKeyHint = 'send';
  const prompt = el('span', 't-prompt', PROMPT);
  prompt.setAttribute('aria-hidden', 'true');
  form.append(label, prompt, input);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    void execute(text);
  });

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
  });

  d.append(el('div', 'term-bar', title, close), output, form);
  // A click on the backdrop closes, a click inside the panel goes to the command line.
  d.addEventListener('click', (event) => {
    if (event.target === d) {
      const box = d.getBoundingClientRect();
      const inside =
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom;
      if (!inside) d.close();
    }
  });
  output.addEventListener('click', () => {
    if (!window.getSelection()?.toString()) input.focus();
  });
  d.addEventListener('close', () => {
    document.documentElement.classList.remove('term-open');
    returnTo?.focus();
    returnTo = null;
  });

  output.append(
    el(
      'div',
      't-block',
      sentence(
        el('strong', '', 'mkoncz.me'),
        ', on Seoul time. Type ',
        el('span', 't-cmd', 'help'),
        ' to begin.',
      ),
    ),
  );
  document.body.append(d);
  return d;
}

export function open(): void {
  dialog ??= build();
  if (dialog.open) {
    input.focus();
    return;
  }
  returnTo =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  void load().catch(() => undefined);
  document.documentElement.classList.add('term-open');
  dialog.showModal();
  input.focus();
}
