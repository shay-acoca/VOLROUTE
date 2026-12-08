import { HOME_CHARGERS, type HomeCharger, type Housing } from '../data/chargers';
import { type Vehicle, wltpKwh100 } from '../data/vehicles';

/* ------------------------------------------------- home charger advice */

export interface HomeNeeds {
  vehicle: Vehicle;
  housing: Housing;
  dailyKm: number;
  /** hours the car is parked at home and can charge */
  hours: number;
  supply: 'single' | 'three' | 'unknown';
  budgetIls?: number;
}

export interface HomeAdvice {
  targetKw: number;
  dailyKwh: number;
  hoursNeeded: number;
  picks: { charger: HomeCharger; reasons: string[]; score: number }[];
  notes: string[];
}

const OUTDOOR: Housing[] = ['house', 'garden', 'courtyard', 'outdoor-parking', 'villa'];
const SHARED: Housing[] = ['apartment', 'underground-parking', 'business'];

/** Smallest power that covers the daily need in the parked hours, capped by car and supply. Never "most powerful". */
export function adviseHome(n: HomeNeeds): HomeAdvice {
  const dailyKwh = Math.round(((n.dailyKm * wltpKwh100(n.vehicle)) / 100) * 1.1 * 10) / 10;
  const supplyCap = n.supply === 'three' ? 22 : 7.4;
  const levels = [3.7, 7.4, 11, 22].filter((k) => k <= Math.min(supplyCap, n.vehicle.acKw === 22 ? 22 : Math.max(7.4, n.vehicle.acKw)));
  const needKw = dailyKwh / Math.max(1, n.hours) / 0.9;
  const targetKw = levels.find((k) => k >= needKw) ?? levels[levels.length - 1] ?? 7.4;
  const usable = Math.min(targetKw, n.vehicle.acKw);
  const hoursNeeded = Math.round((dailyKwh / (usable * 0.9)) * 10) / 10;
  const notes = [
    `Daily need about ${dailyKwh} kWh for ${n.dailyKm} km (WLTP-based, +10% losses).`,
    n.supply === 'unknown' ? 'Supply type unknown: single-phase assumed (up to 7.4 kW). An electrician confirms what your installation allows.' : `${n.supply === 'three' ? 'Three-phase' : 'Single-phase'} supply.`,
    `Your car accepts up to ${n.vehicle.acKw} kW AC; a stronger charger would not charge it faster.`,
    'Installation must be designed and done by a licensed electrician. This is not a technical validation.',
  ];
  if (n.budgetIls) notes.push('No home charger price has been verified with an Israeli retailer yet, so the budget is not used to filter.');
  const picks = HOME_CHARGERS.map((c) => {
    const reasons: string[] = [];
    let score = 50;
    if (OUTDOOR.includes(n.housing)) {
      const ipN = Number(c.ip.slice(2, 4));
      if (ipN >= 55) { score += 12; reasons.push(`${c.ip}: suited to outdoor installation.`); } else { score += 4; reasons.push(`${c.ip}: outdoor use with a sheltered position.`); }
      if (n.housing === 'outdoor-parking' && c.mount === 'wall or pedestal') { score += 6; reasons.push('Pedestal option for a parking space.'); }
    }
    if (SHARED.includes(n.housing)) {
      if (c.loadManagement) { score += 10; reasons.push('Load management for a shared supply.'); }
      if (c.rfid) { score += 8; reasons.push('RFID access control for shared parking.'); }
    }
    if (c.wifi) { score += 4; reasons.push('Wi-Fi: schedule charging for off-peak hours.'); }
    if (c.connector.includes('tethered')) { score += 3; reasons.push('Tethered cable available: nothing to carry.'); }
    if (n.vehicle.network === 'tesla' && c.brand === 'Tesla') { score += 5; reasons.push('Same ecosystem as your car (app integration).'); }
    reasons.unshift(`Up to ${n.supply === 'three' ? c.threePhaseKw : c.singlePhaseKw} kW on your supply; ${targetKw} kW is enough for you.`);
    return { charger: c, reasons, score };
  }).sort((a, b) => b.score - a.score);
  return { targetKw, dailyKwh, hoursNeeded, picks, notes };
}

