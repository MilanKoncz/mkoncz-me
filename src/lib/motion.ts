/**
 * One choreography: the route.
 * On load the overview draws itself, stations light up as the line reaches them, distances count up.
 * On scroll the detailed route keeps drawing: its tip follows a fixed reading line, and each stop's marker
 * and values light up when the tip reaches them. Exhibits get their measuring marks as the line passes.
 * Scrolling back up folds everything in again, in step: the line retracts with the reading line, and each
 * marker, value and measuring mark goes out as the tip passes back above it. Never a marker without its
 * line, never a line without its markers.
 * Transform and opacity only. Reduced motion and no JS show the end state.
 */
import gsap from 'gsap';
import { dashProgress } from './route-dashes';

const root = document.documentElement;
const tokens = getComputedStyle(root);
const num = (name: string): number =>
  Number.parseFloat(tokens.getPropertyValue(name)) || 0;
const easeOf = (name: string): string =>
  tokens.getPropertyValue(name).trim() || 'power2.out';

const DRAW = num('--dur-draw');
const COUNT = num('--dur-count');
const REVEAL = num('--dur-reveal');
const MARK = num('--dur-mark');
const EASE_DRAW = easeOf('--ease-draw');
const EASE_COUNT = easeOf('--ease-count');
const EASE_REVEAL = easeOf('--ease-reveal');
const READING_LINE = (num('--reading-line') || 62) / 100;
const DASH = num('--dash');

