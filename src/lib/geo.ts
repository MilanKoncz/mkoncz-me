import { profile, type Leg, type Place } from '../data/profile';

/** "50.80° N" style coordinate for display. */
export function latitude(place: Place): string {
  return `${Math.abs(place.lat).toFixed(2)}° ${place.lat >= 0 ? 'N' : 'S'}`;
}

export function longitude(place: Place): string {
  return `${Math.abs(place.lon).toFixed(2)}° ${place.lon >= 0 ? 'E' : 'W'}`;
}

/** 8610 becomes "8,610". */
export function km(value: number): string {
  return value.toLocaleString('en-GB');
}

/** The same as km(), as HTML: the comma takes half a mono cell, so "8,610" does not read "8 , 610". */
export function kmMono(value: number | string): string {
  const text = typeof value === 'number' ? km(value) : value;
  return text.replace(/,/g, '<span class="sep">,</span>');
}

export interface Stop {
  place: Place;
  /** The leg that arrives at this place, if any. */
  arrival?: Leg;
  /** The leg that leaves this place, if any. */
  departure?: Leg;
  /** Distance along the route from the first place, like a kilometre post. */
  post: number;
}

export const stops: Stop[] = profile.places.map((place, index) => {
  const arrival = profile.legs.find((leg) => leg.to === place.id);
  const departure = profile.legs.find((leg) => leg.from === place.id);
  const post = profile.legs
    .slice(0, index)
    .reduce((sum, leg) => sum + leg.km, 0);
  return {
    place,
    post,
    ...(arrival ? { arrival } : {}),
    ...(departure ? { departure } : {}),
  };
});

const [first, second] = profile.legs;

/** How many times longer the second leg is than the first, rounded. */
export const legRatio = first && second ? Math.round(second.km / first.km) : 0;

export const totalKm = profile.legs.reduce((sum, leg) => sum + leg.km, 0);
