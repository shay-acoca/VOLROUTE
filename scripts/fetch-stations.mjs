// Fetches Israeli charging stations from OpenStreetMap into public/data/stations.json.
// Default: Overpass API. `--from-geojsonseq FILE`: read an `osmium export` of a Geofabrik
// extract instead (used by the weekly workflow when Overpass is busy).
// `--soft`: on failure keep the existing snapshot (or none) and exit 0, so a build never
// fails because Overpass is busy. Data © OpenStreetMap contributors, ODbL 1.0.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { normalizeOsm, OVERPASS_ENDPOINTS, OVERPASS_QUERY } from '../src/lib/osm.ts';

const soft = process.argv.includes('--soft');
const out = new URL('../public/data/stations.json', import.meta.url);

async function fetchFrom(url) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'VoltRouteAI/0.1 (portfolio project)' },
    body: 'data=' + encodeURIComponent(OVERPASS_QUERY),
    signal: AbortSignal.timeout(150_000),
  });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const json = await res.json();
  return json.elements;
}

/** osmium export (GeoJSON sequence, --attributes=type,id,timestamp) → Overpass-like elements. */
export function fromGeojsonseq(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    // oxlint-disable-next-line no-control-regex -- strips control characters from OSM text on purpose
    const line = raw.replace(/^\x1e/, '').trim();
    if (!line) continue;
    const f = JSON.parse(line);
    const p = f.properties ?? {};
    const pts = [];
    const walk = (c) => (typeof c[0] === 'number' ? pts.push(c) : c.forEach(walk));
    walk(f.geometry.coordinates);
    if (!pts.length) continue;
    const lon = pts.reduce((a, c) => a + c[0], 0) / pts.length;
    const lat = pts.reduce((a, c) => a + c[1], 0) / pts.length;
    const tags = Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('@')));
    const type = p['@type'] === 'node' ? 'node' : 'way';
    out.push(type === 'node' ? { type, id: Number(p['@id']), lat, lon, timestamp: p['@timestamp'], tags } : { type, id: Number(p['@id']), center: { lat, lon }, timestamp: p['@timestamp'], tags });
  }
  return out;
}

const geoArg = process.argv.indexOf('--from-geojsonseq');
let source = 'OpenStreetMap (Overpass API)';
let elements;
if (geoArg > 0) {
  elements = fromGeojsonseq(readFileSync(process.argv[geoArg + 1], 'utf8'));
  source = 'OpenStreetMap (Geofabrik extract, filtered to the Israel boundary)';
}
for (const url of geoArg > 0 ? [] : OVERPASS_ENDPOINTS) {
  for (let attempt = 0; attempt < 2 && !elements; attempt++) {
    try {
      elements = await fetchFrom(url);
    } catch (e) {
      console.warn(`stations: ${e.message}`);
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
    }
  }
  if (elements) break;
}

if (!elements) {
  const msg = existsSync(out) ? 'keeping the existing snapshot' : 'no snapshot: the app will load stations live';
  console.warn(`stations: Overpass unreachable, ${msg}`);
  process.exit(soft ? 0 : 1);
}

const stations = normalizeOsm(elements);
if (stations.length < 50) {
  console.warn(`stations: only ${stations.length} stations returned, snapshot not replaced`);
  process.exit(soft ? 0 : 1);
}
mkdirSync(new URL('../public/data/', import.meta.url), { recursive: true });
writeFileSync(
  out,
  JSON.stringify({
    source,
    licence: 'ODbL 1.0 — © OpenStreetMap contributors',
    fetchedAt: new Date().toISOString(),
    count: stations.length,
    stations,
  }),
);
console.log(`stations: ${stations.length} written`);