/** Time (0 to 1) at which an eased tween reaches a given progress. */
function timeAtProgress(ease: string, progress: number): number {
  const fn = gsap.parseEase(ease);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i += 1) {
    const mid = (lo + hi) / 2;
    if (fn(mid) < progress) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** Counter text as HTML; the comma takes half a mono cell, as in kmMono(). */
const formatKm = (value: number): string =>
  Math.round(value)
    .toLocaleString('en-GB')
    .replace(/,/g, '<span class="sep">,</span>');

/** The overview: draws once on load. */
function overview(): void {
  const track = document.querySelector<HTMLElement>('[data-draw]');
  if (!track) return;
  const markers = gsap.utils.toArray<HTMLElement>('[data-marker]');
  const counters = gsap.utils.toArray<HTMLElement>('[data-count]');
  const rulers = gsap.utils.toArray<HTMLElement>('[data-ruler]');
  const cover = document.querySelector<HTMLElement>('[data-next-cover]');

  const box = track.getBoundingClientRect();
  const start = box.left;
  const length = box.width || 1;

  const tl = gsap.timeline({ delay: 0.3 });
  tl.fromTo(
    track,
    { scaleX: 0, scaleY: 1 },
    {
      scaleX: 1,
      scaleY: 1,
      duration: DRAW,
      ease: EASE_DRAW,
      immediateRender: true,
    },
    0,
  );

  markers.forEach((marker) => {
    const m = marker.getBoundingClientRect();
    const progress = gsap.utils.clamp(
      0,
      1,
      (m.left + m.width / 2 - start) / length,
    );
    tl.fromTo(
      marker,
      { opacity: 0, scale: 0.4 },
      {
        opacity: 1,
        scale: 1,
        duration: 0.35,
        ease: 'power3.out',
        immediateRender: true,
      },
      timeAtProgress(EASE_DRAW, progress) * DRAW - 0.05,
    );
  });

  if (rulers.length) {
    tl.fromTo(
      rulers,
      { opacity: 0 },
      {
        opacity: 1,
        duration: 0.5,
        ease: 'none',
        stagger: 0.25,
        immediateRender: true,
      },
      DRAW * 0.4,
    );
  }

  if (cover) {
    const ease = gsap.parseEase('power2.out');
    tl.fromTo(
      cover,
      { xPercent: 0, x: 0 },
      {
        xPercent: 100,
        x: 0,
        duration: 0.8,
        ease: (time: number) => {
          const width = cover.offsetWidth;
          return dashProgress(ease(time) * width, width, DASH);
        },
        immediateRender: true,
      },
      DRAW,
    );
  }

  counters.forEach((counter, i) => {
    const target = Number(counter.dataset.count) || 0;
    const state = { value: 0 };
    counter.textContent = '0';
    tl.to(
      state,
      {
        value: target,
        duration: COUNT,
        ease: EASE_COUNT,
        onUpdate: () => {
          counter.innerHTML = formatKm(state.value);
        },
      },
      0.2 + i * 0.4,
    );
  });
}

/** The detailed route: the line follows the reading line; stops light up when it arrives. */
function route(signal: AbortSignal): void {
  const band = document.getElementById('route');
  const pieces = gsap.utils.toArray<HTMLElement>('[data-seg]').map((piece) => {
    const cover = piece.querySelector<HTMLElement>('[data-seg-cover]');
    const tween = cover
      ? gsap.fromTo(
          cover,
          { yPercent: 0, y: 0 },
          { yPercent: 100, y: 0, ease: 'none', paused: true },
        )
      : gsap.fromTo(
          piece,
          { scaleY: 0 },
          { scaleY: 1, ease: 'none', paused: true },
        );
    return {
      piece,
      host: piece.parentElement ?? piece,
      tween,
      afterRing: 0,
      start: 0,
      end: 0,
    };
  });

  interface Reveal {
    host: HTMLElement;
    mark: HTMLElement | null;
    timeline: gsap.core.Timeline;
    start: number;
    visible: boolean;
  }

  const reveals: Reveal[] = [];
  function light(
    host: HTMLElement,
    timeline: gsap.core.Timeline,
    mark: HTMLElement | null = null,
  ): void {
    reveals.push({ host, mark, timeline, start: 0, visible: false });
    host.addEventListener('focusin', () => timeline.pause().progress(1), {
      signal,
    });
  }

  // Stops and legs: marker and values light up when the line reaches the marker and go out when it leaves.
  gsap.utils
    .toArray<HTMLElement>('[data-stop], .route .leg')
    .forEach((stop) => {
      const mark = stop.querySelector<HTMLElement>(
        ':scope > [data-stop-mark], :scope > .leg-break',
      );
      const lit = gsap.utils.toArray<HTMLElement>(
        stop.querySelectorAll(':scope > [data-light]:not(.leg-break)'),
      );
      const tl = gsap.timeline({ paused: true });
      if (mark) {
        tl.fromTo(
          mark,
          { opacity: 0, scale: 0.4 },
          {
            opacity: 1,
            scale: 1,
            duration: MARK,
            ease: 'power3.out',
            immediateRender: true,
          },
          0,
        );
      }
      if (lit.length) {
        tl.fromTo(
          lit,
          { opacity: 0, x: -8 },
          {
            opacity: 1,
            x: 0,
            duration: REVEAL,
            ease: EASE_REVEAL,
            stagger: 0.08,
            immediateRender: true,
          },
          0.1,
        );
      }
      if (tl.getChildren().length) light(stop, tl, mark);
    });

  // Exhibits: registration marks and dimension lines draw when the line passes the plate.
  const exhibits = gsap.utils.toArray<HTMLElement>('[data-exhibit]');
  exhibits.forEach((exhibit) => {
    const corners = exhibit.querySelectorAll<HTMLElement>('[data-corner]');
    const dims = exhibit.querySelectorAll<HTMLElement>('[data-dim]');
    const square = exhibit.querySelector<HTMLElement>('[data-exhibit-mark]');
    const tl = gsap.timeline({ paused: true });
    if (square) {
      tl.fromTo(
        square,
        { opacity: 0, scale: 0.4 },
        {
          opacity: 1,
          scale: 1,
          duration: MARK,
          ease: 'power3.out',
          immediateRender: true,
        },
        0,
      );
    }
    tl.fromTo(
      corners,
      { scale: 0 },
      {
        scale: 1,
        duration: MARK,
        ease: 'power3.out',
        stagger: 0.06,
        immediateRender: true,
      },
      0,
    );
    dims.forEach((dim, i) => {
      const horizontal = dim.offsetWidth > dim.offsetHeight;
      tl.fromTo(
        dim,
        horizontal ? { scaleX: 0 } : { scaleY: 0 },
        {
          scaleX: 1,
          scaleY: 1,
          duration: REVEAL,
          ease: EASE_REVEAL,
          immediateRender: true,
        },
        0.15 + i * 0.12,
      );
    });
    light(exhibit, tl);
  });

  if (!pieces.length && !reveals.length) return;
  const first = pieces[0];
  const last = pieces.at(-1);
  const clamp = gsap.utils.clamp(0, 1);
  let readingOffset = 0;
  let bottom = 0;
  let previousScroll = window.scrollY;
  let frame = 0;

  function draw(immediate = false): void {
    const scroll = window.scrollY;
    const skip =
      immediate || Math.abs(previousScroll - scroll) > window.innerHeight;
    previousScroll = scroll;
    const reading = (scroll >= bottom - 1 ? bottom : scroll) + readingOffset;
    let tip = reading;
    if (first && last && reading > first.start) {
      const travel = last.end - first.start;
      const scrollTravel =
        Math.min(last.end, bottom + readingOffset) - first.start;
      tip =
        first.start +
        travel * clamp((reading - first.start) / Math.max(1, scrollTravel));
    }
    for (const { start, end, tween, afterRing } of pieces) {
      const length = Math.max(1, end - start);
      const progress = afterRing
        ? dashProgress(tip - start, length, DASH, afterRing)
        : clamp((tip - start) / length);
      if (tween.progress() !== progress) tween.progress(progress);
    }
    for (const reveal of reveals) {
      const point = band?.contains(reveal.host) ? tip : reading;
      const visible = point >= Math.min(reveal.start, bottom + readingOffset);
      if (visible === reveal.visible && !immediate) continue;
      reveal.visible = visible;
      const { timeline } = reveal;
      // The crossing must never float ahead of the tip, even on a fast return.
      if (skip || reveal.mark?.classList.contains('leg-break'))
        timeline.pause().progress(visible ? 1 : 0);
      else if (visible) timeline.timeScale(1).play();
      else timeline.timeScale(2).reverse();
    }
  }

  // Measure the untransformed piece edges without scrolling the window. A fragment navigation
  // can still be in progress when the page, fonts or visitor details finish loading.
  function measure(): void {
    if (signal.aborted) return;
    const scroll = window.scrollY;
    readingOffset = window.innerHeight * READING_LINE;
    bottom = Math.max(0, root.scrollHeight - window.innerHeight);
    for (const segment of pieces) {
      const box = segment.host.getBoundingClientRect();
      const style = getComputedStyle(segment.piece);
      segment.start = scroll + box.top + Number.parseFloat(style.top);
      segment.end = scroll + box.bottom - Number.parseFloat(style.bottom);
      if (segment.piece.dataset.seg === 'open') {
        segment.afterRing = Number.parseFloat(
          getComputedStyle(segment.piece, '::after').top,
        );
      }
    }
    for (const reveal of reveals) {
      const { host, mark } = reveal;
      const offset = mark ? mark.offsetTop + mark.offsetHeight / 2 : 0;
      reveal.start = scroll + host.getBoundingClientRect().top + offset;
    }
    draw(true);
  }

  measure();
  const layout = new ResizeObserver(measure);
  layout.observe(document.body);
  if (band) layout.observe(band);
  void document.fonts.ready.then(measure);
  window.addEventListener('pageshow', measure, { signal });
  window.addEventListener('resize', measure, { signal });
  window.addEventListener(
    'scroll',
    () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    },
    { passive: true, signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame);
      layout.disconnect();
    },
    { once: true },
  );
}

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  const counters = gsap.utils.toArray<HTMLElement>('[data-count]');
  overview();
  const focus = new AbortController();
  route(focus.signal);
  root.classList.add('motion-ready');

  return () => {
    focus.abort();
    root.classList.remove('motion-ready');
    counters.forEach((counter) => {
      counter.innerHTML = formatKm(Number(counter.dataset.count));
    });
  };
});
