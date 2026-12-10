# VOLTROUTE AI

**English** · [Français](README.fr.md) · [עברית](README.he.md)

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

A web app for electric-car drivers in Israel: where to charge, whether the car will get there, how long it takes and what it costs.

<a href="https://voltroute-ai-qnvj.onrender.com"><img src="public/film/01-intro.webp" alt="The VOLTROUTE GT concept in the opening scene of the film, rendered in real time with three.js" width="100%"></a>

**[Live demo → voltroute-ai-qnvj.onrender.com](https://voltroute-ai-qnvj.onrender.com)** · static site, always on, no account

## Overview

Charger maps list sockets, not answers. VOLTROUTE AI starts from your car and its battery level and tells you which stations you can actually reach and use, how long a charge to 80 % takes, and whether a trip needs a stop. Every figure says where it comes from: your input, the vehicle catalogue, OpenStreetMap, or an estimate.

## Main features

- **Home**: pick your car, set the battery level, and see the estimated range on a battery gauge, with direct links to the route planner and the chargers in reach.
- **Dashboard**: battery and range, the next compatible charger (distance, power, time and cost to 80 %), a quick trip check, spending and maintenance. Each number carries a tag: *Your input*, *EV Database*, *OpenStreetMap*, *Estimate* or *Simulation*.
- **Charging map** of Israel with OpenStreetMap stations: search by city, filters for power, connector and operator, compatibility with your car, and links to Waze, Google Maps and Apple Maps. The map can be tilted in 3D.
- **Route planner**: road route, consumption with speed, temperature, A/C and climbs, charging stops and a battery chart.
- **Vehicle showroom**: 22 versions checked against EV Database, comparison, and a recommendation that ranks cars for your daily distance, long trips and home charging, with the reasons.
- **Home charging studio**: nine parking situations shown with photos, the charger power that fits, and a preview on your own photo processed in the browser.
- **Volt AI**: a local, rule-based assistant for range, charging, trips, battery care, consumption and compatibility. It lists what it cannot know.
- **The film** (home): a ten-scene, scroll-driven 3D film of an electric car: x-ray, exploded view, battery, a real trip across Israel, a real charging stop. See *The film* below.
- **Electric Anatomy**: the same car in free-look 3D, system by system.
- English, Hebrew, French, Russian and Arabic, with right-to-left layout.

## Tech stack

<p><img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,threejs,vitest,githubactions" alt="TypeScript, React, Vite, Tailwind CSS, Three.js, Vitest, GitHub Actions" height="40"></p>

| Layer | What is used |
| --- | --- |
| Application | React 19, TypeScript, Vite, React Router, Tailwind CSS 4 |
| Map and 3D | MapLibre GL with OpenFreeMap tiles, three.js (glTF + meshopt, post-processing, planar reflections) |
| Film | Scroll timeline in TypeScript, native scrolling, Web Audio, Anybody, Outfit and Martian Mono fonts (OFL) |
| Data | OpenStreetMap stations (weekly refresh), vehicle catalogue checked against EV Database, OSRM routing |
| Quality | oxlint, TypeScript strict, Vitest, Playwright |
| Hosting | GitHub Actions, Render (static site) |

## How it works

1. **Your car.** The car and its battery level are saved in the browser (`src/lib/store.ts`). There is no account and no connection to the vehicle: the level is the one you set.
2. **Stations.** `scripts/fetch-stations.mjs` turns OpenStreetMap data into `public/data/stations.json`; a weekly GitHub Action refreshes it.
3. **Ranking.** `findChargers` (`src/lib/core.ts`) checks the connector and power compatibility of each station with the car, estimates the distance and the battery on arrival, keeps a 10 % reserve, then ranks by the chosen mode and explains each pick.
4. **Estimates.** `estimateCharge` gives the time and cost to 80 %; `quickTrip` and `planTrip` estimate the energy of a trip; `recommendVehicles` (`src/lib/insights.ts`) ranks the catalogue using only its own figures.
5. **Display.** The pages show these results with their source tag. Prices are shown only when mapped on OpenStreetMap; otherwise the default tariffs you can edit are used and labelled as an estimate. Live availability is never shown as known.

## The film (home page)

| X-ray | Exploded view | Battery pack | Charging |
| :---: | :---: | :---: | :---: |
| <img src="public/film/03-xray.webp" alt="X-ray scene" width="200"> | <img src="public/film/04-explode.webp" alt="Exploded view" width="200"> | <img src="public/film/05-battery.webp" alt="Battery cells" width="200"> | <img src="public/film/09-powerup.webp" alt="Charging scene" width="200"> |

<sub>Stills rendered from the live film by <code>scripts/capture-film.mjs</code>; the site shows them while the 3D loads or when WebGL is unavailable.</sub>


The home page opens with a ten-scene film that the scroll drives, frame by frame, forwards and backwards: **The future is electric → Designed to perform → Beyond the surface → Engineered from within → The heart of electric power → Reassembly → Electric motion → Intelligent routing → Power up → Never stop moving**, ending on the dashboard and the rest of the app.

- **Real-time 3D, not videos.** One three.js canvas renders the car, its electric platform and three sets (black lab, night road, charging hub). `src/film/timeline.ts` is the script: every value (camera spline, lights, x-ray plane, explode amount, speed, battery, map) is a pure function of the scroll progress, so scrolling back rewinds the film. It is unit-tested for continuity and NaN.
- **The car** is a detailed glTF model (“Car Concept” by Eric Chadwick, CC BY 4.0, Khronos glTF Sample Assets) re-materialised as the VOLTROUTE GT concept: liquid-titanium clearcoat paint, carbon weave, leather, transmissive glass, blue calipers, an electric instrument cluster, logos removed (`scripts/build-car.mjs`, meshopt with simplified meshes + WebP, 1.8 MB). The wheels are built in code (`src/film/wheel.ts`): a 21-inch five twin-spoke rim with a diamond-cut, dished face and a lathe-turned performance tyre, perfectly round and true on its axle, with a motion-blur disc at speed so the spokes never strobe. Doors, hood, wheels, seats and panels are real separate parts, which the exploded view moves apart.
- **The electric platform** is modelled in code at real scale (`src/film/powertrain.ts`): about 1 090 cells in 4680 format (218s5p, instanced), busbars, cooling plate and cross-members, BMS board, two drive units with a stator, copper hairpins and a rotor that the cutaway opens, inverters, half shafts, double-wishbone suspension with coil-overs, aluminium rails, a radiator and coolant loop, and orange high-voltage cables with current flowing in them.
- **Look:** studio light rig rendered into a reflection cube, planar floor reflections, analytic contact shadows, ACES tone mapping, bloom, light grain; the x-ray is a laser plane that clips the paint and reveals a Fresnel shell.
- **The story is real where it can be:** the trip is the OSRM road route Tel Aviv → Rosh Pina (131 km to the stop), the stop is the Afcon EV station in Karmiel as mapped on OpenStreetMap (4 × CCS2, 180 kW), and the decision, arrival level and charge time come from the app's own functions (`src/film/story.ts`). The map scene is MapLibre with OpenFreeMap tiles. Everything about the car itself is **demo data** and is labelled so on screen.
- **Opening and wind tunnel:** a line of light crosses the screen and uncovers the car; scene titles rise letter by letter; in *Designed to perform* the camera holds the profile while the wind rises (streaks on a 2D canvas, a giant figure standing behind the car in the 3D scene, the reading in the corner) until the drag coefficient is measured. Readouts are set in a condensed mono, parts are called out with numbered labels on hairlines.
- **Sound (off by default):** the air in the tunnel, the road and the electric drive's whine, the regenerative braking, the laser's hum during the scans and the charger's mains hum, plus short cues (power on, charge port, plug, charge start and end), all synthesised with Web Audio from the film's state (`src/film/sound.ts`), no audio files.
  A volume slider sits next to the switch; the choice and the volume are kept in the browser, the sound comes back only on the visitor's next click, and it is suspended while the tab is hidden.
- **After the film:** a press-and-hold launch demo, 0–100 km/h in the concept's demo time, with a gauge, the picture leaning in and the drive's sound. Letting go brakes at about 1 g. Battery power (kW, negative while regenerating) and the net energy (Wh) are computed from inertia, air drag and rolling resistance with the concept's demo mass and drag (`src/film/drive.ts`, unit-tested; `src/film/Launch.tsx`).
- **Every device:** quality tiers (reflections, bloom, resolution) with a render size that adapts to hold 60 fps and a step down to a lower tier only if that is not enough, a *Lite mode* switch, framing adapted to portrait screens, native scrolling, and a still per scene (`public/film`, rendered by `scripts/capture-film.mjs`) shown while the 3D loads, without WebGL, or when the system asks for reduced motion. A text version of the film is available to screen readers, and a *Skip the film* button goes straight to the app.
- **Electric Anatomy** (`/anatomy`) reuses the same car in free-look: drag to turn it, click a system to open its chapter.

## Architecture

```
src/
├── film/         the home film: script (timeline), car, electric platform, sets, renderer, overlays, map scene
├── pages/        Home, Dashboard, MapPage, RoutePlanner, Vehicles, HomeCharging, Assistant, Anatomy, …
├── components/   UI kit (battery gauge, data tags, photo frames), schematic
├── lib/          pure functions: compatibility, reach, charge time and cost, trips, recommendations, assistant rules
└── data/         vehicle catalogue, cities, home chargers, licensed photos with credits
public/models/    the car (glTF, meshopt + WebP)       public/film/   one still per scene
scripts/          station extraction from OpenStreetMap, car model build, film stills capture
```

The calculators in `src/lib` have no UI code, so they are unit-tested on their own.

## Getting started

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # optional: refresh the stations from OpenStreetMap
npm run model        # optional: rebuild public/models/voltroute-gt.glb from the Khronos source
npm run stills       # optional: re-render the film stills (needs `vite preview` running, see the script)
npm run trailer      # optional: render a short trailer of the film frame by frame (needs FFmpeg)
```

No environment variables are needed.

## Testing

```bash
npm run lint         # oxlint
npm run typecheck
npm test             # 44 unit tests: calculators, recommendations, trip check, film script and story
npm run build
npm run test:e2e     # 46 Playwright tests, desktop and mobile emulation, WebGL in software
```

CI runs all of them on every push. A responsive suite (e2e/responsive.spec.ts) opens every page from 320 px phones to 1920 px screens, in portrait and landscape, and fails on horizontal overflow (measured against the screen width), controls under a 44 px touch target, script errors and broken images; it also checks the phone menu (focus kept inside, Escape, scroll lock, right to left), the map sheet and the assistant with the keyboard up. These run in Chromium emulation, not on real devices.

## Project status

**Working application, version 3: the film.** I wrote the brief, chose the data sources and checked the results; AI coding assistants helped write and test much of the code. I review every change and can explain each part.

Known limits: coverage is whatever OpenStreetMap has mapped, prices are rarely known and availability never; vehicle figures are for European versions; the film car is a concept based on a CC BY 4.0 model (credited on screen and on the Credits page) and its figures are demo data; the 3D runs in real time, so its look depends on the device (stills replace it without WebGL). The app has no affiliation with any manufacturer or charging network.

## Live demo

**https://voltroute-ai-qnvj.onrender.com** (static site, always on)

© 2026 Shay Acoca, all rights reserved (the code is public to read, not licensed for reuse). Station data © OpenStreetMap contributors (ODbL). Photo credits are listed on the Credits page.
