/** Direction C, Coordinates: phases of the day, shared by the page (build time) and the clock (browser). */
export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

export const PHASES: readonly Phase[] = ['dawn', 'day', 'dusk', 'night'];

/** Fixed hour boundaries, local time: dawn 06 to 09, day 09 to 17, dusk 17 to 20, night 20 to 06. */
export function phaseAt(hour: number): Phase {
  if (hour >= 6 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

export const PHASE_LABEL: Record<Phase, string> = {
  dawn: 'Morning in Seoul',
  day: 'Daytime in Seoul',
  dusk: 'Evening in Seoul',
  night: 'Night in Seoul',
};
