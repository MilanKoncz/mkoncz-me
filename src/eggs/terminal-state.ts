/** Tab-scoped terminal state. Only the elements used in terminal output can be restored. */
export const MAX_COMMAND = 512;
export const MAX_HISTORY = 100;
export const MAX_BLOCKS = 80;
const MAX_OUTPUT = 64 * 1024;
const MAX_STATE = 512 * 1024;
const STORE = 'terminal';
const encoder = new TextEncoder();

type Entry =
  | string
  | {
      tag: string;
      className: string;
      children: Entry[];
      href?: string;
      lang?: string;
    };

interface Saved {
  open: boolean;
  page: string;
  cwd: string[];
  history: string[];
  output: Entry[];
}

const tags = new Set(['p', 'div', 'span', 'pre', 'a']);
const classes = new Set([
  '',
  't-block',
  't-echo',
  't-prompt',
  't-dir',
  't-file',
  't-ls',
  't-pre',
  't-row',
  't-key',
  't-dim',
  't-error',
  't-native',
]);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const localPath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length <= 2048 &&
  /^\/(?!\/)[\w./#%-]*$/.test(value);

function validEntry(value: unknown, depth: number): value is Entry {
  if (typeof value === 'string') return value.length <= MAX_OUTPUT;
  return (
    depth < 5 &&
    object(value) &&
    typeof value.tag === 'string' &&
    tags.has(value.tag) &&
    typeof value.className === 'string' &&
    classes.has(value.className) &&
    (value.tag === 'a' ? localPath(value.href) : value.href === undefined) &&
    (value.lang === undefined ||
      (typeof value.lang === 'string' && /^[a-z]{2,3}$/i.test(value.lang))) &&
    Array.isArray(value.children) &&
    value.children.length <= 512 &&
    value.children.every((child: unknown) => validEntry(child, depth + 1))
  );
}

function snapshot(node: Node): Entry {
  if (!(node instanceof HTMLElement)) return node.textContent ?? '';
  const href = node.getAttribute('href');
  return {
    tag: node.localName,
    className: node.className,
    children: Array.from(node.childNodes, snapshot),
    ...(href ? { href } : {}),
    ...(node.lang ? { lang: node.lang } : {}),
  };
}

export function rebuild(entry: Entry): Node {
  if (typeof entry === 'string') return document.createTextNode(entry);
  const node = document.createElement(entry.tag);
  node.className = entry.className;
  if (entry.lang) node.lang = entry.lang;
  if (entry.href) node.setAttribute('href', entry.href);
  node.append(...entry.children.map(rebuild));
  return node;
}

export function saveState(
  state: Omit<Saved, 'output'>,
  output: HTMLElement,
): void {
  try {
    const entries: Entry[] = [];
    let size = 2;
    for (
      let block = output.lastElementChild;
      block;
      block = block.previousElementSibling
    ) {
      const entry = snapshot(block);
      size +=
        encoder.encode(JSON.stringify(entry)).length + (entries.length ? 1 : 0);
      if (size > MAX_OUTPUT) break;
      entries.push(entry);
    }
    sessionStorage.setItem(
      STORE,
      JSON.stringify({ ...state, output: entries.reverse() }),
    );
  } catch {
    // Without storage the terminal still works for this visit.
  }
}

export function restoreState(): Saved | undefined {
  try {
    const raw = sessionStorage.getItem(STORE);
    if (!raw || raw.length > MAX_STATE) return;
    const state: unknown = JSON.parse(raw);
    if (
      !object(state) ||
      typeof state.open !== 'boolean' ||
      !localPath(state.page)
    )
      return;
    const { cwd, history, output } = state;
    if (
      !Array.isArray(cwd) ||
      cwd.length > 32 ||
      !cwd.every(
        (s: unknown) => typeof s === 'string' && /^[\w.-]{1,128}$/.test(s),
      ) ||
      !Array.isArray(history) ||
      history.length > MAX_HISTORY ||
      !history.every(
        (s: unknown) => typeof s === 'string' && s.length <= MAX_COMMAND,
      ) ||
      !Array.isArray(output) ||
      output.length > MAX_BLOCKS ||
      !output.every((entry: unknown) => validEntry(entry, 0)) ||
      encoder.encode(JSON.stringify(output)).length > MAX_OUTPUT
    )
      return;
    return { open: state.open, page: state.page, cwd, history, output };
  } catch {
    return undefined;
  }
}
