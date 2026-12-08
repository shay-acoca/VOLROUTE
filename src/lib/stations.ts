import { useEffect, useState } from 'react';
import { normalizeOsm, OVERPASS_ENDPOINTS, OVERPASS_QUERY, type Station, type StationDataset } from './osm';

export type StationsState =
  | { status: 'loading' }
  | { status: 'ready'; data: StationDataset; live: boolean }
  | { status: 'error'; message: string };

let cache: Promise<{ data: StationDataset; live: boolean }> | undefined;

async function load(): Promise<{ data: StationDataset; live: boolean }> {
  try {
    const res = await fetch('/data/stations.json');
    if (res.ok && (res.headers.get('content-type') ?? '').includes('json')) {
      const data = (await res.json()) as StationDataset;
      if (data.stations?.length) return { data, live: false };
    }
  } catch {
    /* no snapshot: go live */
  }
  for (const url of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(OVERPASS_QUERY), signal: AbortSignal.timeout(60000) });
      if (!res.ok) continue;
      const json = await res.json();
      const stations = normalizeOsm(json.elements ?? []);
      if (stations.length) return { data: { source: 'OpenStreetMap (Overpass API, loaded live)', licence: 'ODbL 1.0 — © OpenStreetMap contributors', fetchedAt: new Date().toISOString(), count: stations.length, stations }, live: true };
    } catch {
      /* try the next mirror */
    }
  }
  throw new Error('Charging stations could not be loaded (no snapshot and the map service is unreachable).');
}

export function useStations(): [StationsState, () => void] {
  const [state, setState] = useState<StationsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    if (!cache) cache = load();
    cache.then(
      (r) => alive && setState({ status: 'ready', ...r }),
      (e: Error) => {
        cache = undefined;
        if (alive) setState({ status: 'error', message: e.message });
      },
    );
    return () => {
      alive = false;
    };
  }, [attempt]);
  return [state, () => { setState({ status: 'loading' }); setAttempt((n) => n + 1); }];
}

export const stationById = (list: Station[], id?: string | null) => list.find((s) => s.id === id);

export const operatorOf = (s: Station) => s.operator ?? s.network ?? 'Unknown operator';
