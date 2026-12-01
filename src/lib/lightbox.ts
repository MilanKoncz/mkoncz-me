/**
 * The large view of a picture on a project page. Every plate with a zoom button opens it: the picture
 * at most at its own size, the caption below, the other pictures of the page with the arrow keys, the
 * buttons or a swipe. A modal dialog keeps focus inside and gives it back on close; Escape, the close
 * button and a click beside the picture close it. The page behind does not scroll. On a phone the
 * browser's pinch zoom stays free, so a desktop screenshot can be read.
 */

import '../styles/lightbox.css';

interface Item {
  button: HTMLButtonElement;
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
}

const items: Item[] = Array.from(
  document.querySelectorAll<HTMLButtonElement>('button[data-zoom]'),
).map((button) => {
  const figure = button.closest('figure');
  return {
    button,
    src: button.dataset.zoom ?? '',
    width: Number(button.dataset.zoomWidth),
    height: Number(button.dataset.zoomHeight),
    alt: button.getAttribute('aria-label')?.replace(/^Enlarge: /, '') ?? '',
    caption: figure?.querySelector('figcaption')?.textContent?.trim() ?? '',
  };
});

let dialog: HTMLDialogElement | undefined;
let image: HTMLImageElement;
let caption: HTMLParagraphElement;
let count: HTMLSpanElement;
let prevButton: HTMLButtonElement;
let nextButton: HTMLButtonElement;
let current = 0;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(
  className: string,
  text: string,
  label: string,
): HTMLButtonElement {
  const b = el('button', className, text);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  return b;
}

function show(index: number): void {
  const item = items[index];
  if (!item || !dialog) return;
  current = index;
  image.src = item.src;
  image.width = item.width;
  image.height = item.height;
  image.alt = item.alt;
  image.style.setProperty('--lb-width', `${item.width}px`);
  image.style.aspectRatio = `${item.width} / ${item.height}`;
  caption.textContent = item.caption;
  count.innerHTML = `${index + 1}<span class="sep">/</span>${items.length}`;
  const many = items.length > 1;
  prevButton.hidden = !many;
  nextButton.hidden = !many;
}

const step = (by: number): void =>
  show((current + by + items.length) % items.length);

function build(): HTMLDialogElement {
  const d = el('dialog', 'lightbox');
  d.setAttribute('aria-label', 'Enlarged picture');

  const bar = el('div', 'lb-bar');
  count = el('span', 'lb-count value');
  count.setAttribute('aria-hidden', 'true');
  const close = button('lb-close', 'Close', 'Close the enlarged picture');
  close.addEventListener('click', () => d.close());
  bar.append(count, close);

  const stage = el('div', 'lb-stage');
  image = el('img', 'lb-image');
  image.decoding = 'async';
  stage.append(image);

  const foot = el('div', 'lb-foot');
  prevButton = button('lb-step', 'Previous', 'Previous picture');
  nextButton = button('lb-step', 'Next', 'Next picture');
  prevButton.addEventListener('click', () => step(-1));
  nextButton.addEventListener('click', () => step(1));
  caption = el('p', 'lb-caption');
  caption.setAttribute('aria-live', 'polite');
  foot.append(prevButton, caption, nextButton);

  d.append(bar, stage, foot);

  // A click beside the picture, on the dark ground, closes.
  d.addEventListener('click', (event) => {
    if (event.target === d || event.target === stage) d.close();
  });
  d.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    }
  });

  // A horizontal swipe with one finger, only while the page is not pinch-zoomed.
  let startX = 0;
  let startY = 0;
  let tracking = false;
  stage.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0];
      tracking =
        event.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1;
      if (touch) {
        startX = touch.clientX;
        startY = touch.clientY;
      }
    },
    { passive: true },
  );
  stage.addEventListener(
    'touchend',
    (event) => {
      const touch = event.changedTouches[0];
      if (!tracking || !touch) return;
      tracking = false;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5)
        step(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );

  d.addEventListener('close', () => {
    const root = document.documentElement;
    root.classList.remove('lb-open');
    root.style.removeProperty('--lb-scrollbar');
    items[current]?.button.focus();
  });

  document.body.append(d);
  return d;
}

function open(index: number): void {
  dialog ??= build();
  show(index);
  // The page behind stands still; the scrollbar's room is kept so nothing shifts.
  const root = document.documentElement;
  root.style.setProperty(
    '--lb-scrollbar',
    `${window.innerWidth - root.clientWidth}px`,
  );
  root.classList.add('lb-open');
  dialog.showModal();
}

items.forEach((item, index) => {
  item.button.addEventListener('click', () => open(index));
});
