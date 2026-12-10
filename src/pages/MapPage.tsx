import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre 6 looks for its worker next to its own module at run time, which the bundle does not keep: ship the file and point to it.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useStations, operatorOf } from '../lib/stations';
import type { Station } from '../lib/osm';
import { compatibility, CONNECTOR_LABEL, estimateCharge, findChargers, haversineKm, navLinks, rangeKm, roadDistances, ROAD_FACTOR, type Candidate, type FinderMode, type LatLon, type Prices } from '../lib/core';
import { CITIES, ISRAEL_BBOX } from '../data/places';
import { toggleFavorite, useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { CompatBadge, Note, VehicleSelect, setSoc, useVehicle, fmtMin } from '../components/ui';
import type { Vehicle } from '../data/vehicles';

maplibregl.setWorkerUrl(workerUrl);

const STYLE = 'https://tiles.openfreemap.org/styles/dark';
const COLORS: Record<string, string> = { compatible: '#39D98A', limited: '#3984FF', conditional: '#F5B14C', incompatible: '#FF5D5D', unknown: '#C3CBD4' };
const DEFAULT_HERE = { ...CITIES[1]!, label: 'Tel Aviv' };
const NO_STATIONS: Station[] = [];

export default function MapPage() {
  const { t } = useT();
  const [params] = useSearchParams();
  const [stations, retry] = useStations();
  const { vehicle, soc: savedSoc, carUid } = useVehicle();
  const prices = useStore((s) => s.prices);
  const favorites = useStore((s) => s.favorites);
  const [soc, setSocLocal] = useState(Number(params.get('soc')) || savedSoc);
  const [mode, setMode] = useState<FinderMode>('best');
  const [here, setHere] = useState<LatLon & { label: string }>(DEFAULT_HERE);
  const [query, setQuery] = useState('');
  const [geoMsg, setGeoMsg] = useState('');
  const [dcOnly, setDcOnly] = useState(false);
  const [minKw, setMinKw] = useState(0);
  const [operator, setOperator] = useState('');
  const [connector, setConnector] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [selected, setSelected] = useState<string | undefined>(params.get('station') ?? undefined);
  const [compare, setCompare] = useState<string[]>([]);
  const [view, setView] = useState<'list' | 'map'>('list');
  const searchField = useRef<HTMLInputElement>(null);
  const viewBar = useRef<HTMLDivElement>(null);
  // the menu's "Search" entry opens the map with the search field ready
  useEffect(() => {
    if (params.get('focus') === 'search') searchField.current?.focus();
  }, [params]);
  // phones: switching to the map brings it up under the header, so it fills the screen
  useEffect(() => {
    if (view === 'map' && matchMedia('(max-width: 1023.98px)').matches) viewBar.current?.scrollIntoView({ block: 'start' });
  }, [view, selected]);
  const [road, setRoad] = useState<Map<string, { km: number; minutes: number }>>();
  useEffect(() => setRoad(undefined), [here]);

  const all = useMemo(() => (stations.status === 'ready' ? stations.data.stations : NO_STATIONS), [stations]);
  const operators = useMemo(() => [...new Set(all.map(operatorOf))].sort(), [all]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((s) => {
      if (favOnly && !favorites.includes(s.id)) return false;
      if (operator && operatorOf(s) !== operator) return false;
      if (connector && !s.sockets.some((x) => x.type === connector || (connector === 'type2' && x.type === 'type2_cable'))) return false;
      const maxKw = Math.max(0, ...s.sockets.map((x) => x.kw ?? 0));
      if (minKw && maxKw < minKw) return false;
      if (dcOnly && !s.sockets.some((x) => x.type === 'ccs2' || x.type === 'chademo' || x.type === 'tesla')) return false;
      if (q && !CITIES.some((c) => c.en.toLowerCase() === q || c.he === q) && !`${s.name} ${s.operator ?? ''} ${s.network ?? ''} ${s.address ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, query, favOnly, favorites, operator, connector, minKw, dcOnly]);

  const results: Candidate[] = useMemo(() => {
    if (!vehicle) {
      return filtered
        .map((s) => ({ station: s, km: Math.round(haversineKm(here, s) * ROAD_FACTOR * 10) / 10 }))
        .sort((a, b) => a.km - b.km)
        .slice(0, 12)
        .map(({ station, km }) => ({ station, km, minutes: Math.round((km / 45) * 60), road: false, arrivalSoc: 0, reachable: true, score: 0, why: ['Select your car to rank by compatibility.'], compat: { level: 'unknown' as const, dc: false, reasons: [] } }));
    }
    return findChargers(vehicle, soc, here, filtered, mode, 12, prices, road);
  }, [vehicle, soc, here, filtered, mode, prices, road]);

  // road distance and time for the closest candidates (OSRM table), estimate until it answers
  const roadKey = useMemo(() => {
    if (!vehicle) return '';
    return findChargers(vehicle, 100, here, filtered, 'nearest', 24, prices).map((c) => c.station.id).join(',');
  }, [vehicle, here, filtered, prices]);
  useEffect(() => {
    if (!roadKey) return;
    const ids = new Set(roadKey.split(','));
    const ctrl = new AbortController();
    roadDistances(here, all.filter((s) => ids.has(s.id)), ctrl.signal).then((m) => setRoad((prev) => new Map([...(prev ?? []), ...m])), () => {});
    return () => ctrl.abort();
  }, [roadKey, here, all]);

  const pick = (s: string) => {
    setSelected(s);
    setView('map');
  };
  const selectedStation = all.find((s) => s.id === selected);

  const submitSearch = async () => {
    const q = query.trim().toLowerCase();
    const city = CITIES.find((c) => c.en.toLowerCase() === q || c.he === query.trim() || c.id === q);
    if (city) {
      setHere({ lat: city.lat, lon: city.lon, label: city.en });
      setQuery('');
      return;
    }
    if (filtered.length || !q) return;
    try {
      const [w, s, e, n] = ISRAEL_BBOX;
      const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=1&bbox=${w},${s},${e},${n}`);
      const j = await res.json();
      const f = j.features?.[0];
      if (f) {
        setHere({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], label: f.properties.name ?? query });
        setQuery('');
      } else setGeoMsg('Address not found.');
    } catch {
      setGeoMsg('Address search is unavailable right now. Choose a city instead.');
    }
  };

  const locate = () => {
    if (!navigator.geolocation) return setGeoMsg('Location is not available in this browser.');
    navigator.geolocation.getCurrentPosition(
      (p) => { setHere({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Your location' }); setGeoMsg(''); },
      () => setGeoMsg('Location permission denied. Choose a city instead.'),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 pb-6 pt-4 sm:px-6">
      <h1 className="sr-only">{t('map')}</h1>
      {/* phones: one column; tablets: search on its own row; wide screens: one row with bounded columns */}
      <div className="panel grid gap-3 p-3 sm:grid-cols-2 sm:items-end xl:grid-cols-[minmax(0,1fr)_minmax(0,18rem)_minmax(0,16rem)]">
        <form onSubmit={(e) => { e.preventDefault(); submitSearch(); }} className="flex gap-2 sm:col-span-2 xl:col-span-1" role="search">
          <input ref={searchField} className="field min-w-0" type="search" enterKeyHint="search" autoComplete="off" list="cities" value={query} onChange={(e) => { setQuery(e.target.value); setGeoMsg(''); }} placeholder={t('search')} aria-label={t('search')} data-testid="map-search" />
          <datalist id="cities">{CITIES.map((c) => <option key={c.id} value={c.en}>{c.he}</option>)}</datalist>
          <button className="btn btn-ghost shrink-0 max-sm:!px-3" type="button" onClick={locate} aria-label={t('locate')}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden className="sm:hidden"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3" /></svg>
            <span className="max-sm:sr-only">{t('locate')}</span>
          </button>
        </form>
        <div className="min-w-0"><VehicleSelect compact /></div>
        <label className="min-w-0">
          <span className="label">{t('battery_level')}: {soc}%{vehicle ? ` · ~${rangeKm(vehicle, soc)} km WLTP` : ''}</span>
          <input type="range" min={1} max={100} value={soc} onChange={(e) => { setSocLocal(Number(e.target.value)); setSoc(carUid, Number(e.target.value)); }} className="w-full accent-electric" aria-label={t('battery_level')} />
        </label>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-titanium">Reference: <strong className="text-ice">{here.label}</strong></span>
        {geoMsg && <span className="text-amber" role="status">{geoMsg}</span>}
        <div className="ms-auto flex flex-wrap gap-1" role="tablist" aria-label="Recommendation mode">
          {(['best', 'nearest', 'fastest', 'cheapest'] as FinderMode[]).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1.5 tap:min-h-11 ${mode === m ? 'bg-electric-strong text-white' : 'bg-carbon text-titanium'}`}>{t(m)}</button>
          ))}
        </div>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-titanium tap:py-3">{t('filters')}</summary>
        <div className="mt-2 flex flex-wrap gap-3">
          <label className="flex items-center gap-2 tap:min-h-11"><input type="checkbox" checked={dcOnly} onChange={(e) => setDcOnly(e.target.checked)} /> DC fast only</label>
          <label className="flex items-center gap-2">Min power
            <select className="field !min-h-9 !w-auto tap:!min-h-11" value={minKw} onChange={(e) => setMinKw(Number(e.target.value))}>{[0, 22, 50, 100, 150].map((k) => <option key={k} value={k}>{k ? `${k} kW` : 'Any'}</option>)}</select>
          </label>
          <label className="flex items-center gap-2">Connector
            <select className="field !min-h-9 !w-auto tap:!min-h-11" value={connector} onChange={(e) => setConnector(e.target.value)} data-testid="connector-filter"><option value="">Any</option><option value="ccs2">CCS2</option><option value="type2">Type 2</option><option value="chademo">CHAdeMO</option><option value="tesla">Tesla</option></select>
          </label>
          <label className="flex items-center gap-2">Operator
            <select className="field !min-h-9 !w-auto max-w-56 tap:!min-h-11" value={operator} onChange={(e) => setOperator(e.target.value)}><option value="">All</option>{operators.map((o) => <option key={o}>{o}</option>)}</select>
          </label>
          <label className="flex items-center gap-2 tap:min-h-11"><input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} /> Favorites only</label>
        </div>
      </details>

      <div ref={viewBar} className="mt-3 flex gap-2 lg:hidden" data-testid="map-view-toggle">
        <button className={`btn flex-1 ${view === 'list' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setView('list')}>{t('list')}</button>
        <button className={`btn flex-1 ${view === 'map' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setView('map')}>{t('map')}</button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[420px_minmax(0,1fr)]">
        <section aria-label="Recommended stations" className={`${view === 'map' ? 'hidden lg:block' : ''} space-y-2 lg:max-h-[72vh] lg:overflow-y-auto lg:pe-1`}>
          {stations.status === 'loading' && <p className="panel p-4 text-titanium">{t('loading')}</p>}
          {stations.status === 'error' && (
            <div className="panel p-4" role="alert"><p>{stations.message}</p><button className="btn btn-primary mt-3" onClick={retry}>{t('retry')}</button></div>
          )}
          {stations.status === 'ready' && (
            <>
              <p className="text-[11px] text-titanium">* estimated road distance (straight line × 1.3) until the router answers.</p>
              <Note>{stations.data.count.toLocaleString('en')} stations from {stations.data.source}, {stations.live ? 'loaded live' : `snapshot of ${stations.data.fetchedAt.slice(0, 10)}`}. {stations.data.licence}. Coverage depends on the map: not every station in Israel is listed, and live availability is never known.</Note>
              {!results.length && <p className="panel p-4 text-amber" role="status" data-testid="no-results">{mode === 'cheapest' ? 'No station in reach has a mapped price.' : vehicle && soc < 30 ? t('noReach') : 'No station matches. Change the filters, the reference point or the battery level.'}</p>}
              {results.map((c) => (
                <button key={c.station.id} onClick={() => pick(c.station.id)} className={`panel block w-full p-3 text-start transition ${selected === c.station.id ? 'border-electric' : 'hover:border-titanium/30'}`} data-testid="station-row">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.station.name}</p>
                      <p className="truncate text-xs text-titanium">{operatorOf(c.station)}{c.station.city ? ` · ${c.station.city}` : ''}</p>
                    </div>
                    {vehicle && <CompatBadge level={c.compat.level} />}
                  </div>
                  {vehicle ? (
                    <dl className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1 text-[11px] text-titanium">
                      <div><dt className="sr-only">{t('kDistance')}</dt><dd>{c.km} km{c.road ? '' : '*'} · {fmtMin(c.minutes)}</dd></div>
                      <div><dt className="sr-only">{t('arrival')}</dt><dd>{t('arrival')} {c.arrivalSoc}%</dd></div>
                      <div><dt className="sr-only">{t('usablePower')}</dt><dd>{c.compat.kw ? `${c.compat.kw} kW` : 'kW ?'} {c.compat.connector ?? ''}</dd></div>
                      <div className="col-span-2"><dt className="sr-only">{t('chargeTime')}</dt><dd>{c.chargeMinutes !== undefined ? `${t('chargeTime')}: ~${fmtMin(c.chargeMinutes)} · ~₪${c.chargeCost}` : `${t('chargeTime')}: ?`}</dd></div>
                      <div><dd>{c.station.pricePerKwh ? `₪${c.station.pricePerKwh}/kWh` : 'Price ?'}</dd></div>
                    </dl>
                  ) : <p className="mt-2 text-xs text-titanium">{c.km} km* · {maxPower(c.station)}</p>}
                  <p className="mt-1 text-xs text-ice/80">{c.why[0]}</p>
                </button>
              ))}
            </>
          )}
        </section>
        <div className={`${view === 'list' ? 'hidden lg:block' : ''} space-y-3`}>
          <StationMap
            stations={filtered}
            vehicle={vehicle}
            here={here}
            selected={selected}
            onSelect={setSelected}
            sheet={selectedStation && (
              // phones: the picked station in a sheet over the map; the full card follows below
              <div className="film-panel flex items-center gap-2 p-2 ps-3" data-testid="map-sheet">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{selectedStation.name}</p>
                  <p className="truncate text-xs text-titanium">~{Math.round(haversineKm(here, selectedStation) * ROAD_FACTOR * 10) / 10} km · {maxPower(selectedStation)}</p>
                </div>
                <button type="button" className="btn btn-primary !min-h-11 !px-4 text-xs" onClick={() => document.querySelector('[data-testid="station-card"]')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{t('details')}</button>
                <button type="button" aria-label={t('close')} className="grid min-h-11 min-w-11 place-items-center text-titanium hover:text-ice" onClick={() => setSelected(undefined)}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </div>
            )}
          />
          {selectedStation && <StationCard s={selectedStation} vehicle={vehicle} soc={soc} here={here} prices={prices} favorite={favorites.includes(selectedStation.id)} onCompare={() => setCompare((c) => (c.includes(selectedStation.id) ? c : [...c, selectedStation.id].slice(-3)))} />}
          {compare.length > 1 && <CompareTable ids={compare} all={all} vehicle={vehicle} onClear={() => setCompare([])} />}
        </div>
      </div>
    </div>
  );
}

const maxPower = (s: Station) => {
  const kw = Math.max(0, ...s.sockets.map((x) => x.kw ?? 0));
  return kw ? `up to ${kw} kW` : 'power not mapped';
};

function StationMap({ stations, vehicle, here, selected, onSelect, sheet }: { stations: Station[]; vehicle?: Vehicle; here: LatLon; selected?: string; onSelect: (id: string) => void; sheet?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [failed, setFailed] = useState('');
  const [ready, setReady] = useState(false);
  const [tilt, setTilt] = useState(true);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!box.current) return;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({ container: box.current, style: STYLE, bounds: [[ISRAEL_BBOX[0], ISRAEL_BBOX[1]], [ISRAEL_BBOX[2], ISRAEL_BBOX[3]]], pitch: 52, bearing: -14, maxPitch: 70, attributionControl: { compact: true } });
    } catch {
      setFailed('The interactive map needs WebGL, which is not available here. The list still works.');
      return;
    }
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');
    m.on('error', (e: maplibregl.ErrorEvent) => {
      if (!m.isStyleLoaded() && /style|fetch|tile/i.test(String(e.error?.message ?? ''))) setFailed('Map tiles could not be loaded. The station list still works.');
    });
    m.on('load', () => {
      // Buildings in relief (OpenMapTiles heights), under the labels and the stations.
      const label = m.getStyle().layers.find((l) => l.type === 'symbol')?.id;
      if (m.getSource('openmaptiles'))
        m.addLayer(
          {
            id: 'buildings-3d',
            type: 'fill-extrusion',
            source: 'openmaptiles',
            'source-layer': 'building',
            minzoom: 12,
            paint: {
              'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, '#1b2129', 60, '#26313d', 150, '#31486a'],
              'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 12, 0, 14, ['coalesce', ['get', 'render_height'], 6]],
              'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 12, 0, 14, ['coalesce', ['get', 'render_min_height'], 0]],
              'fill-extrusion-opacity': 0.88,
            },
          },
          label,
        );
      m.addSource('stations', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 44, clusterMaxZoom: 13 });
      m.addLayer({ id: 'clusters', type: 'circle', source: 'stations', filter: ['has', 'point_count'], paint: { 'circle-color': '#3984FF', 'circle-opacity': 0.85, 'circle-radius': ['step', ['get', 'point_count'], 14, 20, 18, 100, 24] } });
      m.addLayer({ id: 'count', type: 'symbol', source: 'stations', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 }, paint: { 'text-color': '#ffffff' } });
      m.addLayer({ id: 'points', type: 'circle', source: 'stations', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['case', ['get', 'dc'], 7, 5], 'circle-stroke-color': '#080A0C', 'circle-stroke-width': 1.5 } });
      m.on('click', 'points', (e: maplibregl.MapLayerMouseEvent) => { const id = e.features?.[0]?.properties?.id; if (id) select.current(String(id)); });
      m.on('click', 'clusters', (e: maplibregl.MapLayerMouseEvent) => { const f = e.features?.[0]; if (f) m.easeTo({ center: (f.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom: m.getZoom() + 2 }); });
      for (const l of ['points', 'clusters']) {
        m.on('mouseenter', l, () => (m.getCanvas().style.cursor = 'pointer'));
        m.on('mouseleave', l, () => (m.getCanvas().style.cursor = ''));
      }
      setReady(true);
    });
    return () => m.remove();
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const src = m.getSource('stations') as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: 'FeatureCollection',
      features: stations.map((s) => {
        const c = vehicle ? compatibility(vehicle, s) : undefined;
        return { type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { id: s.id, color: COLORS[c?.level ?? 'unknown'], dc: s.sockets.some((x) => x.type === 'ccs2' || x.type === 'chademo') } };
      }),
    });
  }, [stations, vehicle, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const s = stations.find((x) => x.id === selected);
    if (s) m.flyTo({ center: [s.lon, s.lat], zoom: Math.max(m.getZoom(), 13) });
    else m.flyTo({ center: [here.lon, here.lat], zoom: 11 });
  }, [selected, here, ready, stations]);

  const toggleTilt = () => {
    const m = map.current;
    const next = !tilt;
    setTilt(next);
    m?.easeTo({ pitch: next ? 52 : 0, bearing: next ? -14 : 0, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 });
  };

  return (
    // phones: tall enough to use with a thumb, short enough to leave room to scroll the page past it
    <div className="panel relative h-[max(20rem,calc(100svh-14rem))] max-h-[44rem] overflow-hidden lg:h-[52vh] lg:max-h-none">
      <div ref={box} className="h-full w-full" data-testid="map" />
      {failed && <p className="absolute inset-x-3 top-3 rounded-xl bg-obsidian/90 p-3 text-sm text-amber" role="status">{failed}</p>}
      {!failed && (
        <button type="button" onClick={toggleTilt} aria-pressed={tilt} data-testid="map-3d" className="absolute start-3 top-3 lg:bottom-3 lg:top-auto rounded-full border border-titanium/20 bg-obsidian/85 px-3 py-1.5 text-xs font-medium tap:min-h-11 backdrop-blur hover:border-electric">
          {tilt ? '3D · switch to 2D' : '2D · switch to 3D'}
        </button>
      )}
      {/* above the map credit (bottom right), which stays visible */}
      {sheet && <div className="absolute inset-x-2 bottom-10 lg:hidden">{sheet}</div>}
    </div>
  );
}

function StationCard({ s, vehicle, soc, here, prices, favorite, onCompare }: { s: Station; vehicle?: Vehicle; soc: number; here: LatLon; prices: Prices; favorite: boolean; onCompare: () => void }) {
  const { t } = useT();
  const c = vehicle ? compatibility(vehicle, s) : undefined;
  const est = vehicle && c && c.level !== 'incompatible' && c.kw ? estimateCharge(vehicle, c.kw, c.dc, soc, 80, prices, s.pricePerKwh) : undefined;
  const nav = navLinks(s);
  const km = Math.round(haversineKm(here, s) * ROAD_FACTOR * 10) / 10;
  return (
    <article className="panel p-4" data-testid="station-card" aria-label={s.name}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">{s.name}</h2>
          <p className="text-sm text-titanium">{operatorOf(s)}{s.network && s.network !== s.operator ? ` · ${s.network}` : ''}</p>
        </div>
        {c && <CompatBadge level={c.level} />}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        <div><dt className="label">Address</dt><dd>{s.address ?? 'Not mapped'}</dd></div>
        <div><dt className="label">GPS</dt><dd>{s.lat.toFixed(5)}, {s.lon.toFixed(5)}</dd></div>
        <div><dt className="label">{t('kDistance')}</dt><dd>~{km} km (estimate)</dd></div>
        <div className="col-span-2 sm:col-span-3"><dt className="label">Connectors</dt><dd>{s.sockets.length ? s.sockets.map((x) => `${x.count}× ${label(x.type)}${x.kw ? ` ${x.kw} kW` : ''} (${['ccs2', 'chademo', 'tesla', 'gbt'].includes(x.type) ? 'DC' : 'AC'})`).join(' · ') : 'Not mapped'}</dd></div>
        <div><dt className="label">Charging points</dt><dd>{s.capacity ?? 'Not mapped'}</dd></div>
        <div><dt className="label">Hours</dt><dd>{s.hours ?? 'Not mapped'}</dd></div>
        <div><dt className="label">Price</dt><dd>{s.priceText ?? (s.fee === 'no' ? 'Free (mapped)' : 'Unknown — check the operator app')}</dd></div>
        <div><dt className="label">Availability</dt><dd>{t('availabilityUnknown')}</dd></div>
        <div><dt className="label">Access / parking</dt><dd>{[s.access, s.parkingFee ? `parking fee: ${s.parkingFee}` : ''].filter(Boolean).join(' · ') || 'Not mapped'}</dd></div>
        <div><dt className="label">Last update</dt><dd>{s.updated ?? '—'}</dd></div>
      </dl>
      {c && <ul className="mt-3 list-disc space-y-1 ps-5 text-sm text-titanium">{c.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      {est && (
        <div className="mt-3 rounded-xl bg-obsidian/70 p-3 text-sm">
          <p><strong>{t('estimate')}:</strong> {soc}% → 80% in about {fmtMin(est.minutes)}, {est.kwh} kWh, ~₪{est.cost}.</p>
          <ul className="mt-1 list-disc ps-5 text-xs text-titanium">{est.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      )}
      <p className="mt-3 text-xs text-titanium">No licensed photo of this station. Nearby services are not mapped. Source: {s.id.startsWith('n') || s.id.startsWith('w') || s.id.startsWith('r') ? <a className="text-electric" href={`https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[s.id[0] as 'n' | 'w' | 'r']}/${s.id.slice(1)}`} target="_blank" rel="noreferrer">OpenStreetMap</a> : 'OpenStreetMap'}{s.updated ? `, updated ${s.updated}` : ''}.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a className="btn btn-primary" href={nav.waze} target="_blank" rel="noreferrer">{t('navigate')} · Waze</a>
        <a className="btn btn-ghost" href={nav.google} target="_blank" rel="noreferrer">Google Maps</a>
        <a className="btn btn-ghost" href={nav.apple} target="_blank" rel="noreferrer">Apple Maps</a>
        <button className="btn btn-ghost" onClick={onCompare}>{t('compare')}</button>
        <button className="btn btn-ghost" aria-pressed={favorite} onClick={() => toggleFavorite(s.id)}>{favorite ? '★' : '☆'} {t('favorite')}</button>
      </div>
      <p className="mt-3 text-xs text-titanium">Do not use the phone while driving: set the destination before you leave.</p>
    </article>
  );
}

const label = (t: string) => (t === 'type2' ? 'Type 2 socket' : CONNECTOR_LABEL[t] ?? t);

function CompareTable({ ids, all, vehicle, onClear }: { ids: string[]; all: Station[]; vehicle?: Vehicle; onClear: () => void }) {
  const rows = ids.map((id) => all.find((s) => s.id === id)).filter(Boolean) as Station[];
  return (
    <section className="panel overflow-x-auto p-4" aria-label="Station comparison">
      <div className="flex items-center justify-between"><h2 className="font-semibold">Comparison</h2><button className="text-xs text-electric" onClick={onClear}>Clear</button></div>
      <table className="mt-2 w-full min-w-[520px] text-sm">
        <thead className="text-start text-titanium"><tr><th className="py-1 text-start font-normal">Station</th><th className="text-start font-normal">Max power</th><th className="text-start font-normal">Connectors</th><th className="text-start font-normal">Price</th>{vehicle && <th className="text-start font-normal">For your car</th>}</tr></thead>
        <tbody>
          {rows.map((s) => {
            const c = vehicle ? compatibility(vehicle, s) : undefined;
            return (
              <tr key={s.id} className="border-t border-titanium/10">
                <td className="py-2">{s.name}</td><td>{maxPower(s)}</td><td>{s.sockets.map((x) => label(x.type)).join(', ') || '—'}</td><td>{s.pricePerKwh ? `₪${s.pricePerKwh}/kWh` : 'Unknown'}</td>
                {c && <td><CompatBadge level={c.level} /> {c.kw ? `${c.kw} kW` : ''}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
