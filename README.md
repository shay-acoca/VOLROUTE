# VOLTROUTE AI

**The intelligence behind every electric journey.**

An electric mobility platform for Israel: find a charger that really fits your car, plan electric trips, compare cars and home chargers, preview a charger on a photo of your home, and take care of the battery and the whole car.

- **Live demo:** https://voltroute-ai-qnvj.onrender.com (free Render static site)
- **Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, three.js (real-time 3D), MapLibre GL, React Router, Vitest, Playwright. No backend: static site, personal data in the browser (localStorage).

## What it does

| Area | What works today |
|---|---|
| Charging Map | Real stations from OpenStreetMap, tilted 3D map with buildings in relief (2D/3D switch), clustering, search (city, address, operator, name), geolocation, filters (DC, power, operator, favourites), list and map, Waze / Google Maps / Apple Maps links |
| Find My Charger | Car + battery level → stations ranked by *Nearest*, *Fastest compatible*, *Lowest known price* or *Best overall match*. Each pick shows road distance and time (OSRM, estimate flagged otherwise), battery on arrival, usable power, connector, time and cost to 80% and why it was chosen. A station is only proposed if the car arrives with a 10% reserve; if none is reachable the app says so. Incompatible stations are never recommended |
| Station sheet | “Availability unknown” always shown (no live data), operator, address, GPS, connectors and power, charging points, hours, mapped price, access, last map update, compatibility with your car and why, charge time and cost estimate with its assumptions, compare, favourite |
| Vehicles | 22 versions (Tesla Model 3/Y, BYD Atto 3 / Dolphin / Seal / Sealion 7, Hyundai IONIQ 5/6, Kia EV3/EV6/EV9, XPeng G6/G9, MG4, Volvo EX30, Polestar 2, Zeekr X, BMW iX1, VW ID.4), one entry per version and period, each checked against EV Database on 8 Dec 2026 with a link to its sheet; photos with credits; comparison; *Set as my vehicle* |
| Route Planner | Road route (OSRM), consumption from speed / temperature / A/C and the net altitude change between the cities, charging stops, interactive battery chart along the trip, charge time, cost, safety margin. Hypotheses listed; never presented as guaranteed |
| Home Charging Studio | Nine places to park with real photographs, wall / pedestal / indoor / outdoor / load-management options, a recommender (car, daily km, hours parked, supply, budget) that picks the smallest sufficient power and explains why, a charger catalogue with side-by-side comparison (prices and warranty shown as “to confirm” until checked with an importer) |
| Visualizer | Upload a photo (processed locally), place, drag, resize, rotate and recolour a charger, compare models, before/after, save as PNG |
| Battery Intelligence | SOC vs SOH (SOH never estimated), charging history from your log (energy, spend, AC/DC split), guides adapted to LFP or NMC (no universal 80% rule), Energy Optimizer with editable electricity price and A/B scenario comparison |
| Vehicle Health Center | Interactive schematic with 13 components (HV battery, 12 V, motor, tyres, brakes, suspension, A/C, cooling, charge port, cabin filter, wipers, electronics, software), each classified *Routine care*, *Recommended inspection* or *Professional intervention*, reminders from your dates and odometer. No high-voltage procedure |
| Volt AI | Local assistant answering in English, French and Hebrew from the stations, catalogue and calculators (nearest compatible charger, which charger to buy, “Can I reach Eilat?”, battery drain, range, summer, charger placement, maintenance) with links to the right page. Optional online model through your own endpoint (see below). Safety questions get emergency guidance, never a diagnosis |
| My Garage & Dashboard | Several cars with photos and next maintenance, charging log, favourites, monthly spend, energy history chart, calculators (charge cost and time, monthly / yearly, electric vs petrol, home vs public), editable prices. Demo data clearly flagged |
| Recruiter demo | 8-step guided tour (car → Find My Charger → compatibility → Jerusalem–Eilat → home charging → visualizer → battery → dashboard) |
| Languages | English, Hebrew, French, Russian, Arabic interface with right-to-left layout for Hebrew and Arabic. Long guides are in English for now |

## Data

