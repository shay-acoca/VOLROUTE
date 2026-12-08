# VOLTROUTE AI

**English** · [Français](README.fr.md) · [עברית](README.he.md)

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

A web app for electric-car drivers in Israel: where to charge, whether the car will get there, how long it takes and what it costs.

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
- **Real-time 3D** (three.js): an original car model that turns as you scroll and becomes see-through to show the battery and motors.
- English, Hebrew, French, Russian and Arabic, with right-to-left layout.

## Tech stack

<p><img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,threejs,vitest,githubactions" alt="TypeScript, React, Vite, Tailwind CSS, Three.js, Vitest, GitHub Actions" height="40"></p>

| Layer | What is used |
| --- | --- |
| Application | React 19, TypeScript, Vite, React Router, Tailwind CSS 4 |
| Map and 3D | MapLibre GL with OpenFreeMap tiles, three.js |
| Data | OpenStreetMap stations (weekly refresh), vehicle catalogue checked against EV Database, OSRM routing |
| Tests and hosting | Vitest, Playwright, GitHub Actions, Render (static site) |

## How it works

1. **Your car.** The car and its battery level are saved in the browser (`src/lib/store.ts`). There is no account and no connection to the vehicle: the level is the one you set.
2. **Stations.** `scripts/fetch-stations.mjs` turns OpenStreetMap data into `public/data/stations.json`; a weekly GitHub Action refreshes it.
3. **Ranking.** `findChargers` (`src/lib/core.ts`) checks the connector and power compatibility of each station with the car, estimates the distance and the battery on arrival, keeps a 10 % reserve, then ranks by the chosen mode and explains each pick.
4. **Estimates.** `estimateCharge` gives the time and cost to 80 %; `quickTrip` and `planTrip` estimate the energy of a trip; `recommendVehicles` (`src/lib/insights.ts`) ranks the catalogue using only its own figures.
5. **Display.** The pages show these results with their source tag. Prices are shown only when mapped on OpenStreetMap; otherwise the default tariffs you can edit are used and labelled as an estimate. Live availability is never shown as known.

## Architecture

```
src/
├── pages/        Home, Dashboard, MapPage, RoutePlanner, Vehicles, HomeCharging, Assistant, …
├── components/   UI kit (battery gauge, data tags, photo frames), 3D canvas, schematic
├── lib/          pure functions: compatibility, reach, charge time and cost, trips, recommendations, assistant rules
├── data/         vehicle catalogue, cities, home chargers, licensed photos with credits
└── three/        the 3D car built in code, camera keyframes
scripts/          station extraction from OpenStreetMap
```

The calculators in `src/lib` have no UI code, so they are unit-tested on their own.

## Getting started

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # optional: refresh the stations from OpenStreetMap
```

No environment variables are needed.

## Testing

```bash
npm run typecheck
npm test             # 36 unit tests: calculators, recommendations, trip check, 3D keyframes
npm run build
npm run test:e2e     # 25 Playwright tests, desktop and mobile emulation
```

CI runs all of them on every push. The end-to-end tests include a check that every page fits a phone screen without horizontal scrolling.

## Project status

**Working application, version 2, deployed.** I wrote the brief, chose the data sources and checked the results; AI coding assistants helped write and test much of the code. I review every change and can explain each part.

Known limits: coverage is whatever OpenStreetMap has mapped, prices are rarely known and availability never; vehicle figures are for European versions; the 3D car is an original generic model, not a specific make. The app has no affiliation with any manufacturer or charging network.

## Live demo

**https://voltroute-ai-qnvj.onrender.com** (static site, always on)

Private repository · © 2026 Shay Acoca, all rights reserved. Station data © OpenStreetMap contributors (ODbL). Photo credits are listed on the Credits page.
