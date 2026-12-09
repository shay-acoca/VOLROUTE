import type { Station } from './osm';
import type { Vehicle } from '../data/vehicles';
import { vehicleLabel, wltpKwh100 } from '../data/vehicles';
import { CITIES, cityById, type City } from '../data/places';
import { adviseHome, batteryGuides, careStatus, type CareStatus } from './advice';
import { findChargers, rangeKm, type LatLon, type Prices, DEFAULT_CONDITIONS } from './core';
import { planTrip, straightRoute } from './planner';

export interface AssistantContext {
  vehicle?: Vehicle;
  socPct?: number;
  here?: LatLon;
  stations: Station[];
  prices: Prices;
  odometerKm?: number;
  careLog?: Record<string, { date?: string; km?: number }>;
}

export interface Answer {
  text: string[];
  intent: string;
  links?: { label: string; to: string }[];
}

const has = (q: string, words: string[]) => words.some((w) => q.includes(w));
const citiesIn = (q: string): City[] =>
  CITIES.filter((c) => q.includes(c.en.toLowerCase()) || q.includes(c.he)).sort((a, b) => q.indexOf(a.en.toLowerCase()) - q.indexOf(b.en.toLowerCase()));

/**
 * Volt AI, local mode: deterministic intents over VoltRoute's own data and calculators
 * (English, French and Hebrew keywords). It never diagnoses a fault and never invents safety information.
 */
