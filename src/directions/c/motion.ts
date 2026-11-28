/**
 * Direction C, Coordinates: the route draws itself, stations light up as the line reaches them,
 * distances count up, and each station sign's rule draws in once.
 * Transform and opacity only; the counters change text inside a fixed-width box.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const tokens = getComputedStyle(root);
const seconds = (name: string): number =>
  Number.parseFloat(tokens.getPropertyValue(name)) || 0;
const easeOf = (name: string): string =>
  tokens.getPropertyValue(name).trim() || 'power2.out';

const DRAW = seconds('--c-dur-draw');
const COUNT = seconds('--c-dur-count');
const RULE = seconds('--c-dur-rule');
const EASE_DRAW = easeOf('--c-ease-draw');
const EASE_COUNT = easeOf('--c-ease-count');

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

const mm = gsap.matchMedia();

mm.add(
  {
    motion: '(prefers-reduced-motion: no-preference)',
    across: '(min-width: 700px)',
  },
  (context) => {
    const { motion, across } = context.conditions as {
      motion: boolean;
      across: boolean;
    };
    if (!motion) return;

    const track = document.querySelector<HTMLElement>('[data-c-track]');
    const markers = gsap.utils.toArray<HTMLElement>('[data-c-marker]');
    const counters = gsap.utils.toArray<HTMLElement>('[data-c-count]');

    if (track) {
      const box = track.getBoundingClientRect();
      const start = across ? box.left : box.top;
      const length = across ? box.width : box.height;

      const tl = gsap.timeline({ delay: 0.3 });
      tl.fromTo(
        track,
        across ? { scaleX: 0, scaleY: 1 } : { scaleY: 0, scaleX: 1 },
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
        const center = across ? m.left + m.width / 2 : m.top + m.height / 2;
        const progress = gsap.utils.clamp(0, 1, (center - start) / length);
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

      const rulers = gsap.utils.toArray<HTMLElement>('[data-c-ruler]');
      if (rulers.length) {
        tl.fromTo(
          rulers,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.5,
            ease: 'none',
            stagger: 0.3,
            immediateRender: true,
          },
          DRAW * 0.4,
        );
      }

      const next = document.querySelector<HTMLElement>('[data-c-next]');
      if (next) {
        tl.fromTo(
          next,
          across ? { scaleX: 0 } : { scaleY: 0 },
          {
            scaleX: 1,
            scaleY: 1,
            duration: 0.8,
            ease: 'power2.out',
            immediateRender: true,
          },
          DRAW,
        );
      }

      counters.forEach((counter, i) => {
        const target = Number(counter.dataset.cCount) || 0;
        const state = { value: 0 };
        counter.textContent = '0';
        tl.to(
          state,
          {
            value: target,
            duration: COUNT,
            ease: EASE_COUNT,
            onUpdate: () => {
              counter.textContent = Math.round(state.value).toLocaleString(
                'en-GB',
              );
            },
          },
          0.2 + i * 0.4,
        );
      });
    }

    gsap.utils.toArray<HTMLElement>('main [data-c-rule]').forEach((rule) => {
      gsap.from(rule, {
        scaleX: 0,
        duration: RULE,
        ease: 'power3.inOut',
        scrollTrigger: { trigger: rule, start: 'top 88%', once: true },
      });
    });

    root.classList.add('c-ready');
    return () => {
      root.classList.remove('c-ready');
      counters.forEach((counter) => {
        counter.textContent = Number(counter.dataset.cCount).toLocaleString(
          'en-GB',
        );
      });
    };
  },
);

document.fonts.ready.then(() => ScrollTrigger.refresh());
