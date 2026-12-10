import { describe, expect, it } from 'vitest';
import { normalizeOsm, parseKw, parsePrice, type Station } from './osm';
import { compatibility, consumption, DEFAULT_CONDITIONS, DEFAULT_PRICES, estimateCharge, findChargers, haversineKm, rangeKm } from './core';
import { planTrip, stationsAlong, straightRoute } from './planner';
import { adviseHome, careStatus, batteryGuides } from './advice';
import { ask } from './assistant';
import { VEHICLES, vehicleById, wltpKwh100 } from '../data/vehicles';
import { cityById } from '../data/places';

// Test fixtures only (fictional stations), never shipped as data.
const st = (id: string, lat: number, lon: number, sockets: Station['sockets'], extra: Partial<Station> = {}): Station => ({ id, name: `Test ${id}`, lat, lon, sockets, ...extra });
const modelY = vehicleById('tesla-model-y-rwd-2022')!;
const ioniq = vehicleById('hyundai-ioniq5-lr-2wd-my22')!;
const TA = cityById('tel-aviv')!;
const JLM = cityById('jerusalem')!;
const EILAT = cityById('eilat')!;

describe('OpenStreetMap normalisation', () => {
  it('parses power and prices only when unambiguous', () => {
    expect(parseKw('150 kW')).toBe(150);
    expect(parseKw('7400 W')).toBe(7.4);
    expect(parseKw('11 kW;22 kW')).toBe(22);
    expect(parseKw('fast')).toBeUndefined();
    expect(parsePrice('1.5 ILS/kWh')).toBe(1.5);
    expect(parsePrice('₪1.2/kWh')).toBe(1.2);
    expect(parsePrice('2 ILS per hour')).toBeUndefined();
  });

  it('keeps public stations with their sockets, drops private ones and items without position', () => {
    const out = normalizeOsm([
      { type: 'node', id: 1, lat: 32.08, lon: 34.78, timestamp: '2026-05-01T10:00:00Z', tags: { amenity: 'charging_station', name: 'A', operator: 'Op', 'socket:type2_combo': '2', 'socket:type2_combo:output': '150 kW', 'socket:type2': 'yes', capacity: '4', charge: '1.8 ILS/kWh' } },
      { type: 'way', id: 2, center: { lat: 31.7, lon: 35.2 }, tags: { amenity: 'charging_station', access: 'private', 'socket:type2': '1' } },
      { type: 'node', id: 3, tags: { amenity: 'charging_station' } },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'n1', name: 'A', capacity: 4, pricePerKwh: 1.8, updated: '2026-05-01' });
    expect(out[0]!.sockets).toEqual([{ type: 'type2', count: 1 }, { type: 'ccs2', count: 2, kw: 150 }]);
  });
});

describe('compatibility engine', () => {
  it('matches CCS2 fast charging and caps power by the car', () => {
    const c = compatibility(modelY, st('a', 32, 34.8, [{ type: 'ccs2', count: 2, kw: 300 }]));
    expect(c).toMatchObject({ level: 'compatible', dc: true, kw: 170 });
  });
  it('flags Tesla network sites for other brands instead of promising access', () => {
    const c = compatibility(ioniq, st('t', 32, 34.8, [{ type: 'ccs2', count: 8, kw: 250 }], { operator: 'Tesla' }));
    expect(c.level).toBe('conditional');
    expect(compatibility(modelY, st('t', 32, 34.8, [{ type: 'ccs2', count: 8, kw: 250 }], { operator: 'Tesla' })).level).toBe('compatible');
  });
  it('reports limited power when the station is far below the car’s limit', () => {
    expect(compatibility(modelY, st('l', 32, 34.8, [{ type: 'ccs2', count: 1, kw: 50 }])).level).toBe('limited');
    expect(compatibility(ioniq, st('l2', 32, 34.8, [{ type: 'type2', count: 1, kw: 7 }])).level).toBe('limited');
    expect(compatibility(ioniq, st('p', 32, 34.8, [{ type: 'ccs2', count: 1, kw: 150 }], { access: 'customers' })).level).toBe('conditional');
  });
  it('never calls unknown or mismatched connectors compatible', () => {
    expect(compatibility(modelY, st('u', 32, 34.8, [])).level).toBe('unknown');
    expect(compatibility(modelY, st('c', 32, 34.8, [{ type: 'chademo', count: 1, kw: 50 }])).level).toBe('incompatible');
  });
  it('uses AC on Type 2 within the car limit and reminds to bring a cable', () => {
    const c = compatibility(ioniq, st('ac', 32, 34.8, [{ type: 'type2', count: 2, kw: 22 }]));
    expect(c).toMatchObject({ level: 'compatible', dc: false, kw: 11 });
    expect(c.reasons.join(' ')).toMatch(/own cable/);
  });
});

