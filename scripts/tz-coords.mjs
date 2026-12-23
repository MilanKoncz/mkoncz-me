/**
 * Builds src/data/tz-coords.json from the IANA time zone database (public domain), run once by hand:
 *
 *   node scripts/tz-coords.mjs <folder with zone1970.tab, zone.tab, backward and version>
 *
 * Pinned release: tzdata 2026f (https://data.iana.org/time-zones/releases/tzdata2026f.tar.gz).
 * Coordinates come from zone1970.tab, completed by zone.tab, so a zone such as Europe/Amsterdam,
 * which zone1970.tab folds into Europe/Brussels, keeps its own city. Old names from `backward`
 * point to the zone they stand for. Output: { v: version, z: { zone: [lat, lon] }, a: { alias: zone } }.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PINNED = '2026f';
const dir = process.argv[2];
if (!dir) throw new Error('Usage: node scripts/tz-coords.mjs <tzdata folder>');

const version = readFileSync(join(dir, 'version'), 'utf8').trim();
if (version !== PINNED)
  throw new Error(`Expected tzdata ${PINNED}, found ${version}.`);

/** ISO 6709 "+3733+12658" or "+373500+1265800" to [lat, lon] in decimal degrees. */
function parse(text) {
  const match = text.match(
    /^([+-])(\d{2})(\d{2})(\d{2})?([+-])(\d{3})(\d{2})(\d{2})?$/,
  );
  if (!match) throw new Error(`Bad coordinates: ${text}`);
  const [, ls, ld, lm, lsec = '0', os, od, om, osec = '0'] = match;
  const deg = (sign, d, m, s) =>
    (sign === '-' ? -1 : 1) * (Number(d) + Number(m) / 60 + Number(s) / 3600);
  const round = (n) => Math.round(n * 10_000) / 10_000;
  return [round(deg(ls, ld, lm, lsec)), round(deg(os, od, om, osec))];
}

const zones = {};
for (const file of ['zone1970.tab', 'zone.tab']) {
  for (const line of readFileSync(join(dir, file), 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [, coords, zone] = line.split('\t');
    if (zone && coords && !zones[zone]) zones[zone] = parse(coords);
  }
}

const aliases = {};
for (const line of readFileSync(join(dir, 'backward'), 'utf8').split('\n')) {
  const match = line.match(/^Link\s+(\S+)\s+(\S+)/);
  if (!match) continue;
  const [, target, name] = match;
  if (zones[name]) continue;
  if (zones[target]) aliases[name] = target;
}

const sorted = (o) =>
  Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const out = { v: version, z: sorted(zones), a: sorted(aliases) };
writeFileSync(
  new URL('../src/data/tz-coords.json', import.meta.url),
  `${JSON.stringify(out)}\n`,
);
console.log(
  `tzdata ${version}: ${Object.keys(zones).length} zones, ${Object.keys(aliases).length} aliases.`,
);
