import { ALL_PHOTOS } from '../data/media';
import { PageHeader, Wrap } from '../components/ui';

export function Credits() {
  return (
    <>
      <PageHeader eyebrow="Credits" title="Photographs, 3D and data">Every photograph is used under its licence and loaded from its original host. The 3D model, data sources and fonts are listed below.</PageHeader>
      <Wrap className="pb-24">
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {ALL_PHOTOS.map((p) => (
            <li key={p.src} className="panel flex gap-3 p-3 text-sm">
              <img src={p.src} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0"><p className="truncate">{p.alt}</p><p className="text-xs text-titanium">{p.credit} · {p.licence} · <a className="text-electric" href={p.source} target="_blank" rel="noreferrer">source</a></p></div>
            </li>
          ))}
        </ul>
        <div className="panel mt-8 space-y-2 p-4 text-sm text-titanium" data-testid="film-credits">
          <p className="text-ice">Home film (3D)</p>
          <p>Car model: “Car Concept” © 2024 Darmstadt Graphics Group GmbH, model and textures by Eric Chadwick, <a className="text-electric" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, from the <a className="text-electric" href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noreferrer">Khronos glTF Sample Assets</a>, itself based on a public-domain (CC0) model by “Unity Fan”. Changed for VOLTROUTE: logos removed, new paint, leather and carbon materials, an electric instrument cluster, compression (scripts/build-car.mjs).</p>
          <p>Battery pack, drive units, suspension, chassis, cooling, cabling, charging hub and road: modelled in code for VOLTROUTE (src/film). The VOLTROUTE GT is a concept: its figures are demonstration data.</p>
          <p>Film route: OSRM, road data © OpenStreetMap contributors (ODbL). Charging stop: Afcon EV, Karmiel, as mapped on OpenStreetMap.</p>
          <p>Fonts: Archivo (SIL Open Font License), JetBrains Mono (SIL Open Font License), Inter (SIL Open Font License).</p>
        </div>
        <div className="panel mt-4 space-y-2 p-4 text-sm text-titanium">
          <p>Charging stations: © OpenStreetMap contributors, ODbL 1.0.</p>
          <p>Vehicle specifications: checked against EV Database (ev-database.org), European specification, 8 December 2026.</p>
          <p>Map tiles: OpenFreeMap (OpenMapTiles, © OpenStreetMap contributors). Routing: OSRM. Address search: Photon (komoot).</p>
          <p>CC BY-SA photographs are shown unmodified apart from cropping and overlays for layout.</p>
        </div>
      </Wrap>
    </>
  );
}
