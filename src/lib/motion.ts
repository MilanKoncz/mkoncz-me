/**
 * One choreography: the route.
 * On load the overview draws itself, stations light up as the line reaches them, distances count up.
 * On scroll the detailed route keeps drawing: its tip follows a fixed reading line, and each stop's marker
 * and values light up when the tip reaches them. The work siding draws beside it the same way; its two
 * turnouts show when the tip reaches them. Exhibits get their measuring marks as the line passes.
 * Scrolling back up folds everything in again, in step: the line retracts with the reading line, and each
 * marker, value and measuring mark goes out as the tip passes back above it. Never a marker without its
 * line, never a line without its markers.
 * Transform and opacity only. Reduced motion and no JS show the end state.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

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
const LINE = `${num('--reading-line') || 62}%`;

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
    tl.fromTo(
      cover,
      { xPercent: 0, x: 0 },
      {
        xPercent: 101,
        x: 0,
        duration: 0.8,
        ease: 'power2.out',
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

/**
 * Whether a point of an element already lies above the reading line when the page opens
 * (at the top, after a jump to an anchor, or with a restored scroll position).
 * Those parts start at their end state, in step with the line, which is drawn to the reading line at once.
 */
const aboveLine = (el: Element, offset = 0): boolean =>
  el.getBoundingClientRect().top + offset <
  (window.innerHeight * (num('--reading-line') || 62)) / 100;

/**
 * A part that lights up when the tip of the line passes it going down and goes out when the tip passes it
 * going up. A fast jump (far in one frame) shows the new state at once instead of animating it.
 */
function light(
  tl: gsap.core.Timeline,
  host: HTMLElement,
  start: string,
  lit: boolean,
  signal: AbortSignal,
): void {
  // Set at once, the timeline is paused there: left running, it would carry on in its last direction.
  const fast = (self: ScrollTrigger): boolean =>
    Math.abs(self.getVelocity()) > window.innerHeight * 6;
  if (lit) tl.progress(1);
  ScrollTrigger.create({
    trigger: host,
    start,
    onEnter: (self) => {
      if (fast(self)) tl.pause().progress(1);
      else tl.timeScale(1).play();
    },
    onLeaveBack: (self) => {
      // Going out runs twice as fast as lighting up, so it never lags behind the retracting line.
      if (fast(self)) tl.pause().progress(0);
      else tl.timeScale(2).reverse();
    },
  });
  // Keyboard focus never lands on something still waiting for the line.
  host.addEventListener('focusin', () => tl.pause().progress(1), { signal });
}

/** The detailed route: the line follows the reading line; stops light up when it arrives. */
function route(signal: AbortSignal): void {
  const pieces = gsap.utils.toArray<HTMLElement>('[data-seg]');
  const last = pieces.length - 1;

  pieces.forEach((piece, i) => {
    // The piece is scaled to 0 while ScrollTrigger measures, so measure its stop instead.
    // A piece starts --mc below the stop's top and ends --mc below the stop's bottom.
    const host = piece.parentElement ?? piece;
    const offset = piece.offsetTop;
    const cover =
      piece.dataset.seg === 'open'
        ? piece.querySelector<HTMLElement>('[data-seg-cover]')
        : null;
    if (piece.dataset.seg === 'open' && !cover) return;
    const tween = cover
      ? gsap.fromTo(
          cover,
          { yPercent: 0, y: 0 },
          { yPercent: 101, y: 0, ease: 'none', paused: true },
        )
      : gsap.fromTo(
          piece,
          { scaleY: 0 },
          { scaleY: 1, ease: 'none', paused: true },
        );
    // The tip is the reading line, both ways. On refresh (load, anchor, restored position) it is set at once.
    const follow = (self: ScrollTrigger): void => {
      tween.progress(self.progress);
    };
    ScrollTrigger.create({
      trigger: host,
      start: `top+=${offset} ${LINE}`,
      end:
        i === last
          ? `clamp(bottom+=${offset} ${LINE})`
          : `bottom+=${offset} ${LINE}`,
      onUpdate: follow,
      onRefresh: follow,
    });
  });

  // Stops and legs: marker and values light up when the line reaches the marker and go out when it leaves.
  // The last stop on the page may never reach the reading line, so its start is clamped to the end of the page.
  const allStops = gsap.utils.toArray<HTMLElement>('[data-stop]');
  const lastStop = allStops[allStops.length - 1];
  gsap.utils
    .toArray<HTMLElement>('[data-stop], .route .leg')
    .forEach((stop) => {
      const mark = stop.querySelector<HTMLElement>(':scope > [data-stop-mark]');
      const lit = gsap.utils.toArray<HTMLElement>(
        stop.querySelectorAll(':scope > [data-light]'),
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
      if (!tl.getChildren().length) return;

      // The top of the line piece is the marker's centre: light up exactly when the tip gets there.
      const piece = stop.querySelector<HTMLElement>(':scope > [data-seg]');
      const offset = piece?.offsetTop ?? mark?.offsetTop ?? 0;
      const end = stop === lastStop;
      light(
        tl,
        stop,
        end ? `clamp(top+=${offset} ${LINE})` : `top+=${offset} ${LINE}`,
        aboveLine(stop, offset),
        signal,
      );
    });

  // Turnouts of the work siding: they show when the tip of the line reaches their top.
  gsap.utils.toArray<SVGElement>('[data-turnout]').forEach((turnout) => {
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(
      turnout,
      { opacity: 0 },
      { opacity: 1, duration: MARK, ease: 'none', immediateRender: true },
      0,
    );
    light(
      tl,
      turnout as unknown as HTMLElement,
      `top ${LINE}`,
      aboveLine(turnout),
      signal,
    );
  });

  // Exhibits: registration marks and dimension lines draw when the line passes the plate.
  const exhibits = gsap.utils.toArray<HTMLElement>('[data-exhibit]');
  const lastExhibit = exhibits[exhibits.length - 1];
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
    light(
      tl,
      exhibit,
      exhibit === lastExhibit ? `clamp(top ${LINE})` : `top ${LINE}`,
      aboveLine(exhibit),
      signal,
    );
  });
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

document.fonts.ready.then(() => ScrollTrigger.refresh());
