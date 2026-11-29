/**
 * Live clocks and the time difference between Seoul and Germany.
 * Updates on the minute boundary and when the tab becomes visible again.
 * No aria-live: the time is there to read, not to announce.
 */
import {
  DAYPART_WORD,
  GERMANY,
  SEOUL,
  clockText,
  daypart,
  minutesIn,
  seoulAhead,
  utcLabel,
} from './zones';

const capital = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

function each<T extends HTMLElement>(
  selector: string,
  fn: (el: T) => void,
): void {
  document.querySelectorAll<T>(selector).forEach(fn);
}

function tick(): void {
  const now = new Date();
  const seoulMinutes = minutesIn(SEOUL, now);
  const germanyMinutes = minutesIn(GERMANY, now);
  const ahead = seoulAhead(now);

  each<HTMLTimeElement>('time[data-clock]', (el) => {
    const text = clockText(el.dataset.clock ?? SEOUL, now);
    const [h, m] = text.split(':');
    el.innerHTML = `${h}<span class="sep">:</span>${m}`;
    el.dateTime = text;
  });

  const seoulPart = daypart(Math.floor(seoulMinutes / 60));
  const germanyPart = daypart(Math.floor(germanyMinutes / 60));
  each('[data-daypart-label]', (el) => {
    el.textContent = `${capital(DAYPART_WORD[seoulPart])} in Seoul, ${DAYPART_WORD[germanyPart]} in Germany`;
  });

  each('[data-now-marker]', (el) => {
    el.style.setProperty('--at', String(seoulMinutes / 1440));
    el.hidden = false;
  });

  each('[data-band-germany]', (row) => {
    row.querySelectorAll<HTMLElement>('[data-hour]').forEach((cell) => {
      const h = Number(cell.dataset.hour);
      cell.dataset.part = daypart((((h - ahead) % 24) + 24) % 24);
    });
  });

  each('[data-ahead]', (el) => {
    el.textContent = String(ahead);
  });

  each('[data-ahead-sentence]', (el) => {
    el.textContent = `Seoul hours. Germany is ${ahead} hours behind right now.`;
  });

  each('[data-utc]', (el) => {
    el.textContent = utcLabel(el.dataset.utc ?? SEOUL, now);
  });
}

function schedule(): void {
  const wait = 60_000 - (Date.now() % 60_000) + 50;
  window.setTimeout(() => {
    tick();
    schedule();
  }, wait);
}

tick();
schedule();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') tick();
});
