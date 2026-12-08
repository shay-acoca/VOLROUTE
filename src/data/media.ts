/**
 * Licensed photographs, loaded from Wikimedia Commons and Unsplash (never re-hosted).
 * Each one is credited where it is shown and on /credits.
 */
export interface Photo {
  src: string;
  alt: string;
  credit: string;
  licence: 'CC BY-SA 4.0' | 'CC BY 4.0' | 'CC BY-SA 3.0' | 'CC BY-SA 2.0' | 'CC BY 2.5' | 'CC0' | 'Unsplash License';
  source: string;
}

const C = 'https://upload.wikimedia.org/wikipedia/commons';
const commons = (path: string, file: string, alt: string, credit: string, licence: Photo['licence']): Photo => ({
  src: `${C}/thumb/${path}/${file}/1280px-${file}`,
  alt,
  credit,
  licence,
  source: `https://commons.wikimedia.org/wiki/File:${file}`,
});
const unsplash = (id: string, alt: string): Photo => ({ src: `https://images.unsplash.com/${id}?w=1600&q=75&auto=format&fit=crop`, alt, credit: 'Unsplash', licence: 'Unsplash License', source: 'https://unsplash.com/license' });

export const PHOTOS = {
  hero: unsplash('photo-1694889649834-91ff242d1763', 'A white Tesla parked in a dark, modern garage at night'),
  charging: unsplash('photo-1707758283052-f1e3a2d42333', 'An electric car plugged into a charging station at night'),
  plug: unsplash('photo-1704475336842-0ab3798abf0e', 'A hand plugging a charging cable into a white electric car'),
  myFront: commons('5/5e', '2023_Tesla_Model_Y_Long_Range_All-Wheel_Drive_in_Pearl_White_Multi-Coat%2C_front_right%2C_2024-09-25.jpg', 'Tesla Model Y Long Range, front three-quarter view', 'Elise240SX', 'CC BY-SA 4.0'),
  mySide: commons('b/bf', 'Tesla_Model_Y_passenger_side_view.jpg', 'Tesla Model Y, side profile', 'Daniel.Cardenas', 'CC BY-SA 4.0'),
  myRear: commons('8/84', '2023_Tesla_Model_Y_Long_Range_All-Wheel_Drive_in_Pearl_White_Multi-Coat%2C_rear_right%2C_2024-09-25.jpg', 'Tesla Model Y Long Range, rear three-quarter view', 'Elise240SX', 'CC BY-SA 4.0'),
  myInterior: commons('5/54', 'Tesla_Model_Y_2025_interior.jpg', 'Tesla Model Y (2025) interior and central screen', 'Ethan Llamas', 'CC BY-SA 4.0'),
  myDash: commons('4/4e', 'Tesla_Model_Y_Juniper_Long_Range_AWD_White_%2B_Black_03.jpg', 'Tesla Model Y (Juniper) dashboard and steering wheel', 'Ethan Llamas', 'CC BY-SA 4.0'),
  israelRoad: commons('a/a6', 'PikiWiki_Israel_10017_Transport_in_Israel.JPG', 'A tunnel on Highway 6 near the Ben Shemen interchange, Israel', 'Oren Peles (PikiWiki – Israel free image collection)', 'CC BY 2.5'),
  myPort: { src: `${C}/9/9f/Tesla-model-y-type-2-eu-connector-with-symbols.jpg`, alt: 'Tesla Model Y charge port (Type 2 / CCS2, European version)', credit: 'שרשר', licence: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:Tesla-model-y-type-2-eu-connector-with-symbols.jpg' } as Photo,
} satisfies Record<string, Photo>;

/** One photograph per model (the car pictured can be another version: see its alt text). */
export const CAR_PHOTOS: Record<string, Photo> = {
  'tesla-model-y': PHOTOS.myFront,
  'tesla-model-3': commons('3/3c', '2024_Tesla_Model_3_Highland_Performance_AWD.jpg', 'Tesla Model 3 Highland (Performance pictured)', 'Chanokchon', 'CC BY-SA 4.0'),
  'byd-atto-3': commons('7/78', 'BYD_Atto_3_1X7A6495.jpg', 'BYD Atto 3', 'Alexander Migl', 'CC BY-SA 4.0'),
  'byd-dolphin': commons('4/44', 'BYD_Dolphin_IAA_2023_1X7A0634.jpg', 'BYD Dolphin at IAA 2023', 'Alexander-93', 'CC BY-SA 4.0'),
  'byd-sealion-7': commons('0/08', 'BYD_Sealion_07_EV_DSC_8264.jpg', 'BYD Sealion 7 (Sealion 07 EV)', 'Alexander Migl', 'CC BY-SA 4.0'),
  'hyundai-ioniq-5': commons('c/c1', 'Hyundai_Ioniq_5_IAA_2021_1X7A0189.jpg', 'Hyundai IONIQ 5 at IAA 2021', 'Alexander Migl', 'CC BY-SA 4.0'),
  'hyundai-ioniq-6': commons('b/b5', 'Hyundai_Ioniq_6_1X7A7258.jpg', 'Hyundai IONIQ 6', 'Alexander-93', 'CC BY-SA 4.0'),
  'kia-ev3': commons('0/0f', 'Kia_EV3_GT-Line_Automesse_Ludwigsburg_2024_IMG_1674.jpg', 'Kia EV3 (GT-Line pictured)', 'Alexander-93', 'CC BY-SA 4.0'),
  'kia-ev6': commons('d/dc', 'Kia_EV6_GT_IMG_8171.jpg', 'Kia EV6 (GT pictured)', 'Alexander-93', 'CC BY-SA 4.0'),
  'kia-ev9': commons('e/e0', 'Kia_EV9_1X7A2472.jpg', 'Kia EV9', 'Alexander-93', 'CC BY-SA 4.0'),
  'mg-mg4': commons('4/4f', 'MG4_EV_Automesse_Ludwigsburg_2022_1X7A5920.jpg', 'MG4 Electric', 'Alexander Migl', 'CC BY-SA 4.0'),
  'volvo-ex30': commons('c/cc', 'Volvo_EX30_Auto_Zuerich_2023_1X7A0949.jpg', 'Volvo EX30', 'Alexander-93', 'CC BY-SA 4.0'),
  'polestar-2': commons('6/6b', 'Polestar_2%2C_GIMS_2019%2C_Le_Grand-Saconnex_%28GIMS0552%29.jpg', 'Polestar 2 (2019 show car pictured)', 'Matti Blume', 'CC BY-SA 4.0'),
  'xpeng-g6': commons('4/49', 'XPeng_G6_%282025%29_IAA_2025_DSC_2057.jpg', 'XPeng G6 (2025 pictured)', 'Alexander-93', 'CC BY-SA 4.0'),
  'xpeng-g9': commons('9/98', 'XPeng_G9_Performance_IMG_9741.jpg', 'XPeng G9 (Performance pictured)', 'Alexander-93', 'CC BY-SA 4.0'),
  'zeekr-x': commons('c/cc', 'Zeekr_X%2C_Almaty_%28LRM_20240331_124050%29.jpg', 'Zeekr X', 'Matti Blume', 'CC BY-SA 4.0'),
  'bmw-ix1': commons('d/d7', 'BMW_iX1_1X7A6827.jpg', 'BMW iX1', 'Alexander-93', 'CC BY-SA 4.0'),
};

export const HOUSING_PHOTOS: Record<string, Photo> = {
  villa: unsplash('photo-1775259928422-779c18e32007', 'A wall charger beside the entrance of a modern house'),
  house: commons('6/61', 'Closer_ChargePoint_Install_At_Home.jpg', 'A home wall charger installed on a house', 'Ken Fields', 'CC BY-SA 2.0'),
  garage: unsplash('photo-1692052664566-477579a08e8c', 'A car plugged into a wall charger'),
  garden: unsplash('photo-1766507680004-1c71007aefe5', 'A wall charger on a wooden fence next to plants'),
  courtyard: unsplash('photo-1704475289650-6ab9fc4a0a5b', 'A white electric car parked in front of a wooden wall with a charger'),
  'outdoor-parking': commons('e/e9', 'Tesla_Wall_Connector_EV_charging_station_installed_outdoors_in_Newton_MA_1.jpg', 'A Tesla Wall Connector installed outdoors by a parking space', '4300streetcar', 'CC BY 4.0'),
  'underground-parking': PHOTOS.charging,
  apartment: commons('2/24', 'Electric_car_charging_station.jpg', 'Charging stations in a shared car park', 'Fortunate4now', 'CC0'),
  business: commons('1/18', 'Administration_Center%2C_ELM%C5%B0-%C3%89M%C3%81SZ_vehicle_charging_station%2C_2019_Szigetszentmikl%C3%B3s.jpg', 'Charging station at an office building', 'Globetrotter19', 'CC BY-SA 3.0'),
};

export const ALL_PHOTOS: Photo[] = [...new Set([...Object.values(PHOTOS), ...Object.values(CAR_PHOTOS), ...Object.values(HOUSING_PHOTOS)])];