- **Stations:** OpenStreetMap (ODbL 1.0, © OpenStreetMap contributors). `scripts/fetch-stations.mjs` writes `public/data/stations.json` at build time and every week (GitHub Action). The action tries the Overpass API first and, if it is busy, filters the Geofabrik extract with osmium inside the Israel boundary mapped in OSM. If no snapshot exists, the app loads stations live from Overpass; if that fails, it shows an error with Retry. Every station sheet links to its OSM object and shows the date it was last edited.
- **Coverage:** whatever is mapped in OpenStreetMap. Not every Israeli station is there, prices are rarely mapped and **live availability is never known**; the app says so wherever it matters.
- **Not used yet:** the data.gov.il charging dataset (its public datastore has no coordinates; the files need a sign-in), Open Charge Map (API key and licence terms to confirm), Tesla's Supercharger list (no open licence).
- **Vehicles:** usable battery, WLTP range, rated consumption, AC/DC power, 10–80% time and chemistry checked one by one against EV Database (European versions) on 8 Dec 2026; nothing is mixed across versions or periods. Israeli trims can differ: the importer's sheet wins. Geely Geometry C and EX5 are not listed yet (no verified sheet).
- **Photos:** Wikimedia Commons (CC BY / CC BY-SA / CC0, authors credited on each photo and on `/credits`) and Unsplash (Unsplash License). Car photos illustrate the model, not necessarily the exact version.
- **Home chargers:** manufacturer specifications. No Israeli price is shown until checked with an importer.
- **Prices:** home, public AC, public DC and petrol are editable assumptions, never presented as tariffs.

## Film and car presentation

The home page opens with a short skippable loader and a full-screen photograph, then a **real-time 3D tour** (three.js): an original procedural model of a generic electric crossover turns as you scroll (front, profile, rear, charge port opening), then becomes see-through to show the battery modules lit by charge level, the motors, the cooling loop and the energy flowing to the wheels. It is labelled as an original model, not a specific car. The **Electric Anatomy** page uses the same model: drag to turn it, click a part (battery, motors, charge port, cooling, brakes, cockpit) to open its chapter. Without WebGL the pages fall back to the real photographs and the technical illustration; reduced-motion users get the views without animation. The 3D code (`src/three`) loads only on these pages.

| # | Scene | Shot |
|---|---|---|
| 1 | The Road | Car on an Israeli desert road (Route 90), tracking from behind, low sun |
| 2 | Inside | Dolly into the cabin, central screen |
| 3 | Low Battery | Screen shows 9% and “Finding your next charge.” (fictional scenario) |
| 4 | Artificial Intelligence | Map of Israel on the screen, route drawn to a compatible charger |
| 5 | Arrival | Car reaches a DC station, camera moves to the charger, plug-in |
| 6 | Energy | Energy flowing into the battery, demo progress |
| 7 | Enter the Application | Cut to the real interface: “Your next charge. Wherever life takes you.” |

Drop-in: `public/video/intro.mp4` (H.264, 1280×720, `-movflags +faststart`). The home page plays it automatically when present; reduced-motion users keep the still design. Anatomy chapters can take one clip each in the same way.

## Run locally

```bash
npm ci
npm run data        # optional: fetch the station snapshot (needs internet)
npm run dev
npm run typecheck && npm test && npm run build:app
CHROME_PATH=/path/to/chrome npm run test:e2e   # Playwright, desktop + mobile
```

No environment variables or API keys are needed.

**Optional online Volt AI:** set `VITE_VOLT_AI_ENDPOINT` to an endpoint you host (e.g. a small serverless function) that receives `{ question, vehicle, socPct }` and returns `{ text }`. The API key stays on that server — never in the browser or the repository. Safety and data answers always come from the local engine; the online model only handles general questions, and the app falls back to local mode on any error.

## Deployment

`render.yaml` describes one free Render static site (static sites do not sleep): build `npm ci && npm run build`, publish `dist`, SPA rewrite to `index.html`.

## Limitations

- No connection to real cars; battery level and odometer are entered by the user.
- The route model uses the net altitude change between the two cities, not every hill; wind and traffic are not modelled.
- Volt AI is rule-based unless an online endpoint is configured.
- PWA: installable manifest; no offline cache yet.
- Map tiles (OpenFreeMap), routing (OSRM demo server) and address search (Photon) are free public services with fair-use limits.

## Roadmap

1. Add Geely, Mercedes-Benz, Audi, Porsche and Skoda versions sold in Israel once verified; photos for BYD Seal and VW ID.4.
2. Licensed footage or 3D model for the film and the anatomy chapters.
3. Second station source (data.gov.il or Open Charge Map) once access and licence are confirmed.
4. Hebrew and Arabic versions of the long guides; PWA offline cache for the station list.

---

A portfolio project by Shay Acoca. Not affiliated with Tesla or any manufacturer, charging network or charger brand.
