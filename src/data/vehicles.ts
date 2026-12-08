import type { Connector } from '../lib/osm';

export type Chemistry = 'LFP' | 'NMC';

export interface Vehicle {
  id: string;
  /** groups versions of one model (photo, filters) */
  modelId: string;
  brand: string;
  model: string;
  /** exact version: one entry per version and sales period, never mixed */
  version: string;
  /** European order period of this exact version */
  period: string;
  year: number;
  /** usable battery energy, kWh */
  batteryKwh: number;
  /** WLTP combined range, km */
  wltpKm: number;
  /** WLTP rated consumption incl. charging losses, Wh/km */
  ratedWhKm: number;
  acKw: number;
  dcKw: number;
  /** EV Database fast-charge time 10→80 %, minutes */
  dc1080Min: number;
  dcConnector: Extract<Connector, 'ccs2' | 'chademo' | 'gbt'>;
  chemistry: Chemistry;
  /** charging network that gives this car native access (e.g. Tesla Superchargers) */
  network?: 'tesla';
  /** EV Database page (id/slug) every figure was checked against */
  evdb: string;
  checked: string;
}

const CHECKED = '2026-12-08';
const v = (x: Omit<Vehicle, 'dcConnector' | 'checked'>): Vehicle => ({ dcConnector: 'ccs2', checked: CHECKED, ...x });

/**
 * European-specification figures, each checked against its EV Database entry on 2026-12-08
 * (usable battery, WLTP range and rated consumption, AC and DC power, 10→80 % time).
 * Israeli-market versions can differ: the version name and period identify exactly what is listed.
 */
