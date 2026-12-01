/**
 * The cabinet: one full-window dialog that runs any cartridge.
 * Fixed ticks of 1/60 s independent of the frame rate, start, pause and game-over screens,
 * score, best, lives, level and boosters, keyboard and touch on the same buttons,
 * best scores in localStorage, optional sound. The tab going hidden pauses the game.
 */
import css from './cabinet.css?inline';
import { trackHash, type Track } from '../names';
import { glitch as glitching, stack } from '../glitch';
import { holdSteady } from './blink';
import { Pen } from './pen';
import { best, record } from './scores';
import { hush, play, setSound, soundOn, wake } from './sound';
import type { Button, Cartridge, Session, Signal } from './types';

const TICK_MS = 1000 / 60;
/** Longest frame gap that still counts: after a stall the game resumes instead of racing ahead. */
const MAX_GAP_MS = 250;
const MAX_TICKS_PER_FRAME = 8;
/** How long the last moment stays on screen before the game-over screen. */
const ENDING_MS = 1100;

type Phase = 'start' | 'play' | 'paused' | 'ending' | 'over';

const KEYS: Record<string, Button> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'fire',
  KeyX: 'fire',
  KeyK: 'fire',
  ShiftLeft: 'jump',
  ShiftRight: 'jump',
  KeyH: 'jump',
  Enter: 'select',
  NumpadEnter: 'select',
};

interface PadKey {
  button: Button;
  label: string;
  icon: string;
}

/** Two groups per pad: moving (left thumb) and acting (right thumb). */
const PAD: Record<
  Cartridge['pad'],
  { move: readonly PadKey[]; act: readonly PadKey[] }
