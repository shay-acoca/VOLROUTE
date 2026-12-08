/**
 * OpenStreetMap charging stations → VoltRoute stations.
 * Self-contained (no imports) so the Node data script can import it too.
 * OSM data © OpenStreetMap contributors, ODbL 1.0.
 */

export type Connector = 'type2' | 'type2_cable' | 'ccs2' | 'chademo' | 'type1' | 'schuko' | 'tesla' | 'gbt' | 'other';

export interface Socket {
  type: Connector;
  count: number;
  /** maximum output in kW when the map gives it */
  kw?: number;
}

export interface Station {
  id: string;
  name: string;
  lat: number;
  lon: number;
  operator?: string;
  network?: string;
  address?: string;
  city?: string;
  sockets: Socket[];
  /** number of vehicles that can charge at once (OSM capacity) */
  capacity?: number;
  hours?: string;
  fee?: 'yes' | 'no';
  /** price text as mapped (e.g. "1.5 ILS/kWh"); only shown, parsed when unambiguous */
  priceText?: string;
  pricePerKwh?: number;
  access?: string;
  parkingFee?: string;
  /** last edit of the map object (ISO date) */
  updated?: string;
}

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  timestamp?: string;
  tags?: Record<string, string>;
}

const SOCKET_KEYS: Record<string, Connector> = {
  type2: 'type2',
  type2_cable: 'type2_cable',
  type2_combo: 'ccs2',
  chademo: 'chademo',
  type1: 'type1',
  type1_combo: 'other',
  schuko: 'schuko',
  tesla_supercharger: 'tesla',
  tesla_supercharger_ccs: 'ccs2',
  tesla_destination: 'type2',
  gb_dc: 'gbt',
  gb_ac: 'other',
};

/** "150 kW", "22kW", "7400 W", "11 kW;22 kW" → kW (largest value) */
export function parseKw(v?: string): number | undefined {
  if (!v) return undefined;
  let best: number | undefined;
  for (const part of v.split(/[;,]/)) {
    const m = part.trim().match(/^(\d+(?:\.\d+)?)\s*(kw|w|kva)?$/i);
    if (!m) continue;
    let n = Number(m[1]);
    const unit = (m[2] || 'kw').toLowerCase();
    if (unit === 'w') n /= 1000;
    if (n > 0 && n <= 1000 && (best === undefined || n > best)) best = n;
  }
  return best;
}

/** Price per kWh in ILS, only when the mapped text is unambiguous ("1.5 ILS/kWh", "₪1.2/kWh"). */
export function parsePrice(v?: string): number | undefined {
  if (!v) return undefined;
  const m = v.replace(',', '.').match(/(?:₪\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:ILS|NIS|₪|ש"ח|שח))\s*\/\s*kwh/i);
  const n = m ? Number(m[1] ?? m[2]) : NaN;
  return n > 0 && n < 10 ? n : undefined;
}

export function normalizeOsm(elements: OsmElement[]): Station[] {
  const out: Station[] = [];
  for (const e of elements) {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (lat === undefined || lon === undefined) continue;
    if (t.access === 'private' || t.access === 'no') continue;
    const sockets: Socket[] = [];
    for (const [key, type] of Object.entries(SOCKET_KEYS)) {
      const raw = t[`socket:${key}`];
      if (!raw || raw === 'no') continue;
      const count = raw === 'yes' ? 1 : Number.parseInt(raw, 10);
      if (!(count > 0)) continue;
      const kw = parseKw(t[`socket:${key}:output`]);
      const prev = sockets.find((s) => s.type === type);
      if (prev) {
        prev.count += count;
        if (kw && (!prev.kw || kw > prev.kw)) prev.kw = kw;
      } else sockets.push({ type, count, ...(kw ? { kw } : {}) });
    }
    const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
    const city = t['addr:city'];
    const operator = t.operator || t.brand || undefined;
    const network = t.network || undefined;
    const name = t.name || t['name:en'] || operator || network || 'Charging station';
    const capacity = Number.parseInt(t.capacity ?? '', 10);
    const priceText = t.charge || undefined;
    const pricePerKwh = parsePrice(priceText);
    out.push({
      id: `${e.type[0]}${e.id}`,
      name,
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
      ...(operator ? { operator } : {}),
      ...(network ? { network } : {}),
      ...(street || city ? { address: [street, city].filter(Boolean).join(', ') } : {}),
      ...(city ? { city } : {}),
      sockets,
      ...(capacity > 0 ? { capacity } : {}),
      ...(t.opening_hours ? { hours: t.opening_hours } : {}),
      ...(t.fee === 'yes' || t.fee === 'no' ? { fee: t.fee } : {}),
      ...(priceText ? { priceText } : {}),
      ...(pricePerKwh ? { pricePerKwh } : {}),
      ...(t.access ? { access: t.access } : {}),
      ...(t['parking:fee'] ? { parkingFee: t['parking:fee'] } : {}),
      ...(e.timestamp ? { updated: e.timestamp.slice(0, 10) } : {}),
    });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

export const OVERPASS_QUERY =
  '[out:json][timeout:120];area["ISO3166-1"="IL"][admin_level=2]->.il;nwr["amenity"="charging_station"](area.il);out center tags meta;';

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

export interface StationDataset {
  source: string;
  licence: string;
  fetchedAt: string;
  count: number;
  stations: Station[];
}