export const VEHICLES: Vehicle[] = [
  v({ id: 'tesla-model-y-rwd-2022', modelId: 'tesla-model-y', brand: 'Tesla', model: 'Model Y', version: 'RWD (CATL LFP)', period: 'Nov 2022 – Jan 2025', year: 2023, batteryKwh: 57, wltpKm: 455, ratedWhKm: 148, acKw: 11, dcKw: 170, dc1080Min: 23, chemistry: 'LFP', network: 'tesla', evdb: '1743/Tesla-Model-Y-RWD' }),
  v({ id: 'tesla-model-y-lr-2022', modelId: 'tesla-model-y', brand: 'Tesla', model: 'Model Y', version: 'Long Range AWD', period: 'Feb 2022 – Feb 2025', year: 2023, batteryKwh: 75, wltpKm: 542, ratedWhKm: 169, acKw: 11, dcKw: 250, dc1080Min: 27, chemistry: 'NMC', network: 'tesla', evdb: '1619/Tesla-Model-Y-Long-Range-AWD' }),
  v({ id: 'tesla-model-y-rwd-juniper-2025', modelId: 'tesla-model-y', brand: 'Tesla', model: 'Model Y', version: 'RWD (Juniper)', period: 'Feb 2025 – Dec 2025', year: 2025, batteryKwh: 60, wltpKm: 500, ratedWhKm: 139, acKw: 11, dcKw: 175, dc1080Min: 24, chemistry: 'LFP', network: 'tesla', evdb: '3103/Tesla-Model-Y-RWD' }),
  v({ id: 'tesla-model-3-rwd-highland', modelId: 'tesla-model-3', brand: 'Tesla', model: 'Model 3', version: 'RWD (Highland, CATL LFP)', period: 'Sep 2023 – May 2025', year: 2024, batteryKwh: 57, wltpKm: 513, ratedWhKm: 132, acKw: 11, dcKw: 170, dc1080Min: 23, chemistry: 'LFP', network: 'tesla', evdb: '1991/Tesla-Model-3-RWD' }),
  v({ id: 'tesla-model-3-lr-highland', modelId: 'tesla-model-3', brand: 'Tesla', model: 'Model 3', version: 'Long Range AWD (Highland)', period: 'Sep 2023 – Oct 2025', year: 2024, batteryKwh: 75, wltpKm: 678, ratedWhKm: 140, acKw: 11, dcKw: 250, dc1080Min: 27, chemistry: 'NMC', network: 'tesla', evdb: '1992/Tesla-Model-3-Long-Range-AWD' }),
  v({ id: 'byd-atto3-my23', modelId: 'byd-atto-3', brand: 'BYD', model: 'Atto 3', version: '60.5 kWh (MY23-24)', period: 'Aug 2022 – Apr 2025', year: 2023, batteryKwh: 60.5, wltpKm: 420, ratedWhKm: 156, acKw: 11, dcKw: 89, dc1080Min: 38, chemistry: 'LFP', evdb: '1782/BYD-ATTO-3' }),
  v({ id: 'byd-dolphin-my24', modelId: 'byd-dolphin', brand: 'BYD', model: 'Dolphin', version: '60.4 kWh (MY24)', period: 'Jul 2023 – Aug 2025', year: 2024, batteryKwh: 60.5, wltpKm: 427, ratedWhKm: 159, acKw: 11, dcKw: 88, dc1080Min: 41, chemistry: 'LFP', evdb: '1919/BYD-DOLPHIN-604-kWh' }),
  v({ id: 'byd-seal-rwd-my23', modelId: 'byd-seal', brand: 'BYD', model: 'Seal', version: '82.5 kWh RWD Design (MY23-25)', period: 'Sep 2023 – May 2026', year: 2024, batteryKwh: 82.5, wltpKm: 570, ratedWhKm: 166, acKw: 11, dcKw: 150, dc1080Min: 36, chemistry: 'LFP', evdb: '2001/BYD-SEAL-825-kWh-RWD-Design' }),
  v({ id: 'byd-sealion7-rwd', modelId: 'byd-sealion-7', brand: 'BYD', model: 'Sealion 7', version: '82.5 kWh RWD Comfort', period: 'Since Dec 2024', year: 2025, batteryKwh: 82.5, wltpKm: 482, ratedWhKm: 199, acKw: 11, dcKw: 150, dc1080Min: 32, chemistry: 'LFP', evdb: '3070/BYD-SEALION-7-825-kWh-RWD-Comfort' }),
  v({ id: 'hyundai-ioniq5-lr-2wd-my22', modelId: 'hyundai-ioniq-5', brand: 'Hyundai', model: 'IONIQ 5', version: 'Long Range 2WD 77.4 kWh (MY22)', period: 'Apr 2022 – Aug 2024', year: 2022, batteryKwh: 74, wltpKm: 507, ratedWhKm: 170, acKw: 11, dcKw: 233, dc1080Min: 17, chemistry: 'NMC', evdb: '1662/Hyundai-IONIQ-5-Long-Range-2WD' }),
  v({ id: 'hyundai-ioniq6-lr-2wd', modelId: 'hyundai-ioniq-6', brand: 'Hyundai', model: 'IONIQ 6', version: 'Long Range 2WD (MY23-25)', period: 'Dec 2022 – Nov 2026', year: 2023, batteryKwh: 74, wltpKm: 614, ratedWhKm: 143, acKw: 11, dcKw: 233, dc1080Min: 17, chemistry: 'NMC', evdb: '1718/Hyundai-IONIQ-6-Long-Range-2WD' }),
  v({ id: 'kia-ev3-lr-my25', modelId: 'kia-ev3', brand: 'Kia', model: 'EV3', version: 'Long Range (MY25-26)', period: 'Jul 2024 – Oct 2026', year: 2025, batteryKwh: 78, wltpKm: 605, ratedWhKm: 149, acKw: 11, dcKw: 135, dc1080Min: 33, chemistry: 'NMC', evdb: '2212/Kia-EV3-Long-Range' }),
  v({ id: 'kia-ev6-lr-2wd', modelId: 'kia-ev6', brand: 'Kia', model: 'EV6', version: 'Long Range 2WD', period: 'Oct 2021 – Nov 2024', year: 2022, batteryKwh: 74, wltpKm: 528, ratedWhKm: 165, acKw: 11, dcKw: 233, dc1080Min: 17, chemistry: 'NMC', evdb: '1481/Kia-EV6-Long-Range-2WD' }),
  v({ id: 'kia-ev9-998-awd', modelId: 'kia-ev9', brand: 'Kia', model: 'EV9', version: '99.8 kWh AWD (MY24-27)', period: 'Since Sep 2023', year: 2024, batteryKwh: 96, wltpKm: 523, ratedWhKm: 217, acKw: 11, dcKw: 209, dc1080Min: 22, chemistry: 'NMC', evdb: '1835/Kia-EV9-998-kWh-AWD' }),
  v({ id: 'mg4-64-my22', modelId: 'mg-mg4', brand: 'MG', model: 'MG4 Electric', version: '64 kWh (MY22-25)', period: 'Oct 2022 – Feb 2026', year: 2023, batteryKwh: 61.7, wltpKm: 465, ratedWhKm: 157, acKw: 6.6, dcKw: 142, dc1080Min: 25, chemistry: 'NMC', evdb: '1708/MG-MG4-Electric-64-kWh' }),
  v({ id: 'volvo-ex30-sm-er', modelId: 'volvo-ex30', brand: 'Volvo', model: 'EX30', version: 'Single Motor Extended Range (MY24-26)', period: 'Jun 2023 – May 2026', year: 2024, batteryKwh: 65, wltpKm: 476, ratedWhKm: 170, acKw: 11, dcKw: 158, dc1080Min: 28, chemistry: 'NMC', evdb: '1910/Volvo-EX30-Single-Motor-ER' }),
  v({ id: 'polestar-2-lr-sm-my24', modelId: 'polestar-2', brand: 'Polestar', model: 'Polestar 2', version: 'Long Range Single Motor (MY24)', period: 'Jan 2023 – Sep 2024', year: 2024, batteryKwh: 79, wltpKm: 654, ratedWhKm: 149, acKw: 11, dcKw: 207, dc1080Min: 32, chemistry: 'NMC', evdb: '1818/Polestar-2-Long-Range-Single-Motor' }),
  v({ id: 'xpeng-g6-rwd-lr-my24', modelId: 'xpeng-g6', brand: 'XPeng', model: 'G6', version: 'RWD Long Range (MY24)', period: 'May 2024 – Dec 2025', year: 2024, batteryKwh: 87.5, wltpKm: 570, ratedWhKm: 175, acKw: 11, dcKw: 280, dc1080Min: 21, chemistry: 'NMC', evdb: '2182/XPENG-G6-RWD-Long-Range' }),
  v({ id: 'xpeng-g9-rwd-lr-my24', modelId: 'xpeng-g9', brand: 'XPeng', model: 'G9', version: 'RWD Long Range (MY24)', period: 'Feb 2023 – Aug 2025', year: 2024, batteryKwh: 93.1, wltpKm: 570, ratedWhKm: 194, acKw: 11, dcKw: 319, dc1080Min: 19, chemistry: 'NMC', evdb: '1825/XPENG-G9-RWD-Long-Range' }),
  v({ id: 'zeekr-x-lr-rwd-my24', modelId: 'zeekr-x', brand: 'Zeekr', model: 'X', version: 'Long Range RWD (MY24)', period: 'Oct 2023 – May 2025', year: 2024, batteryKwh: 65, wltpKm: 447, ratedWhKm: 163, acKw: 22, dcKw: 158, dc1080Min: 28, chemistry: 'NMC', evdb: '1936/Zeekr-X-Long-Range-RWD' }),
  v({ id: 'bmw-ix1-edrive20-my23', modelId: 'bmw-ix1', brand: 'BMW', model: 'iX1', version: 'eDrive20 (MY23-25)', period: 'Sep 2023 – Feb 2026', year: 2024, batteryKwh: 64.7, wltpKm: 475, ratedWhKm: 154, acKw: 11, dcKw: 128, dc1080Min: 33, chemistry: 'NMC', evdb: '1996/BMW-iX1-eDrive20' }),
  v({ id: 'vw-id4-pro-2022', modelId: 'vw-id4', brand: 'Volkswagen', model: 'ID.4', version: 'Pro 77 kWh', period: 'Feb 2022 – Nov 2023', year: 2022, batteryKwh: 77, wltpKm: 533, ratedWhKm: 145, acKw: 11, dcKw: 143, dc1080Min: 27, chemistry: 'NMC', evdb: '1627/Volkswagen-ID4-Pro' }),
];

export const vehicleById = (id?: string | null) => VEHICLES.find((x) => x.id === id);

/** Battery-side energy use from usable battery and WLTP range, kWh/100 km (used for range maths). */
export const wltpKwh100 = (x: Vehicle) => Math.round((x.batteryKwh / x.wltpKm) * 1000) / 10;

export const vehicleLabel = (x: Vehicle) => `${x.brand} ${x.model} ${x.version}`;

export const evdbUrl = (x: Vehicle) => `https://ev-database.org/car/${x.evdb}`;
