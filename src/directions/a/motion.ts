/**
 * Direction A, Editorial: motion.
 * Restrained reveals that lead the reading order. Transform and opacity only.
 * Durations and eases come from tokens.css.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

const root = document.documentElement;
const tokens = getComputedStyle(root);
const seconds = (name: string): number =>
  Number.parseFloat(tokens.getPropertyValue(name)) || 0;
const ease = (name: string): string =>
  tokens.getPropertyValue(name).trim() || 'power2.out';

const t = {
  line: seconds('--a-dur-line'),
  cover: seconds('--a-dur-cover'),
  fade: seconds('--a-dur-fade'),
  stagger: seconds('--a-stagger-line'),
  easeLine: ease('--a-ease-line'),
  easeCover: ease('--a-ease-cover'),
  easeFade: ease('--a-ease-fade'),
};

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  const coverItems = gsap.utils.toArray<HTMLElement>('[data-a-cover]');
  const coverVeil = document.querySelector<HTMLElement>('.cover [data-a-veil]');

  // Cover: the masthead rises in CSS from the first paint; deck, cover lines and portrait follow.
  const cover = gsap.timeline({ delay: 0.35 });
  cover.from(coverItems, {
    autoAlpha: 0,
    y: 16,
    duration: t.fade,
    ease: t.easeFade,
    stagger: 0.12,
  });
  if (coverVeil) {
    cover.fromTo(
      coverVeil,
      { scaleY: 1 },
      { scaleY: 0, duration: t.cover, ease: t.easeCover },
      0.1,
    );
  }

  // Every page: the running-head rule draws, the heading rises line by line.
  gsap.utils.toArray<HTMLElement>('.page:not(.cover)').forEach((page) => {
    const rule = page.querySelector<HTMLElement>('[data-a-rule]');
    const title = page.querySelector<HTMLElement>('[data-a-title]');

    if (rule) {
      gsap.from(rule, {
        scaleX: 0,
        duration: t.cover,
        ease: t.easeCover,
        scrollTrigger: { trigger: page, start: 'top 85%', once: true },
      });
    }

    if (title) {
      SplitText.create(title, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit(self) {
          return gsap.from(self.lines, {
            yPercent: 105,
            duration: t.line,
            ease: t.easeLine,
            stagger: t.stagger,
            scrollTrigger: { trigger: title, start: 'top 85%', once: true },
          });
        },
      });
    }
  });

  // Plates outside the cover: the paper veil lifts once the picture is in view.
  gsap.utils
    .toArray<HTMLElement>('.page:not(.cover) [data-a-veil]')
    .forEach((veil) => {
      gsap.fromTo(
        veil,
        { scaleY: 1 },
        {
          scaleY: 0,
          duration: t.cover,
          ease: t.easeCover,
          scrollTrigger: {
            trigger: veil.parentElement ?? veil,
            start: 'top 80%',
            once: true,
          },
        },
      );
    });

  root.classList.add('a-ready');

  return () => {
    root.classList.remove('a-ready');
  };
});

document.fonts.ready.then(() => ScrollTrigger.refresh());