> = {
  cross: {
    move: [
      { button: 'up', label: 'Up', icon: 'M6 15 12 9 18 15' },
      { button: 'left', label: 'Left', icon: 'M15 6 9 12 15 18' },
      { button: 'right', label: 'Right', icon: 'M9 6 15 12 9 18' },
      { button: 'down', label: 'Down', icon: 'M6 9 12 15 18 9' },
    ],
    act: [],
  },
  paddle: {
    move: [
      { button: 'left', label: 'Left', icon: 'M15 6 9 12 15 18' },
      { button: 'right', label: 'Right', icon: 'M9 6 15 12 9 18' },
    ],
    act: [{ button: 'fire', label: 'Fire', icon: 'M12 4V9M12 13V14M12 18V19' }],
  },
  ship: {
    move: [
      { button: 'left', label: 'Turn left', icon: 'M15 6 9 12 15 18' },
      { button: 'right', label: 'Turn right', icon: 'M9 6 15 12 9 18' },
      {
        button: 'jump',
        label: 'Jump',
        icon: 'M5 12H8M16 12H19M12 5V8M12 16V19',
      },
    ],
    act: [
      {
        button: 'up',
        label: 'Thrust',
        icon: 'M6 15 12 9 18 15M6 20 12 14 18 20',
      },
      { button: 'fire', label: 'Fire', icon: 'M12 4V9M12 13V14M12 18V19' },
    ],
  },
  none: { move: [], act: [] },
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function button(label: string, className = ''): HTMLButtonElement {
  const b = el('button', className, label);
  b.type = 'button';
  return b;
}

/** "12,480" with the comma at half a mono cell. */
function mono(target: HTMLElement, n: number): void {
  const parts = Math.max(0, Math.round(n)).toLocaleString('en-GB').split(',');
  target.replaceChildren();
  parts.forEach((part, i) => {
    if (i > 0) target.append(el('span', 'sep', ','));
    target.append(part);
  });
}

function icon(path: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', path);
  svg.append(p);
  return svg;
}

export interface Opened {
  close(): void;
}

/** Opens a cartridge in the cabinet. onClose runs after the dialog has closed and focus has gone back. */
export function openCabinet(
  cart: Cartridge,
  track: Track,
  opener: HTMLElement | null,
  onClose: () => void,
): Opened {
  const sources = new Map<string | number, Button>();
  const pressed = new Set<Button>();
  let phase: Phase = 'start';
  let session: Session | undefined;
  let choice = cart.choice?.initial;
  let frame = 0;
  let last = 0;
  let carry = 0;
  let endingAt = 0;
  let recordMessage = '';
  let scale = 1;
  const stops: (() => void)[] = [];

  if (!document.getElementById('cab-style')) {
    const style = el('style');
    style.id = 'cab-style';
    style.textContent = css;
    document.head.append(style);
  }

  // Frame.
  const dialog = el('dialog', 'cab');
  dialog.lang = 'en';
  dialog.setAttribute('aria-labelledby', 'cab-title');
  dialog.dataset['track'] = trackHash(cart.id);

  const glitch = el('span', 'glitch');
  glitch.setAttribute('aria-hidden', 'true');
  stack(glitch, track.names);
  stops.push(glitching(glitch, [2500, 5000]));
  const title = el('h2', 'cab-name', glitch, el('span', 'sr-only', track.kind));
  title.id = 'cab-title';

  const values = {
    score: el('dd', 'value'),
    best: el('dd', 'value'),
    lives: el('dd', 'value'),
    level: el('dd', 'value'),
  };
  const bestItem = el('div', '', el('dt', '', 'Best'), values.best);
  const hud = el(
    'dl',
    'cab-hud',
    el('div', '', el('dt', '', 'Score'), values.score),
    bestItem,
    el('div', '', el('dt', '', cart.labels?.lives ?? 'Lives'), values.lives),
    el('div', '', el('dt', '', cart.labels?.level ?? 'Level'), values.level),
  );
  // Where a game has a difficulty, the HUD names it, in words.
  const difficulty = el('dd', 'cab-word');
  if (cart.choice)
    hud.append(el('div', '', el('dt', '', cart.choice.label), difficulty));
  const boosters = el('ul', 'cab-boosters');
  boosters.setAttribute('aria-label', 'Boosters');

  const soundButton = button('Sound', 'cab-tool');
  soundButton.setAttribute('aria-pressed', String(soundOn()));
  const pauseButton = button('Pause', 'cab-tool');
  const closeButton = button('Close', 'cab-tool');
  const tools = el('div', 'cab-tools', soundButton, pauseButton, closeButton);
  // Games with rules keep them one press away, at any time.
  const helpButton = cart.rules ? button('How to play', 'cab-tool') : undefined;
  if (helpButton) tools.prepend(helpButton);

  const canvas = el('canvas', 'cab-canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d', { alpha: false });
  const pen = ctx ? new Pen(ctx) : undefined;
  const screen = el('div', 'cab-screen');
  screen.hidden = true;
  const field = el('div', 'cab-field', canvas);
  field.tabIndex = -1;
  field.setAttribute('aria-label', `${track.kind}, playfield`);
  field.setAttribute('role', 'application');
  const caption = el('p', 'cab-caption');
  // The screens (start, pause, game over) lie over the field; on a phone they sit below it.
  const stage = el('div', 'cab-stage', field, screen, caption);

  const move = el('div', 'pad-move');
  const act = el('div', 'pad-act');
  const pad = el('div', `cab-pad pad-${cart.pad}`, move, act);
  const keys = [
    ...PAD[cart.pad].move.map((key) => ({ key, group: move })),
    ...PAD[cart.pad].act.map((key) => ({ key, group: act })),
  ];
  for (const { key, group } of keys) {
    const b = button(
      '',
      `pad-key key-${key.label.toLowerCase().replace(/\s+/g, '-')}`,
    );
    b.append(icon(key.icon), el('span', 'pad-label', key.label));
    const release = (event: PointerEvent): void => {
      sources.delete(event.pointerId);
      const stillDown = Array.from(sources).some(
        ([source, action]) =>
          typeof source === 'number' && action === key.button,
      );
      b.classList.toggle('down', stillDown);
    };
    b.addEventListener('pointerdown', (event) => {
      if (phase !== 'play') return;
      event.preventDefault();
      dialog.classList.add('touch');
      b.setPointerCapture(event.pointerId);
      hold(event.pointerId, key.button);
      b.classList.add('down');
    });
    // Screen readers and switch access activate with a click and no pointer: count it as one press.
    b.addEventListener('click', (event) => {
      if (phase === 'play' && event.detail === 0) pressed.add(key.button);
    });
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
    b.addEventListener('contextmenu', (event) => event.preventDefault());
    group.append(b);
  }

  const announcer = el('p', 'sr-only');
  announcer.setAttribute('aria-live', 'polite');
  const say = (text: string): void => {
    announcer.textContent = text;
  };

  dialog.append(
    el('div', 'cab-bar', title, hud, boosters, tools),
    stage,
    pad,
    announcer,
  );
  document.body.append(dialog);

  // Size: the playfield keeps its aspect ratio and fills the stage; the backing store follows the pixel ratio.
  const fit = (): void => {
    const box = stage.getBoundingClientRect();
    const narrow = window.matchMedia('(max-width: 699px)').matches;
    // On a phone the field fills the width and the screens follow below it.
    const room = narrow ? box.width * 2 : box.height - caption.offsetHeight;
    scale = Math.max(
      0.1,
      Math.min(box.width / cart.view.width, room / cart.view.height),
    );
    const w = Math.floor(cart.view.width * scale);
    const h = Math.floor(cart.view.height * scale);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    field.style.width = `${w}px`;
    // The screens over the field never grow wider than the field itself.
    stage.style.setProperty('--field-w', `${w}px`);
    field.style.height = `${h}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx?.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    draw();
  };
  const resize = new ResizeObserver(fit);
  resize.observe(stage);

  // HUD.
  const variant = (): string | undefined => (cart.choice ? choice : undefined);
  const shown = { score: -1, best: -1, lives: -1, level: -1, boosters: '' };
  function updateHud(): void {
    const status = session?.status;
    const score = status?.score ?? 0;
    const top = Math.max(
      best(cart.id, variant()) ?? 0,
      phase === 'over' ? 0 : score,
    );
    if (score !== shown.score) mono(values.score, (shown.score = score));
    if (top !== shown.best) mono(values.best, (shown.best = top));
    // No best yet: the value stays hidden instead of showing a zero.
    bestItem.hidden = top === 0;
    const lives = status?.lives ?? 0;
    if (lives !== shown.lives) mono(values.lives, (shown.lives = lives));
    const level = status?.level ?? 1;
    if (level !== shown.level) mono(values.level, (shown.level = level));
    const list = session?.boosters() ?? [];
    const names = list.map((b) => b.name).join('|');
    if (names !== shown.boosters) {
      shown.boosters = names;
      boosters.replaceChildren(
        ...list.map((b) => {
          const meter = el('span', 'meter');
          meter.setAttribute('aria-hidden', 'true');
          return el('li', '', el('span', 'booster-name', b.name), meter);
        }),
      );
    }
    list.forEach((b, i) => {
      const meter = boosters.children[i]?.querySelector<HTMLElement>('.meter');
      if (meter)
        meter.style.transform = `scaleX(${Math.max(0, Math.min(1, b.left))})`;
    });
    const word =
      cart.choice?.options.find((o) => o.value === choice)?.label ?? '';
    if (difficulty.textContent !== word) difficulty.textContent = word;
    const line = session?.caption?.(touchMode()) ?? '';
    if (caption.textContent !== line) caption.textContent = line;
    const news = session?.news?.();
    if (news) say(news);
  }

  function touchMode(): boolean {
    return (
      dialog.classList.contains('touch') ||
      window.matchMedia('(pointer: coarse)').matches
    );
  }

  function draw(): void {
    if (!pen) return;
    pen.begin(cart.view.width, cart.view.height);
    session?.draw(pen);
    pen.flush(1 / scale);
  }

  // Signals from the engine.
  function handle(signals: readonly Signal[]): void {
    for (const signal of signals) {
      if (signal.type === 'sound') play(signal.cue);
      else if (signal.type === 'lifeLost' && signal.lives > 0) {
        say(
          signal.lives === 1
            ? 'Life lost. Last life.'
            : `Life lost. ${signal.lives} left.`,
        );
      } else if (signal.type === 'levelUp') say(`Level ${signal.level}.`);
      else if (signal.type === 'powerUpStarted') say(`${signal.power} on.`);
    }
  }

  // Loop.
  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    if (phase === 'play' && session) {
      carry += Math.min(MAX_GAP_MS, now - last);
      let ticks = 0;
      while (carry >= TICK_MS && ticks < MAX_TICKS_PER_FRAME) {
        // A tap shorter than a tick still counts as held for that tick.
        const active = new Set([...sources.values(), ...pressed]);
        const signals = session.step({ held: active, pressed });
        pressed.clear();
        handle(signals);
        carry -= TICK_MS;
        ticks += 1;
        if (session.status.gameOver) {
          const previous = best(cart.id, variant());
          const fresh = record(cart.id, session.status.score, variant());
          recordMessage = '';
          if (fresh)
            recordMessage =
              previous === undefined ? 'First best score.' : 'New best score.';
          phase = 'ending';
          endingAt = now + ENDING_MS;
          break;
        }
      }
      if (ticks === MAX_TICKS_PER_FRAME) carry = 0;
    } else if (phase === 'ending') {
      carry += Math.min(MAX_GAP_MS, now - last);
      while (carry >= TICK_MS) {
        session?.settle?.();
        carry -= TICK_MS;
      }
      if (now >= endingAt) showOver();
    }
    last = now;
    draw();
    updateHud();
  }

  // Screens.
  function showScreen(...content: Node[]): void {
    screen.replaceChildren(el('div', 'screen-box', ...content));
    screen.hidden = false;
    field.classList.add('dimmed');
    screen
      .querySelector<HTMLElement>('[data-primary]')
      ?.focus({ preventScroll: true });
    screen.scrollIntoView({ block: 'nearest' });
  }

  function hideScreen(): void {
    screen.hidden = true;
    screen.replaceChildren();
    field.classList.remove('dimmed');
    field.focus({ preventScroll: true });
  }

  function primary(label: string, action: () => void): HTMLButtonElement {
    const b = button(label, 'screen-primary');
    b.dataset['primary'] = '';
    b.addEventListener('click', action);
    return b;
  }

  function secondary(label: string, action: () => void): HTMLButtonElement {
    const b = button(label, 'screen-secondary');
    b.addEventListener('click', action);
    return b;
  }

  function fillBest(line: HTMLElement): HTMLElement {
    const top = best(cart.id, variant());
    const level = cart.choice?.options.find((o) => o.value === choice)?.label;
    line.replaceChildren();
    if (top === undefined) {
      line.textContent = level
        ? `No best score on ${level.toLowerCase()} yet.`
        : 'No best score yet.';
      return line;
    }
    const v = el('span', 'value');
    mono(v, top);
    line.append('Best ', v, level ? ` on ${level.toLowerCase()}` : '');
    return line;
  }

  const bestLine = (): HTMLElement => fillBest(el('p', 'screen-best'));

  const seedNow = (): number =>
    (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;

  function showStart(): void {
    phase = 'start';
    // A fresh game stands behind the start screen, so the field and the values are real from the start.
    session = cart.start(seedNow(), choice);
    const keys = el(
      'dl',
      'screen-keys',
      ...cart.keys.map((k) =>
        el('div', '', el('dt', '', k.keys), el('dd', '', k.does)),
      ),
    );
    const parts: Node[] = [
      el('h3', 'screen-title', track.kind),
      el('p', 'screen-note', track.note),
      keys,
    ];
    if (cart.touch) parts.push(el('p', 'screen-touch', cart.touch));
    if (cart.rules) parts.push(rulesBlock());
    if (cart.boosters.length) {
      parts.push(
        el('p', 'screen-boosters', `Boosters: ${cart.boosters.join(', ')}.`),
      );
    }
    const bestNow = bestLine();
    if (cart.choice) {
      const group = el(
        'fieldset',
        'screen-choice',
        el('legend', '', cart.choice.label),
      );
      for (const option of cart.choice.options) {
        const id = `cab-choice-${option.value}`;
        const radio = el('input');
        radio.type = 'radio';
        radio.name = 'cab-choice';
        radio.id = id;
        radio.value = option.value;
        radio.checked = option.value === choice;
        radio.addEventListener('change', () => {
          choice = option.value;
          session = cart.start(seedNow(), choice);
          fillBest(bestNow);
          updateHud();
        });
        const label = el('label', '', radio, option.label);
        label.htmlFor = id;
        group.append(label);
      }
      parts.push(group);
    }
    parts.push(bestNow, el('div', 'screen-actions', primary('Start', begin)));
    showScreen(...parts);
    updateHud();
  }

  function begin(): void {
    session = cart.start(seedNow(), choice);
    shown.boosters = '';
    clearInput();
    carry = 0;
    last = performance.now();
    phase = 'play';
    pauseButton.disabled = false;
    pauseButton.textContent = 'Pause';
    wake();
    hideScreen();
    say('Game started.');
  }

  /** The rules as a short list under their own heading. */
  function rulesBlock(): HTMLElement {
    return el(
      'div',
      'screen-rules',
      el('h4', 'screen-rules-title', 'How to play'),
      el('ol', '', ...(cart.rules ?? []).map((line) => el('li', '', line))),
    );
  }

  /** "How to play": pauses a running game, shows the rules, and Back returns to the screen before. */
  function help(): void {
    if (phase === 'ending') return;
    if (phase === 'play') pause();
    const before = screen.hidden ? undefined : screen.firstElementChild;
    showScreen(
      el('h3', 'screen-title', 'How to play'),
      el(
        'ol',
        'screen-rules',
        ...(cart.rules ?? []).map((line) => el('li', '', line)),
      ),
      el(
        'div',
        'screen-actions',
        primary('Back', () => {
          if (!before) {
            hideScreen();
            return;
          }
          screen.replaceChildren(before);
          before
            .querySelector<HTMLElement>('[data-primary]')
            ?.focus({ preventScroll: true });
        }),
      ),
    );
  }

  function pause(): void {
    if (phase !== 'play') return;
    phase = 'paused';
    clearInput();
    hush();
    pauseButton.textContent = 'Resume';
    showScreen(
      el('h3', 'screen-title', 'Paused'),
      bestLine(),
      el(
        'div',
        'screen-actions',
        primary('Resume', resume),
        secondary('Restart', begin),
        secondary('Back to the tracks', close),
      ),
    );
  }

  function resume(): void {
    if (phase !== 'paused') return;
    phase = 'play';
    last = performance.now();
    carry = 0;
    wake();
    pauseButton.textContent = 'Pause';
    hideScreen();
  }

  function showOver(): void {
    phase = 'over';
    pauseButton.disabled = true;
    const score = session?.status.score ?? 0;
    const v = el('span', 'value');
    mono(v, score);
    const parts: Node[] = [
      el('h3', 'screen-title', 'Game over'),
      el('p', 'screen-score', v),
    ];
    if (recordMessage) parts.push(el('p', 'screen-new', recordMessage));
    else parts.push(bestLine());
    parts.push(
      el(
        'div',
        'screen-actions',
        primary('Play again', begin),
        secondary('Back to the tracks', close),
      ),
    );
    showScreen(...parts);
    say(`Game over. ${score} points. ${recordMessage}`.trimEnd());
  }

  // Input.

  function hold(source: string | number, action: Button, repeat = false): void {
    if (!repeat && !Array.from(sources.values()).includes(action))
      pressed.add(action);
    sources.set(source, action);
  }
  dialog.addEventListener('keydown', (event) => {
    // A focused button keeps Enter and Space for itself.
    if (
      (event.key === 'Enter' || event.key === ' ') &&
      event.target instanceof HTMLButtonElement
    )
      return;
    // Escape is handled here, not through the dialog's cancel: a second Escape would otherwise close it mid-game.
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.repeat) return;
      if (phase === 'play') pause();
      else close();
      return;
    }
    if (event.key === 'p' || event.key === 'P') {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey)
        return;
      if (phase === 'play') {
        event.preventDefault();
        pause();
      } else if (phase === 'paused') {
        event.preventDefault();
        resume();
      }
      return;
    }
    if (phase !== 'play') return;
    const mapped = KEYS[event.code];
    if (!mapped || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    hold(event.code, mapped, event.repeat);
  });
  dialog.addEventListener('keyup', (event) => {
    sources.delete(event.code);
  });
  // Escape pauses a running game; anywhere else it leaves the cabinet.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (phase === 'play') pause();
    else close();
  });

  field.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') dialog.classList.add('touch');
    if (phase !== 'play' || !session?.point || event.target !== canvas) return;
    const box = canvas.getBoundingClientRect();
    session.point(
      ((event.clientX - box.left) / box.width) * cart.view.width,
      ((event.clientY - box.top) / box.height) * cart.view.height,
    );
  });

  soundButton.addEventListener('click', (event) => {
    setSound(!soundOn());
    soundButton.setAttribute('aria-pressed', String(soundOn()));
    // After a click, back to the playfield; from the keyboard, focus stays on the button.
    if (phase === 'play' && event.detail > 0)
      field.focus({ preventScroll: true });
  });
  pauseButton.addEventListener('click', () => {
    if (phase === 'play') pause();
    else if (phase === 'paused') resume();
  });
  closeButton.addEventListener('click', close);
  helpButton?.addEventListener('click', help);

  const onVisibility = (): void => {
    if (document.hidden) pause();
  };
  document.addEventListener('visibilitychange', onVisibility);
  function clearInput(): void {
    sources.clear();
    pressed.clear();
    pad
      .querySelectorAll('.down')
      .forEach((key) => key.classList.remove('down'));
  }
  window.addEventListener('blur', clearInput);

  let closed = false;
  function close(): void {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    stops.forEach((stop) => stop());
    hush();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', clearInput);
    if (dialog.open) dialog.close();
    dialog.remove();
    document.documentElement.classList.remove('cab-open');
    opener?.focus({ preventScroll: true });
    onClose();
  }

  holdSteady(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  document.documentElement.classList.add('cab-open');
  dialog.showModal();
  pauseButton.disabled = true;
  fit();
  showStart();
  last = performance.now();
  frame = requestAnimationFrame(loop);

  return { close };
}
