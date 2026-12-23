/** Great-circle distance on the mean earth radius (haversine). Pure, used at build time, in the browser and in tests. */
const RADIUS = 6371.0088;
const RAD = Math.PI / 180;

export interface Point {
  lat: number;
  lon: number;
}

/** Kilometres between two points, unrounded. */
export function greatCircleKm(a: Point, b: Point): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}
