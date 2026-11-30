/**
 * The Konami code leaves the route: a line runs in from the left, bends off downwards
 * like a branch line, and the page follows it to the depot. Reduced motion goes straight there.
 */
const DEPOT = '/secret/';

export function leave(): void {
  if (window.location.pathname === DEPOT) return;
  const go = (): void => window.location.assign(DEPOT);
  if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    go();
    return;
  }

  const ns = 'http://www.w3.org/2000/svg';
  const w = window.innerWidth;
  const h = window.innerHeight;
  const y = Math.round(h * 0.42);
  const bend = Math.round(w * 0.58);
  const r = Math.min(w, h) * 0.22;

  const cover = document.createElement('div');
  cover.setAttribute('aria-hidden', 'true');
  Object.assign(cover.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '100',
    pointerEvents: 'none',
  });
  // The page fades under the line, so the line is the last thing left.
  const veil = document.createElement('div');
  Object.assign(veil.style, {
    position: 'absolute',
    inset: '0',
    background: '#0b0f17',
    opacity: '0',
  });

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  svg.style.position = 'absolute';
  svg.style.inset = '0';
  const path = document.createElementNS(ns, 'path');
  // Straight along the route, a curve, then down past the bottom edge.
  path.setAttribute(
    'd',
    `M -10 ${y} H ${bend} C ${bend + r} ${y} ${bend + r} ${y + r * 0.2} ${bend + r} ${y + r} V ${h + 20}`,
  );
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#4c8dff');
  path.setAttribute('stroke-width', '5');
  svg.append(path);
  cover.append(veil, svg);
  document.body.append(cover);

  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length}`;
  path.style.strokeDashoffset = `${length}`;

  const ease = 'cubic-bezier(0.65, 0, 0.35, 1)';
  path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], {
    duration: 700,
    easing: ease,
    fill: 'forwards',
  });
  const fade = veil.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 350,
    delay: 450,
    easing: 'ease-in',
    fill: 'forwards',
  });
  fade.finished.then(go, go);
  // Back from the depot, the page may come out of the back-forward cache with the cover still on it.
  addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) cover.remove();
    },
    { once: true },
  );
}
