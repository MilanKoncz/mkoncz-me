import type { ProjectId } from '../../data/profile';

/**
 * How each project stone splits into picture and text, in whole cells per breakpoint.
 * Tablet and desktop: picture beside the text. Phone: picture on top.
 */
interface Frame {
  side: 'left' | 'right';
  style: string;
}

function frame(
  side: Frame['side'],
  m: [number, number],
  t: [number, number],
  d: [number, number],
): Frame {
  return {
    side,
    style: [
      `--img-cols-m:${m[0]}`,
      `--img-rows-m:${m[1]}`,
      `--img-cols-t:${t[0]}`,
      `--img-rows-t:${t[1]}`,
      `--img-cols-d:${d[0]}`,
      `--img-rows-d:${d[1]}`,
    ].join(';'),
  };
}

export const projectFrames: Record<ProjectId, Frame> = {
  apex: frame('left', [8, 5], [9, 7], [11, 7]),
  enactus: frame('right', [8, 5], [9, 8], [11, 8]),
  blokus: frame('left', [8, 8], [8, 8], [7, 7]),
};
