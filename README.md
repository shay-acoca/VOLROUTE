# VOLTROUTE AI

**English** · [Français](README.fr.md) · [עברית](README.he.md)

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

A web app for electric-car drivers in Israel: where to charge, whether the car will get there, how long it takes and what it costs.

**Live demo:** https://voltroute-ai-qnvj.onrender.com (static site, always on)

## Why I built it

Charger maps list sockets, not answers. I wanted one place that takes a car and its battery level and says which stations are actually reachable and useful, with the reasoning shown.

## Main features

- **Charging map** of Israel with OpenStreetMap stations, clustering, search and filters, plus Waze, Google Maps and Apple Maps links. The map can be tilted in 3D, with buildings in relief.
- **Find My Charger**: ranks stations by reach with a 10 % reserve, usable power, time and cost to 80 %, and explains each pick.
- **Route planner**: road route, consumption estimate (speed, temperature, A/C, elevation), charging stops and a battery chart. Assumptions are listed.
- **Home Charging Studio**: nine parking situations, a recommended charger power, and a visualizer that places a charger on your own photo, processed in the browser.
- **Battery and vehicle care**: LFP and NMC guidance, charging log, and a parts guide that separates routine care from professional work. There are no high-voltage instructions.
- **Real-time 3D** (three.js): an original car model that turns as you scroll and becomes see-through to show the battery, motors and cooling; on the anatomy page you can turn it and click a part.
- **Volt AI**: a local, rule-based assistant in English, French and Hebrew.
- Interface in English, Hebrew, French, Russian and Arabic, with right-to-left layout for Hebrew and Arabic.

## Stack

React 19, TypeScript, Vite, React Router, Tailwind CSS 4, three.js, MapLibre GL (OpenFreeMap tiles), Vitest, Playwright, GitHub Actions. Hosted as a free Render static site.

## How it works

- `src/lib`: pure functions for compatibility, reach, charging time, cost and trip energy. They are unit-tested and have no UI code.
- `src/data`: the vehicle catalogue (22 versions, each checked against EV Database) and the station snapshot.
- `scripts/fetch-stations.mjs`: turns OpenStreetMap data into `public/data/stations.json`. A weekly GitHub Action refreshes it, using Overpass first and Geofabrik as a fallback.
- `src/three`: the 3D car, built in code, and the camera keyframes, which are tested as pure functions.
- Personal data (garage, charging log, favourites) stays in the browser. There is no account and no API key.

## Run it locally

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # optional: refresh the stations from OpenStreetMap
```

No environment variables are needed.

## Tests

```bash
npm run typecheck
npm test             # unit tests (calculators, 3D camera keyframes)
npm run build
npm run test:e2e     # Playwright, desktop and mobile emulation
```

CI runs all of them on every push.

## Known limitations

- Coverage is whatever OpenStreetMap has mapped: not every Israeli station is there. Prices are rarely known, and live availability is never shown as known.
- The vehicle figures are for European versions. The Israeli importer's data prevails.
- The app is not connected to cars: you type the battery level.
- The 3D car is an original generic model, not a specific make. The app has no affiliation with any manufacturer or charging network.

## How I worked

I wrote the brief, chose the data sources and checked the results. I used AI coding assistants (Claude) to write and test much of the code. I review every change and I can explain each part.

Private repository · © 2026 Shay Acoca, all rights reserved. Station data © OpenStreetMap contributors (ODbL).
