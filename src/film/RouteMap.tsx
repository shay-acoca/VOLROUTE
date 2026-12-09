/**
 * Scene 08: the real route on a real map of Israel (MapLibre, OpenFreeMap tiles, OpenStreetMap
 * data). The scroll drives the camera; the station marker can be clicked. A drawing of the same
 * route geometry sits underneath, so the scene still reads if tiles or WebGL are unavailable.
 */
import { useEffect, useMemo, useRef } from 'react';
import { ROUTE, ALERT_AT } from './story';
import { cumulative, sliceTo, between, pointAt, bounds, type LonLat } from './routeGeo';
import { ramp, type FilmState } from './timeline';

const STYLE = 'https://tiles.openfreemap.org/styles/dark';

export type Subscribe = (cb: (p: number, s: FilmState) => void) => () => void;

const A = ROUTE.a.c as LonLat[];
const B = ROUTE.b.c as LonLat[];
const ALL = [...A, ...B.slice(1)];
const CUM_A = cumulative(A);
const ALERT = pointAt(A, CUM_A, ALERT_AT);
const STATION: LonLat = [ROUTE.station.lon, ROUTE.station.lat];

/** Map camera along the scene: whole trip from above, then tilt down on the stop. */
function cameraAt(p: number) {
  const k = ramp(p, ['routing', 0.58], ['routing', 0.96]);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  const center: LonLat = [lerp(35.17, (ALERT[0] + STATION[0]) / 2 + 0.03), lerp(32.52, (ALERT[1] + STATION[1]) / 2)];
  return { center, zoomDelta: k, pitch: lerp(0, 58), bearing: lerp(0, -28) };
}