/* ----------------------------------------------------------- maintenance */

/** Routine care (owner), recommended inspection (workshop), professional intervention only. */
export type CareKind = 'routine' | 'inspection' | 'professional';

export interface CareItem {
  id: string;
  title: string;
  kind: CareKind;
  /** component on the interactive schematic */
  part: string;
  everyMonths?: number;
  everyKm?: number;
  what: string;
}

/** Typical intervals for electric cars. The manufacturer's schedule for your model always wins. */
export const CARE: CareItem[] = [
  { id: 'tyre-pressure', title: 'Tyre pressure', kind: 'routine', part: 'tyres', everyMonths: 1, what: 'Check cold pressures against the door-pillar label. EVs are heavy: low pressure costs range and wears tyres.' },
  { id: 'tyres', title: 'Tyres (wear and rotation)', kind: 'routine', part: 'tyres', everyKm: 10000, what: 'Instant torque wears tyres faster. Rotate if your manual recommends it; replace at the legal tread limit or earlier.' },
  { id: 'brakes', title: 'Brakes', kind: 'inspection', part: 'brakes', everyMonths: 12, what: 'Regeneration means pads are used less and can corrode. Have them cleaned and inspected; brake fluid is replaced on the manufacturer’s schedule.' },
  { id: 'suspension', title: 'Suspension and steering', kind: 'inspection', part: 'suspension', everyMonths: 12, what: 'Inspected with the annual check, given the battery weight.' },
  { id: 'ac', title: 'Air conditioning', kind: 'inspection', part: 'ac', everyMonths: 24, what: 'In EVs the A/C circuit often also cools the battery. Service by a qualified technician.' },
  { id: 'hv-battery', title: 'High-voltage battery', kind: 'professional', part: 'hv-battery', what: 'No owner maintenance. Any warning light, smell, swelling or fluid: stop safely and call roadside assistance or the manufacturer. Never open or work on it.' },
  { id: '12v', title: '12 V battery', kind: 'routine', part: '12v', everyMonths: 12, what: 'Powers the computers and locks. Watch for warnings; have it tested if the car is slow to wake.' },
  { id: 'coolant', title: 'Cooling system', kind: 'professional', part: 'cooling', what: 'Battery and motor coolant are checked and replaced only on the manufacturer’s schedule, by a service centre.' },
  { id: 'wipers', title: 'Wipers and washer fluid', kind: 'routine', part: 'wipers', everyMonths: 12, what: 'Israeli sun hardens rubber: replace yearly or when they streak.' },
  { id: 'cabin-filter', title: 'Cabin filter', kind: 'routine', part: 'cabin-filter', everyMonths: 12, what: 'Dust and khamsin days clog it faster. Replace yearly or as the manual says.' },
  { id: 'charge-port', title: 'Charging port', kind: 'routine', part: 'charge-port', everyMonths: 3, what: 'Look for dirt, sand or damaged pins. Keep the cover closed. Damaged pins: do not charge, have it inspected.' },
  { id: 'motor', title: 'Electric motor and reducer', kind: 'inspection', part: 'motor', everyMonths: 24, what: 'Almost no wear parts. Some manufacturers schedule a reducer-oil change; noises or vibrations are checked by a service centre.' },
  { id: 'electronics', title: 'Electronics and lights', kind: 'professional', part: 'electronics', what: 'Inverter, onboard charger and high-voltage wiring (orange cables) are not owner-serviceable. Warning messages go to a qualified technician.' },
  { id: 'software', title: 'Software updates', kind: 'routine', part: 'software', everyMonths: 1, what: 'Install official updates: they can change charging and efficiency behaviour.' },
];