describe('charging, energy and range', () => {
  it('estimates AC and DC times with the taper above 80%', () => {
    const ac = estimateCharge(ioniq, 11, false, 20, 80, DEFAULT_PRICES);
    expect(ac.kwh).toBeCloseTo(44.4, 1);
    expect(ac.minutes).toBe(Math.round((44.4 / 9.9) * 60));
    const dc80 = estimateCharge(ioniq, 220, true, 10, 80, DEFAULT_PRICES);
    const dc100 = estimateCharge(ioniq, 220, true, 10, 100, DEFAULT_PRICES);
    expect(dc100.minutes - dc80.minutes).toBeGreaterThan(dc80.minutes * 0.3);
    expect(estimateCharge(ioniq, 220, true, 10, 80, DEFAULT_PRICES, 1.9).priceSource).toBe('station');
  });
  it('raises consumption with speed, heat with A/C and sporty driving', () => {
    const base = wltpKwh100(modelY);
    const ref = consumption(base, { ...DEFAULT_CONDITIONS, speedKmh: 80, tempC: 20 }).kwh100;
    expect(consumption(base, { ...DEFAULT_CONDITIONS, speedKmh: 120, tempC: 20 }).kwh100).toBeGreaterThan(ref);
    expect(consumption(base, { ...DEFAULT_CONDITIONS, speedKmh: 80, tempC: 40 }).kwh100).toBeGreaterThan(ref);
    expect(consumption(base, { ...DEFAULT_CONDITIONS, speedKmh: 80, tempC: 20, style: 'sporty' }).kwh100).toBeGreaterThan(ref);
    expect(Math.abs(rangeKm(modelY, 100) - modelY.wltpKm)).toBeLessThanOrEqual(2);
  });
  it('keeps every catalogue entry to one exact year and version', () => {
    const keys = VEHICLES.map((v) => `${v.brand}|${v.model}|${v.version}|${v.year}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const v of VEHICLES) expect(v.batteryKwh / v.wltpKm * 100).toBeGreaterThan(10);
  });
});

describe('Find my charger', () => {
  const near = [
    st('slow-close', 32.086, 34.782, [{ type: 'type2', count: 2, kw: 22 }]),
    st('fast-far', 32.12, 34.8, [{ type: 'ccs2', count: 4, kw: 150 }], { pricePerKwh: 2.1 }),
    st('wrong', 32.0855, 34.7819, [{ type: 'chademo', count: 1, kw: 50 }]),
    st('unknown-power', 32.09, 34.79, [{ type: 'ccs2', count: 1 }]),
  ];
  it('never recommends an incompatible station, even the closest', () => {
    for (const mode of ['nearest', 'fastest', 'cheapest', 'best'] as const) expect(findChargers(modelY, 50, TA, near, mode).map((c) => c.station.id)).not.toContain('wrong');
  });
  it('ranks by mode and explains each pick', () => {
    expect(findChargers(modelY, 50, TA, near, 'nearest')[0]!.station.id).toBe('slow-close');
    expect(findChargers(modelY, 50, TA, near, 'fastest')[0]!.station.id).toBe('fast-far');
    expect(findChargers(modelY, 50, TA, near, 'cheapest').map((c) => c.station.id)).toEqual(['fast-far']);
    expect(findChargers(modelY, 50, TA, near, 'best')[0]!.why.join(' ')).toMatch(/Availability unknown/);
  });
  it('keeps a 10% reserve on arrival and returns nothing when no station is safely reachable', () => {
    const far = st('far', 32.5, 34.9, [{ type: 'ccs2', count: 2, kw: 150 }]);
    const res = findChargers(modelY, 20, TA, [...near, far], 'nearest');
    expect(res.map((c) => c.station.id)).toContain('slow-close');
    expect(res.map((c) => c.station.id)).not.toContain('far');
    for (const c of res) expect(c.arrivalSoc).toBeGreaterThanOrEqual(10);
    expect(findChargers(modelY, 5, TA, near, 'best')).toEqual([]);
  });
  it('gives charge time, cost and usable power for each pick and uses road distances when known', () => {
    const road = new Map([['fast-far', { km: 7.2, minutes: 14 }]]);
    const c = findChargers(modelY, 50, TA, near, 'fastest', 8, DEFAULT_PRICES, road)[0]!;
    expect(c).toMatchObject({ km: 7.2, minutes: 14, road: true });
    expect(c.compat.kw).toBe(150);
    expect(c.chargeMinutes).toBeGreaterThan(0);
    expect(c.chargeCost).toBeGreaterThan(0);
  });
});

describe('route planner', () => {
  const route = straightRoute(JLM, EILAT);
  const line = (f: number) => ({ lat: JLM.lat + (EILAT.lat - JLM.lat) * f, lon: JLM.lon + (EILAT.lon - JLM.lon) * f });
  const corridor = [0.25, 0.45, 0.6, 0.75].map((f, i) => st(`r${i}`, line(f).lat, line(f).lon, [{ type: 'ccs2', count: 2, kw: 120 }]));
  it('finds stations along the route in order', () => {
    const along = stationsAlong(route, [...corridor, st('off', 33, 35.5, [{ type: 'ccs2', count: 1, kw: 50 }])]);
    expect(along.map((a) => a.station.id)).toEqual(['r0', 'r1', 'r2', 'r3']);
    expect(haversineKm(JLM, EILAT)).toBeGreaterThan(240);
  });
  it('plans stops that keep the reserve and reach the arrival target', () => {
    const p = planTrip(modelY, route, corridor, 60, 15, { ...DEFAULT_CONDITIONS, tempC: 30 }, DEFAULT_PRICES);
    expect(p.ok).toBe(true);
    expect(p.stops.length).toBeGreaterThan(0);
    for (const s of p.stops) {
      expect(s.arriveSoc).toBeGreaterThanOrEqual(10);
      expect(s.leaveSoc).toBeLessThanOrEqual(80);
    }
    expect(p.arrivalSoc).toBeGreaterThanOrEqual(15);
  });
  it('accounts for altitude and returns a battery profile', () => {
    const flat = planTrip(modelY, route, corridor, 90, 15, DEFAULT_CONDITIONS, DEFAULT_PRICES);
    const down = planTrip(modelY, route, corridor, 90, 15, DEFAULT_CONDITIONS, DEFAULT_PRICES, 10, EILAT.elevationM - JLM.elevationM);
    expect(down.energyKwh).toBeLessThan(flat.energyKwh);
    expect(down.profile[0]).toEqual({ km: 0, soc: 90 });
    expect(Math.abs(down.profile.at(-1)!.km - down.km)).toBeLessThan(1);
  });
  it('refuses to promise a trip without reachable compatible chargers', () => {
    const p = planTrip(modelY, route, [], 30, 15, DEFAULT_CONDITIONS, DEFAULT_PRICES);
    expect(p.ok).toBe(false);
    expect(p.notes[0]).toMatch(/cannot be planned safely/);
  });
});

describe('home charging and care', () => {
  it('recommends the smallest sufficient power, never above car or supply', () => {
    const a = adviseHome({ vehicle: ioniq, housing: 'garden', dailyKm: 40, hours: 10, supply: 'single' });
    expect(a.targetKw).toBeLessThanOrEqual(7.4);
    expect(a.notes.join(' ')).toMatch(/licensed electrician/);
    const big = adviseHome({ vehicle: ioniq, housing: 'garage', dailyKm: 250, hours: 3, supply: 'three' });
    expect(big.targetKw).toBe(11);
    const shared = adviseHome({ vehicle: ioniq, housing: 'apartment', dailyKm: 40, hours: 10, supply: 'unknown' });
    expect(shared.picks[0]!.charger.loadManagement && shared.picks[0]!.charger.rfid).toBe(true);
  });
  it('turns entered dates and odometer into reminders', () => {
    const today = new Date('2026-12-01');
    const s = careStatus(today, 30000, { 'cabin-filter': { date: '2025-11-01' }, tyres: { km: 21000 }, wipers: { date: '2026-10-01' } });
    expect(s.find((x) => x.item.id === 'cabin-filter')!.state).toBe('due');
    expect(s.find((x) => x.item.id === 'tyres')!.state).toBe('soon');
    expect(s.find((x) => x.item.id === 'wipers')!.state).toBe('ok');
    expect(s.find((x) => x.item.id === 'hv-battery')!.state).toBe('manual');
  });
  it('adapts battery advice to chemistry without a universal 80% rule', () => {
    const lfp = batteryGuides(modelY).find((g) => g.id === 'daily')!.body;
    const nmc = batteryGuides(ioniq).find((g) => g.id === 'daily')!.body;
    expect(lfp).toMatch(/LFP/);
    expect(nmc).toMatch(/NMC/);
    expect(lfp + nmc).toMatch(/no universal 80% rule/);
  });
});

describe('Volt AI (local mode)', () => {
  const ctx = { vehicle: modelY, socPct: 40, stations: [st('x', 32.09, 34.79, [{ type: 'ccs2', count: 2, kw: 150 }])], prices: DEFAULT_PRICES, here: TA };
  it('answers the main questions from VoltRoute data', () => {
    expect(ask('I have 12% battery, where can I charge?', ctx).intent).toBe('find');
    expect(ask('Which charger is compatible with my Tesla?', ctx).intent).toBe('compat');
    expect(ask('Which charger should I buy for my garden?', ctx).intent).toBe('home');
    expect(ask('How do I plan a trip to Eilat?', ctx).intent).toBe('trip');
    expect(ask('Why is my charging slow?', ctx).intent).toBe('slow');
    expect(ask('How does fast charging work?', ctx).intent).toBe('fast');
    expect(ask('Comment fonctionne la recharge rapide ?', ctx).intent).toBe('fast');
    expect(ask('How do I use the 3D film and the launch demo?', ctx).links?.map((l) => l.to)).toEqual(['/', '/anatomy']);
  });
  it('understands the French questions', () => {
    expect(ask('Où trouver une borne compatible près de moi ?', ctx).intent).toBe('find');
    expect(ask('Quelle borne acheter ?', ctx).intent).toBe('home');
    expect(ask('Puis-je atteindre Eilat ?', ctx).intent).toBe('trip');
    expect(ask('Pourquoi ma batterie se vide rapidement ?', ctx).intent).toBe('consumption');
    expect(ask('Comment améliorer mon autonomie ?', ctx).intent).toBe('range');
    expect(ask('Comment protéger ma batterie en été ?', ctx).intent).toBe('heat');
    expect(ask('Où placer une borne dans mon jardin ?', ctx).intent).toBe('placement');
    expect(ask('Quand entretenir ma voiture ?', ctx).intent).toBe('care');
  });
  it('asks for a car when needed and puts safety first', () => {
    expect(ask('where can I charge? 20%', { ...ctx, vehicle: undefined }).intent).toBe('need-vehicle');
    const s = ask('There is smoke coming from the car', ctx);
    expect(s.intent).toBe('safety');
    expect(s.text.join(' ')).toMatch(/cannot assess a fault/);
  });
});
