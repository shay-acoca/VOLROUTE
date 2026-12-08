import { ALL_PHOTOS } from '../data/media';
import { PageHeader, Wrap } from '../components/ui';

export function Credits() {
  return (
    <>
      <PageHeader eyebrow="Credits" title="Photographs and data">Every photograph is used under its licence and loaded from its original host. Data sources are listed below.</PageHeader>
      <Wrap className="pb-24">
        <ul className="grid gap-3 md:grid-cols-2">
          {ALL_PHOTOS.map((p) => (
            <li key={p.src} className="panel flex gap-3 p-3 text-sm">
              <img src={p.src} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0"><p className="truncate">{p.alt}</p><p className="text-xs text-titanium">{p.credit} · {p.licence} · <a className="text-electric" href={p.source} target="_blank" rel="noreferrer">source</a></p></div>
            </li>
          ))}
        </ul>
        <div className="panel mt-8 space-y-2 p-4 text-sm text-titanium">
          <p>Charging stations: © OpenStreetMap contributors, ODbL 1.0.</p>
          <p>Vehicle specifications: checked against EV Database (ev-database.org), European specification, 8 December 2026.</p>
          <p>Map tiles: OpenFreeMap (OpenMapTiles, © OpenStreetMap contributors). Routing: OSRM. Address search: Photon (komoot).</p>
          <p>CC BY-SA photographs are shown unmodified apart from cropping and overlays for layout.</p>
        </div>
      </Wrap>
    </>
  );
}