export interface CareStatus {
  item: CareItem;
  state: 'ok' | 'soon' | 'due' | 'unknown' | 'manual';
  detail: string;
}

/** Status from what the owner entered: last date and/or odometer at last service. */
export function careStatus(today: Date, odometerKm: number | undefined, log: Record<string, { date?: string; km?: number }>): CareStatus[] {
  return CARE.map((item) => {
    if (!item.everyMonths && !item.everyKm) return { item, state: 'manual', detail: 'Manufacturer schedule' };
    const last = log[item.id];
    if (!last?.date && last?.km === undefined) return { item, state: 'unknown', detail: 'Enter the last date to get a reminder' };
    let ratio = 0;
    const parts: string[] = [];
    if (item.everyMonths && last.date) {
      const months = (today.getTime() - new Date(last.date).getTime()) / (30.44 * 864e5);
      ratio = Math.max(ratio, months / item.everyMonths);
      { const m = Math.max(0, Math.round(item.everyMonths - months)); parts.push(`${m} month${m === 1 ? "" : "s"} left`); }
    }
    if (item.everyKm && last.km !== undefined && odometerKm !== undefined) {
      const used = odometerKm - last.km;
      ratio = Math.max(ratio, used / item.everyKm);
      parts.push(`${Math.max(0, item.everyKm - used).toLocaleString('en')} km left`);
    }
    const state = ratio >= 1 ? 'due' : ratio >= 0.85 ? 'soon' : 'ok';
    return { item, state, detail: state === 'due' ? 'Due now' : parts.join(' · ') };
  });
}

/* --------------------------------------------------------- battery guides */

export function batteryGuides(v?: Vehicle) {
  const lfp = v?.chemistry === 'LFP';
  const chem = v ? `${v.brand} ${v.model} ${v.version} uses an ${v.chemistry} battery.` : 'Select your car to adapt these guides.';
  return [
    { id: 'daily', title: 'Daily charging', body: `${chem} ${lfp ? 'Many manufacturers allow, or recommend, regular charging of LFP batteries to 100% (Tesla, for example, asks owners of LFP cars to charge to 100% at least once a week) so the car can calibrate its estimate.' : 'For NMC batteries, most manufacturers suggest a daily limit below 100% and a full charge only before long trips.'} Always follow your owner’s manual: there is no universal 80% rule.` },
    { id: 'long-trip', title: 'Preparing a long trip', body: 'Charge to the level your manual recommends for trips, shortly before leaving. Plan the stops with a margin, set navigation to the charger so the car can precondition, and keep 10–20% on arrival.' },
    { id: 'fast', title: 'When to use fast charging', body: 'DC fast charging is made for trips. Frequent use is supported by modern cars but heats the battery more; when you can, charge on AC at home and use DC on the road.' },
    { id: 'heat', title: 'Israeli summer heat', body: 'Park in shade or underground, avoid leaving the car at a very high charge in the sun for days, and let the car cool the battery (keep it plugged in if it does so). Expect higher consumption with the A/C on.' },
    { id: 'precondition', title: 'Preconditioning', body: 'Navigating to a fast charger lets many cars warm or cool the battery to the best charging temperature. Cabin preconditioning while plugged in uses grid energy instead of the battery.' },
    { id: 'waste', title: 'Avoiding wasted energy', body: 'Correct tyre pressure, steady speed (drag grows quickly above 100 km/h), less roof-box time, and pre-cooling the cabin while plugged in.' },
    { id: 'parking', title: 'Long parking', body: `Leave the battery at a moderate level, as your manual specifies for storage${lfp ? ' (LFP cars may give different advice)' : ''}, disable features that keep the car awake, and check the 12 V battery.` },
    { id: 'soh', title: 'SOC and SOH', body: 'SOC is the charge level you see on the screen. SOH is the battery’s state of health compared with new; it only comes from the car’s diagnostics or a certified test. VoltRoute never estimates or invents a SOH.' },
  ];
}
