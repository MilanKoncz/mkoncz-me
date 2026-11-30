/**
 * The one blink every game uses: on for half of each period, the same phase for every object.
 * Two blinks a second at most, below the limit of three flashes a second.
 */
export const BLINKS_PER_SECOND = 2;

let steady = false;

/** With reduced motion nothing blinks: whatever would blink simply stays on. */
export const holdSteady = (value: boolean): void => {
  steady = value;
};

export const blink = (tick: number): boolean =>
  steady || Math.floor((tick * BLINKS_PER_SECOND * 2) / 60) % 2 === 0;
