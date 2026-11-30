/**
 * Vector drawing for the games: thin lines in two inks on the night blue.
 * Every shape of a frame goes into one path per ink; on flush each path is stroked three times,
 * wide and faint, middle, and the bright core. That gives the glow of an old vector screen
 * without a shadow blur per object.
 */
export type Ink = 'fg' | 'accent' | 'dim';

export interface Point {
  x: number;
  y: number;
}

const INKS: Record<Ink, string> = {
  fg: '#e7eaf0',
  accent: '#4c8dff',
  dim: '#8c95a6',
};

/** Width in logical pixels and alpha of each pass, from the outer glow to the core. */
const PASSES: readonly { width: number; alpha: number }[] = [
  { width: 10, alpha: 0.08 },
  { width: 4.5, alpha: 0.24 },
  { width: 1.75, alpha: 1 },
];

export const BACKGROUND = '#0b0f17';

export class Pen {
  private readonly ctx: CanvasRenderingContext2D;
  private paths: Record<Ink, Path2D>;
  private faint: Path2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
    this.paths = { fg: new Path2D(), accent: new Path2D(), dim: new Path2D() };
    this.faint = new Path2D();
  }

  /** Starts a frame: clears to the background. */
  begin(width: number, height: number): void {
    this.paths = { fg: new Path2D(), accent: new Path2D(), dim: new Path2D() };
    this.faint = new Path2D();
    this.ctx.fillStyle = BACKGROUND;
    this.ctx.fillRect(0, 0, width, height);
  }

  line(x1: number, y1: number, x2: number, y2: number, ink: Ink = 'fg'): void {
    const p = this.paths[ink];
    p.moveTo(x1, y1);
    p.lineTo(x2, y2);
  }

  /** An open or closed polyline. */
  poly(points: readonly Point[], closed = true, ink: Ink = 'fg'): void {
    const first = points[0];
    if (!first) return;
    const p = this.paths[ink];
    p.moveTo(first.x, first.y);
    for (let i = 1; i < points.length; i += 1) {
      const point = points[i];
      if (point) p.lineTo(point.x, point.y);
    }
    if (closed) p.closePath();
  }

  rect(x: number, y: number, w: number, h: number, ink: Ink = 'fg'): void {
    this.paths[ink].rect(x, y, w, h);
  }

  circle(x: number, y: number, r: number, ink: Ink = 'fg'): void {
    const p = this.paths[ink];
    p.moveTo(x + r, y);
    p.arc(x, y, r, 0, Math.PI * 2);
  }

  /** A regular polygon around a centre, rotated by angle. */
  ngon(
    x: number,
    y: number,
    r: number,
    sides: number,
    angle = 0,
    ink: Ink = 'fg',
  ): void {
    const points: Point[] = [];
    for (let i = 0; i < sides; i += 1) {
      const a = angle + (i / sides) * Math.PI * 2;
      points.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
    }
    this.poly(points, true, ink);
  }

  /** Hairlines without glow, for grids and frames in the background. */
  hair(x1: number, y1: number, x2: number, y2: number): void {
    this.faint.moveTo(x1, y1);
    this.faint.lineTo(x2, y2);
  }

  hairRect(x: number, y: number, w: number, h: number): void {
    this.faint.rect(x, y, w, h);
  }

  /** Strokes everything drawn since begin(). scale: logical pixels per world unit, for even line widths. */
  flush(lineScale = 1): void {
    const { ctx } = this;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#262e3d';
    ctx.lineWidth = 1 * lineScale;
    ctx.stroke(this.faint);
    for (const ink of ['dim', 'fg', 'accent'] as const) {
      ctx.strokeStyle = INKS[ink];
      for (const pass of PASSES) {
        ctx.globalAlpha = pass.alpha * (ink === 'dim' ? 0.8 : 1);
        ctx.lineWidth = pass.width * lineScale;
        ctx.stroke(this.paths[ink]);
      }
    }
    ctx.restore();
  }
}
