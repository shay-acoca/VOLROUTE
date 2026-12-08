/** Home chargers. Specs from manufacturer documentation; prices are not verified, so none are shown. */
export interface HomeCharger {
  id: string;
  brand: string;
  model: string;
  /** maximum power on single-phase and three-phase supply, kW */
  singlePhaseKw: number;
  threePhaseKw: number;
  connector: 'tethered Type 2' | 'Type 2 socket' | 'tethered or socket';
  mount: 'wall' | 'wall or pedestal';
  cableM?: number;
  ip: string;
  wifi: boolean;
  loadManagement: boolean;
  rfid: boolean;
  /** ILS, only when checked with an Israeli retailer */
  priceIls?: number;
  link: string;
  shape: 'wall' | 'slim' | 'pedestal';
}

export const HOME_CHARGERS: HomeCharger[] = [
  { id: 'tesla-wc3', brand: 'Tesla', model: 'Wall Connector (Gen 3)', singlePhaseKw: 7.4, threePhaseKw: 22, connector: 'tethered Type 2', mount: 'wall or pedestal', cableM: 7.3, ip: 'IP55', wifi: true, loadManagement: true, rfid: false, link: 'https://www.tesla.com/support/home-charging-installation', shape: 'slim' },
  { id: 'wallbox-pulsar-plus', brand: 'Wallbox', model: 'Pulsar Plus', singlePhaseKw: 7.4, threePhaseKw: 22, connector: 'tethered Type 2', mount: 'wall or pedestal', cableM: 5, ip: 'IP54', wifi: true, loadManagement: true, rfid: false, link: 'https://wallbox.com/', shape: 'wall' },
  { id: 'abb-terra-ac', brand: 'ABB', model: 'Terra AC wallbox', singlePhaseKw: 7.4, threePhaseKw: 22, connector: 'tethered or socket', mount: 'wall or pedestal', cableM: 5, ip: 'IP54', wifi: false, loadManagement: true, rfid: true, link: 'https://new.abb.com/ev-charging', shape: 'wall' },
  { id: 'schneider-evlink-pro-ac', brand: 'Schneider Electric', model: 'EVlink Pro AC', singlePhaseKw: 7.4, threePhaseKw: 22, connector: 'tethered or socket', mount: 'wall or pedestal', ip: 'IP54', wifi: false, loadManagement: true, rfid: true, link: 'https://www.se.com/ww/en/', shape: 'pedestal' },
  { id: 'autel-maxicharger-ac', brand: 'Autel', model: 'MaxiCharger AC Wallbox', singlePhaseKw: 7.4, threePhaseKw: 22, connector: 'tethered or socket', mount: 'wall or pedestal', cableM: 5, ip: 'IP65', wifi: true, loadManagement: true, rfid: true, link: 'https://autelenergy.com/', shape: 'wall' },
  { id: 'zaptec-go', brand: 'Zaptec', model: 'Go', singlePhaseKw: 7.4, threePhaseKw: 22, connector: 'Type 2 socket', mount: 'wall', ip: 'IP54', wifi: true, loadManagement: true, rfid: true, link: 'https://zaptec.com/', shape: 'slim' },
];

export type Housing = 'villa' | 'house' | 'garage' | 'garden' | 'courtyard' | 'outdoor-parking' | 'underground-parking' | 'apartment' | 'business';

export const HOUSING: { id: Housing; title: string; mount: string; pros: string[]; limits: string[] }[] = [
  { id: 'villa', title: 'Modern villa', mount: 'Wall or pedestal, indoor or outdoor', pros: ['Room for a pedestal or two wallboxes', 'Solar panels can feed the charger'], limits: ['Long cable runs cost more to install'] },
  { id: 'house', title: 'House', mount: 'Wall-mounted, outdoor', pros: ['Charger next to where the car sleeps', 'Off-peak scheduling with a smart unit'], limits: ['Outdoor-rated unit and protected cabling'] },
  { id: 'garage', title: 'Private garage', mount: 'Wall-mounted, indoor', pros: ['Protected from sun and rain', 'Usually a short cable run to the panel'], limits: ['Check the panel capacity with an electrician'] },
  { id: 'garden', title: 'Garden', mount: 'Wall or pedestal, outdoor', pros: ['Flexible placement'], limits: ['Outdoor-rated unit (IP54 or better) and buried or protected cabling', 'Direct summer sun heats the unit'] },
  { id: 'courtyard', title: 'Private courtyard', mount: 'Wall or pedestal, outdoor', pros: ['Close to the car, out of the street'], limits: ['Outdoor rating needed'] },
  { id: 'outdoor-parking', title: 'Outdoor parking space', mount: 'Pedestal, outdoor', pros: ['Pedestal mount possible'], limits: ['Outdoor rating, vandal resistance, RFID if accessible to others'] },
  { id: 'underground-parking', title: 'Underground parking', mount: 'Wall-mounted, indoor', pros: ['Shade protects unit and battery in summer'], limits: ['Building approval and fire-safety rules', 'Usually a shared supply with load management'] },
  { id: 'apartment', title: 'Apartment building', mount: 'Wall or pedestal in the shared car park', pros: ['A charger in your own space of the building parking'], limits: ['Building committee approval and the condominium rules that apply', 'Load management usually required', 'Metering to your own account'] },
  { id: 'business', title: 'Business', mount: 'Several units, wall or pedestal', pros: ['Employee and fleet charging'], limits: ['Billing, access control and load management'] },
];