export function RouteMap({ subscribe, active }: { subscribe: Subscribe; active: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const svgTravel = useRef<SVGPathElement>(null);
  const svgAhead = useRef<SVGPathElement>(null);

  // drawing of the route (fallback and loading state)
  const svg = useMemo(() => {
    const [[w, s], [e, n]] = bounds(ALL);
    const lat0 = (s + n) / 2;
    const kx = Math.cos((lat0 * Math.PI) / 180);
    const W = (e - w) * kx;
    const H = n - s;
    const pad = 0.12;
    const proj = ([x, y]: LonLat) => [((x - w) * kx + W * pad) / (W * (1 + 2 * pad)) * 1000, ((n - y) + H * pad) / (H * (1 + 2 * pad)) * 1000 * (H / W) * 1.0] as const;
    const d = (c: LonLat[]) => c.map((p, i) => `${i ? 'L' : 'M'}${proj(p)[0].toFixed(1)},${proj(p)[1].toFixed(1)}`).join('');
    return { proj, d, h: 1000 * (H / W) * 1.0 + 0 };
  }, []);

  useEffect(() => {
    if (!active || !box.current) return;
    let m: import('maplibre-gl').Map | undefined;
    let off = () => {};
    let live = true;
    (async () => {
      const ml = await import('maplibre-gl');
      await import('maplibre-gl/dist/maplibre-gl.css');
      const worker = (await import('maplibre-gl/dist/maplibre-gl-worker.mjs?url')).default;
      if (!live || !box.current) return;
      ml.setWorkerUrl(worker);
      try {
        m = new ml.Map({ container: box.current, style: STYLE, bounds: bounds(ALL), fitBoundsOptions: { padding: 60 }, interactive: true, scrollZoom: false, dragRotate: false, touchZoomRotate: false, dragPan: matchMedia('(hover: hover)').matches, attributionControl: { compact: true }, maxPitch: 70 });
      } catch {
        return;
      }
      const map = m;
      const overview = map.getZoom();
      map.on('load', () => {
        map.addSource('all', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ALL } } });
        map.addSource('travel', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [A[0]!, A[0]!] } } });
        map.addSource('ahead', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [ALERT, ALERT] } } });
        map.addLayer({ id: 'all', type: 'line', source: 'all', paint: { 'line-color': '#8fa3bf', 'line-width': 2, 'line-opacity': 0.35, 'line-dasharray': [1, 2] }, layout: { 'line-cap': 'round' } });
        map.addLayer({ id: 'ahead-glow', type: 'line', source: 'ahead', paint: { 'line-color': '#3d7bff', 'line-width': 12, 'line-opacity': 0.25, 'line-blur': 6 }, layout: { 'line-cap': 'round' } });
        map.addLayer({ id: 'ahead', type: 'line', source: 'ahead', paint: { 'line-color': '#5d9bff', 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
        map.addLayer({ id: 'travel', type: 'line', source: 'travel', paint: { 'line-color': '#f2f3f5', 'line-width': 3.5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
        const el = (cls: string, html = '') => {
          const d = document.createElement('div');
          d.className = cls;
          d.innerHTML = html;
          return d;
        };
        new ml.Marker({ element: el('film-pin film-pin--station', '<span></span>') }).setLngLat(STATION).setPopup(new ml.Popup({ offset: 16, closeButton: false }).setHTML(`<strong>${ROUTE.station.name}</strong><br/>${ROUTE.station.sockets}<br/><small>OpenStreetMap ${ROUTE.station.osmId}</small>`)).addTo(map);
        new ml.Marker({ element: el('film-pin film-pin--end') }).setLngLat(B[B.length - 1]!).addTo(map);
        new ml.Marker({ element: el('film-pin film-pin--start') }).setLngLat(A[0]!).addTo(map);
        const carMarker = new ml.Marker({ element: el('film-pin film-pin--car') }).setLngLat(A[0]!).addTo(map);
        let lastKey = '';
        off = subscribe((p, s) => {
          if (s.map < 0.01) return;
          const drawn = s.mapRoute;
          const key = `${p.toFixed(4)}`;
          if (key === lastKey) return;
          lastKey = key;
          const travelF = Math.min(drawn, 1) * ALERT_AT;
          (map.getSource('travel') as import('maplibre-gl').GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: sliceTo(A, CUM_A, travelF) } });
          const aheadK = ramp(p, ['routing', 0.5], ['routing', 0.7]);
          (map.getSource('ahead') as import('maplibre-gl').GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: between(A, CUM_A, ALERT_AT, ALERT_AT + (1 - ALERT_AT) * aheadK) } });
          carMarker.setLngLat(pointAt(A, CUM_A, travelF + (1 - ALERT_AT) * ramp(p, ['routing', 0.74], ['routing', 0.96]) * 0.98));
          const c = cameraAt(p);
          map.jumpTo({ center: c.center, zoom: overview + c.zoomDelta * 2.6, pitch: c.pitch, bearing: c.bearing });
        });
      });
    })();
    return () => {
      live = false;
      off();
      m?.remove();
    };
  }, [active, subscribe]);

  // drive the drawing too
  useEffect(() => {
    const cumAll = cumulative(A);
    return subscribe((p, s) => {
      if (s.map < 0.01) return;
      const t = sliceTo(A, cumAll, s.mapRoute * ALERT_AT);
      svgTravel.current?.setAttribute('d', svg.d(t));
      svgAhead.current?.setAttribute('d', svg.d(between(A, cumAll, ALERT_AT, ALERT_AT + (1 - ALERT_AT) * ramp(p, ['routing', 0.5], ['routing', 0.7]))));
    });
  }, [subscribe, svg]);

  const [sx, sy] = svg.proj(STATION);
  const [ex, ey] = svg.proj(B[B.length - 1]!);
  const [ax, ay] = svg.proj(A[0]!);
  return (
    <div className="absolute inset-0 bg-[#05070a]">
      <svg viewBox={`0 0 1000 ${svg.h}`} className="absolute inset-0 m-auto h-[78%] w-[78%]" aria-hidden>
        <path d={svg.d(ALL)} fill="none" stroke="#8fa3bf" strokeOpacity=".35" strokeWidth="2" strokeDasharray="2 6" />
        <path ref={svgAhead} fill="none" stroke="#5d9bff" strokeWidth="4" strokeLinecap="round" />
        <path ref={svgTravel} fill="none" stroke="#f2f3f5" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx={sx} cy={sy} r="9" fill="#3d7bff" />
        <circle cx={ex} cy={ey} r="6" fill="#f2f3f5" />
        <circle cx={ax} cy={ay} r="6" fill="#f2f3f5" />
        <text x={ax + 14} y={ay + 5} fill="#c9cdd2" fontSize="22">Tel Aviv</text>
        <text x={sx - 14} y={sy + 34} fill="#c9cdd2" fontSize="22" textAnchor="end">Karmiel</text>
        <text x={ex + 14} y={ey + 5} fill="#c9cdd2" fontSize="22">Rosh Pina</text>
      </svg>
      {/* maplibre-gl.css sets the container to position: relative, so it fills an absolute parent instead */}
      <div className="absolute inset-0">
        <div ref={box} className="h-full w-full" aria-label="Map of the trip from Tel Aviv to Rosh Pina with the charging stop in Karmiel" role="img" />
      </div>
    </div>
  );
}