export function ask(question: string, ctx: AssistantContext): Answer {
  const q = question.toLowerCase();
  const v = ctx.vehicle;
  const needCar: Answer = { intent: 'need-vehicle', text: ['Select your car first (Vehicles → Set as my vehicle) so I can answer for its connectors, battery and range.'], links: [{ label: 'Choose a vehicle', to: '/vehicles' }] };
  const pct = q.match(/(\d{1,3})\s*%/);

  if (has(q, ['danger', 'smoke', 'fire', 'smell', 'warning light', 'accident', 'עשן', 'fumée', 'feu', 'odeur', 'voyant'])) {
    return { intent: 'safety', text: ['If there is smoke, a burning smell, a fire or a battery warning: stop safely, get everyone out, keep away from the car and call emergency services (100 police, 101 ambulance, 102 fire and rescue). Then contact the manufacturer’s roadside assistance.', 'I cannot assess a fault remotely: this is not a diagnosis.'] };
  }
  if (has(q, ['place', 'placer', 'where should i put', 'where to install', 'emplacement', 'למקם'])) {
    return { intent: 'placement', text: ['Good spots are close to where the car parks, on the charge-port side, sheltered from direct afternoon sun and rain, with a short path to the electrical panel and room for the cable without crossing a walkway.', 'Try it on a photo of your garden or garage. The final position is decided by a licensed electrician.'], links: [{ label: 'Open the Visualizer', to: '/home-charging/visualizer' }, { label: 'Home Charging Studio', to: '/home-charging' }] };
  }
  const cities = citiesIn(q);
  if (has(q, ['reach', 'atteindre', 'make it to', 'eilat', 'trip', 'route', 'trajet', 'travel', 'אילת', 'נסיעה', 'להגיע'])) {
    if (!v) return needCar;
    const to = cities.length ? cities[cities.length - 1]! : cityById('eilat')!;
    const from = cities.length > 1 ? cities[0]! : cityById('jerusalem')!;
    const soc = pct ? Math.min(100, Number(pct[1])) : ctx.socPct ?? 90;
    const plan = planTrip(v, straightRoute(from, to), ctx.stations, soc, 15, { ...DEFAULT_CONDITIONS, tempC: 32 }, ctx.prices, 10, to.elevationM - from.elevationM);
    const lines = [`${from.en} → ${to.en} with a ${vehicleLabel(v)}, starting at ${soc}% on a hot day (32 °C, A/C on): about ${plan.km} km (straight-line estimate; the Route Planner uses real roads).`];
    if (!ctx.stations.length) lines.push('Charging stations are not loaded yet, so I cannot pick stops.');
    else if (plan.stops.length) lines.push(`Not without charging: ${plan.stops.map((s) => `${s.station.name} (km ${s.atKm}, ${s.arriveSoc}% → ${s.leaveSoc}%, ~${s.minutes} min)`).join('; ')}.`);
    else if (plan.ok) lines.push('Yes, without a charging stop in these conditions.');
    lines.push(plan.ok ? `Estimated arrival around ${plan.arrivalSoc}%. An estimate, not a guarantee.` : 'No safe plan with the known stations: do not set off on this estimate.');
    return { intent: 'trip', text: lines, links: [{ label: 'Open the Route Planner', to: `/route?from=${from.id}&to=${to.id}` }] };
  }
  if (pct || has(q, ['where can i charge', 'charge near', 'near me', 'nearest', 'find a charger', 'recharger', 'borne compatible', 'près de moi', 'לטעון', 'עמדה'])) {
    if (!v) return needCar;
    const soc = pct ? Math.min(100, Number(pct[1])) : ctx.socPct ?? 50;
    const range = rangeKm(v, soc);
    if (!ctx.here) return { intent: 'find', text: [`At ${soc}% your ${v.model} has about ${range} km of WLTP range (less on highways or with A/C).`, 'Share your location (button on the right) or open the Charging Map to see the best compatible chargers around you.'], links: [{ label: 'Open the Charging Map', to: `/map?soc=${soc}` }] };
    const best = findChargers(v, soc, ctx.here, ctx.stations, 'best', 3, ctx.prices);
    if (!best.length) return { intent: 'find', text: [`At ${soc}% (~${range} km WLTP) I found no known compatible station reachable with a 10% reserve. Lower your speed, switch off non-essential consumers and call roadside assistance if needed.`] };
    return { intent: 'find', text: [`At ${soc}% (~${range} km WLTP), the best matches near you:`, ...best.map((c) => `${c.station.name} — ${c.km} km, arrival ~${c.arrivalSoc}%, ${c.compat.kw ? `${c.compat.kw} kW` : 'power unknown'}${c.compat.level === 'conditional' ? ' (check access)' : ''}`), 'Availability unknown.'], links: [{ label: 'See them on the map', to: `/map?soc=${soc}` }] };
  }
  if (has(q, ['compatible', 'connector', 'plug', 'supercharger', 'ccs', 'type 2', 'chademo', 'תואם', 'connecteur'])) {
    if (!v) return needCar;
    return { intent: 'compat', text: [`${vehicleLabel(v)}: AC through Type 2 (up to ${v.acKw} kW), DC through ${v.dcConnector.toUpperCase()} (up to ${v.dcKw} kW).`, v.network === 'tesla' ? 'Tesla Superchargers in Israel are part of your network.' : 'Tesla Superchargers: access for other brands depends on Tesla’s policy per site; check the Tesla app.', 'On the map, every station shows its compatibility with your car and the reason.'], links: [{ label: 'Charging Map', to: '/map' }] };
  }
  if (has(q, ['buy', 'home charger', 'wallbox', 'acheter', 'borne domestique', 'quelle borne', 'which charger', 'לקנות'])) {
    if (!v) return needCar;
    const housing = has(q, ['garden', 'jardin']) ? 'garden' : has(q, ['apartment', 'building', 'immeuble', 'appartement']) ? 'apartment' : 'garage';
    const a = adviseHome({ vehicle: v, housing, dailyKm: 50, hours: 8, supply: 'unknown' });
    return { intent: 'home', text: [`For a ${housing} and ~50 km a day, ${a.targetKw} kW is enough (${a.dailyKwh} kWh a day, ~${a.hoursNeeded} h of charging).`, `Good matches: ${a.picks.slice(0, 3).map((p) => `${p.charger.brand} ${p.charger.model}`).join(', ')} — chosen for this use, not for being the most powerful.`, 'A licensed electrician must design and install it.'], links: [{ label: 'Personalise in Home Charging', to: '/home-charging' }] };
  }
  if (has(q, ['drain', 'empties', 'se vide', 'consum', 'more energy', 'range drop', 'צריכה', 'מתרוקנת'])) {
    return { intent: 'consumption', text: ['Common reasons a battery drains faster: high speed (air drag grows quickly above 100 km/h), A/C or heating, low tyre pressure, short trips with a cold or hot battery, roof racks, wind, climbs, and features that keep the car awake while parked.', v ? `Your car’s WLTP figure is about ${wltpKwh100(v)} kWh/100 km; the Energy Optimizer shows the weight of each factor.` : 'The Energy Optimizer shows the weight of each factor.', 'A sudden, unexplained increase can have a technical cause: have the car checked by a service centre. This is not a diagnosis.'], links: [{ label: 'Energy Optimizer', to: '/battery#optimizer' }] };
  }
  if (has(q, ['improve', 'améliorer', 'autonomie', 'more range', 'extend', 'טווח'])) {
    return { intent: 'range', text: ['To get more range: keep a steady speed (90–100 km/h on highways), check tyre pressure monthly, pre-cool or pre-heat while plugged in, use eco mode and strong regeneration, remove roof racks, and plan charging so you never drive to a very low level.'], links: [{ label: 'Energy Optimizer', to: '/battery#optimizer' }] };
  }
  if (has(q, ['summer', 'heat', 'hot', 'été', 'chaleur', 'קיץ', 'חום'])) {
    const g = batteryGuides(v).find((x) => x.id === 'heat')!;
    return { intent: 'heat', text: [g.body], links: [{ label: 'Battery Intelligence', to: '/battery' }] };
  }
  if (has(q, ['fast charg', 'dc charg', 'supercharg', 'recharge rapide', 'charge rapide', 'טעינה מהירה'])) {
    const dc = v ? `Your ${v.model} accepts up to ${v.dcKw} kW DC through ${v.dcConnector.toUpperCase()}${v.dc1080Min ? `; 10 → 80 % takes about ${v.dc1080Min} min in good conditions` : ''}.` : 'Select your car to see its DC limit and connector.';
    return { intent: 'fast', text: ['Fast (DC) charging feeds the battery directly, bypassing the car’s on-board AC charger. The power you get is the lower of the station’s and the car’s limits, and it follows a curve: highest at a low level, then tapering above ~80 % to protect the cells. That is why the app times charges to 80 %.', dc, 'A battery that is very cold or very hot also charges more slowly.'], links: [{ label: 'Charging Map', to: '/map' }, { label: 'Battery Intelligence', to: '/battery' }] };
  }
  if (has(q, ['film', 'simulation', '3d', 'launch demo', 'animation', 'הדמיה', 'סימולציה'])) {
    return { intent: 'film', text: ['The home page film is driven by your scroll: scroll down to play it, up to rewind. The Sound button turns on the synthesised audio (drive, air, charger) and its volume; Lite mode lowers the 3D quality on slower devices; Skip the film goes straight to the app.', 'After the film, press and hold the 0–100 km/h button: speed, battery power and energy are computed from the concept car’s demo figures. Electric Anatomy lets you turn the car freely and open each system.', 'The film car is a concept: its figures are demo data, not measurements.'], links: [{ label: 'Play the film', to: '/' }, { label: 'Electric Anatomy', to: '/anatomy' }] };
  }
  if (has(q, ['slow', 'lent', 'איטי'])) {
    return { intent: 'slow', text: ['Charging can be slow because of: the car’s maximum AC power (a 22 kW post gives an 11 kW car only 11 kW), a high charge level (DC slows down above ~80%), a cold or hot battery, a charger shared with another car, or a lower-power station than expected.', 'If it stays slow on several stations, contact your service centre.'] };
  }
  if (has(q, ['maintenance', 'service', 'entretien', 'entretenir', 'טיפול'])) {
    if (!v) return needCar;
    const due = careStatus(new Date(), ctx.odometerKm, ctx.careLog ?? {}).filter((c: CareStatus) => c.state === 'due' || c.state === 'soon');
    return { intent: 'care', text: [due.length ? `Coming up: ${due.map((d) => `${d.item.title} (${d.detail})`).join(', ')}.` : 'Nothing is due from the dates you entered. Add your last service dates in Vehicle Care to get reminders.', 'Your manufacturer’s schedule always takes priority.'], links: [{ label: 'Vehicle Care', to: '/care' }] };
  }
  return { intent: 'help', text: ['I can help with: finding a compatible charger near you (“I have 12% battery”), compatibility, “Can I reach Eilat?”, choosing and placing a home charger, why the battery drains, improving range, summer battery care, slow and fast charging, maintenance, and how to use the 3D film.', 'Local mode: answers come from VoltRoute’s data and calculators, without an online AI.'] };
}

/**
 * Optional online mode: set VITE_VOLT_AI_ENDPOINT to your own server endpoint, which keeps any API key
 * server-side. The browser never stores a key. Falls back to the local mode on any error.
 */
export const ONLINE_ENABLED = Boolean(import.meta.env.VITE_VOLT_AI_ENDPOINT);

export async function askOnline(question: string, ctx: AssistantContext): Promise<Answer | undefined> {
  const url = import.meta.env.VITE_VOLT_AI_ENDPOINT as string | undefined;
  if (!url) return undefined;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, vehicle: ctx.vehicle && vehicleLabel(ctx.vehicle), socPct: ctx.socPct }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return undefined;
    const j = (await res.json()) as { text?: string };
    return j.text ? { intent: 'online', text: [j.text, 'Online answer: general information, not a professional diagnosis.'] } : undefined;
  } catch {
    return undefined;
  }
}
