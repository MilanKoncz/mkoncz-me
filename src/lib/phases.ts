/** Phases of the day, shared by the page (build time), the head script and the clock (browser). */
export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

export const PHASES: readonly Phase[] = ['dawn', 'day', 'dusk', 'night'];

/** Start hour of each phase, local time: dawn 06 to 09, day 09 to 17, dusk 17 to 20, night 20 to 06. */
export const PHASE_START: Readonly<Record<Phase, number>> = {
  dawn: 6,
  day: 9,
  dusk: 17,
  night: 20,
};

export function phaseAt(hour: number): Phase {
  if (hour >= PHASE_START.dawn && hour < PHASE_START.day) return 'dawn';
  if (hour >= PHASE_START.day && hour < PHASE_START.dusk) return 'day';
  if (hour >= PHASE_START.dusk && hour < PHASE_START.night) return 'dusk';
  return 'night';
}

/** What the phase is called in a sentence, e.g. "Night in Seoul, afternoon in Germany". */
export const PHASE_WORD: Record<Phase, string> = {
  dawn: 'morning',
  day: 'daytime',
  dusk: 'evening',
  night: 'night',
};
