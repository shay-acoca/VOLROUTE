/** City centres used for quick search and the route planner (approximate centre points). */
export interface City {
  id: string;
  en: string;
  he: string;
  lat: number;
  lon: number;
  /** approximate elevation of the city centre, metres */
  elevationM: number;
}

export const CITIES: City[] = [
  { id: 'jerusalem', en: 'Jerusalem', he: 'ירושלים', lat: 31.7683, lon: 35.2137, elevationM: 780 },
  { id: 'tel-aviv', en: 'Tel Aviv', he: 'תל אביב', lat: 32.0853, lon: 34.7818, elevationM: 20 },
  { id: 'haifa', en: 'Haifa', he: 'חיפה', lat: 32.794, lon: 34.9896, elevationM: 100 },
  { id: 'herzliya', en: 'Herzliya', he: 'הרצליה', lat: 32.1624, lon: 34.8447, elevationM: 40 },
  { id: 'netanya', en: 'Netanya', he: 'נתניה', lat: 32.3215, lon: 34.8532, elevationM: 30 },
  { id: 'ashdod', en: 'Ashdod', he: 'אשדוד', lat: 31.8044, lon: 34.6553, elevationM: 30 },
  { id: 'ashkelon', en: 'Ashkelon', he: 'אשקלון', lat: 31.6688, lon: 34.5743, elevationM: 30 },
  { id: 'beer-sheva', en: 'Beer Sheva', he: 'באר שבע', lat: 31.2518, lon: 34.7913, elevationM: 260 },
  { id: 'eilat', en: 'Eilat', he: 'אילת', lat: 29.5577, lon: 34.9519, elevationM: 10 },
  { id: 'modiin', en: "Modi'in", he: 'מודיעין', lat: 31.898, lon: 35.0104, elevationM: 280 },
  { id: 'ramat-gan', en: 'Ramat Gan', he: 'רמת גן', lat: 32.0684, lon: 34.8248, elevationM: 50 },
  { id: 'petah-tikva', en: 'Petah Tikva', he: 'פתח תקווה', lat: 32.084, lon: 34.8878, elevationM: 50 },
  { id: 'rishon', en: 'Rishon LeZion', he: 'ראשון לציון', lat: 31.973, lon: 34.7925, elevationM: 40 },
  { id: 'holon', en: 'Holon', he: 'חולון', lat: 32.0158, lon: 34.7874, elevationM: 30 },
  { id: 'rehovot', en: 'Rehovot', he: 'רחובות', lat: 31.8928, lon: 34.8113, elevationM: 50 },
  { id: 'kfar-saba', en: 'Kfar Saba', he: 'כפר סבא', lat: 32.175, lon: 34.907, elevationM: 50 },
  { id: 'raanana', en: "Ra'anana", he: 'רעננה', lat: 32.1848, lon: 34.8713, elevationM: 50 },
  { id: 'hadera', en: 'Hadera', he: 'חדרה', lat: 32.434, lon: 34.9196, elevationM: 20 },
  { id: 'nazareth', en: 'Nazareth', he: 'נצרת', lat: 32.6996, lon: 35.3035, elevationM: 350 },
  { id: 'tiberias', en: 'Tiberias', he: 'טבריה', lat: 32.7922, lon: 35.5312, elevationM: -200 },
  { id: 'afula', en: 'Afula', he: 'עפולה', lat: 32.6078, lon: 35.2897, elevationM: 60 },
  { id: 'karmiel', en: 'Karmiel', he: 'כרמיאל', lat: 32.9171, lon: 35.2953, elevationM: 260 },
  { id: 'nahariya', en: 'Nahariya', he: 'נהריה', lat: 33.0059, lon: 35.0941, elevationM: 20 },
  { id: 'dimona', en: 'Dimona', he: 'דימונה', lat: 31.07, lon: 35.03, elevationM: 550 },
  { id: 'mitzpe-ramon', en: 'Mitzpe Ramon', he: 'מצפה רמון', lat: 30.61, lon: 34.801, elevationM: 860 },
];

export const cityById = (id: string) => CITIES.find((c) => c.id === id);

/** Israel bounding box, for map bounds and address search */
export const ISRAEL_BBOX: [number, number, number, number] = [34.2, 29.45, 35.95, 33.35];
