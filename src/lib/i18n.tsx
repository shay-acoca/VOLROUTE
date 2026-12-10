import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'en' | 'he' | 'fr' | 'ru' | 'ar';
export const LANGS: { id: Lang; label: string; rtl: boolean }[] = [
  { id: 'en', label: 'EN', rtl: false },
  { id: 'he', label: 'עב', rtl: true },
  { id: 'fr', label: 'FR', rtl: false },
  { id: 'ru', label: 'RU', rtl: false },
  { id: 'ar', label: 'عر', rtl: true },
];

/** Interface strings. Long-form guides are in English for now (see README). */
const en = {
  /** car data labels */
  kRange: 'Range', kConsumption: 'Consumption', kEnergy: 'Energy', kCost: 'Cost', kPower: 'Power', kDistance: 'Distance', kBattery: 'Battery', kBatteryLeft: 'Battery left', kTo80: 'To 80 %',
  home: 'Home', anatomy: 'Electric Anatomy', map: 'Charging Map', vehicles: 'Vehicles', route: 'Route Planner', homeCharging: 'Home Charging', battery: 'Battery Health', care: 'Vehicle Care', ai: 'Volt AI', garage: 'My Garage', dashboard: 'Dashboard',
  findCharger: 'Find a Charger', more: 'More', profile: 'Profile', slogan: 'The intelligence behind every electric journey.', heroTitle: 'Your next charge. Wherever life takes you.',
  ctaStations: 'Find Charging Stations', ctaVehicle: 'Select My Vehicle', ctaExplore: 'Explore Electric Intelligence',
  myVehicle: 'My vehicle', noVehicle: 'No vehicle selected', setVehicle: 'Set as my vehicle', compare: 'Compare', favorite: 'Favorite', navigate: 'Navigate',
  search: 'Search a city, address, operator or station', locate: 'Use my location', battery_level: 'Battery level', list: 'List', filters: 'Filters',
  nearest: 'Nearest', fastest: 'Fastest compatible', cheapest: 'Lowest known price', best: 'Best overall match',
  incompatible: 'Not compatible',
  demo: 'Demo data', loading: 'Loading…', retry: 'Retry', estimate: 'Estimate', from: 'From', to: 'To', plan: 'Plan the trip', send: 'Send', ask: 'Ask Volt AI',
  limited: 'Compatible, limited power', conditional: 'Compatible with conditions', unknown: 'Insufficient information', compatible: 'Compatible', careRoutine: 'Routine care', careInspection: 'Recommended inspection', carePro: 'Professional intervention', availabilityUnknown: 'Availability unknown', findMyCharger: 'Find My Charger', exploreEV: 'Explore Electric Vehicles', discoverBattery: 'Discover Battery Intelligence', demoTour: 'Demo tour', credits: 'Photo credits', noReach: 'No charger can be reached with a 10% safety reserve. Lower your speed, switch off non-essential consumers and contact roadside assistance if needed.', arrival: 'Arrival', usablePower: 'Usable power', chargeTime: 'Charge to 80%', cost: 'Cost', connector: 'Connector', next: 'Next', prev: 'Back', close: 'Close', menu: 'Menu', details: 'Details', language: 'Language', searchShort: 'Search', settings: 'Settings',
};
type Dict = typeof en;

const he: Dict = {
  /** car data labels */
  kRange: 'טווח', kConsumption: 'צריכה', kEnergy: 'אנרגיה', kCost: 'עלות', kPower: 'הספק', kDistance: 'מרחק', kBattery: 'סוללה', kBatteryLeft: 'סוללה שנותרה', kTo80: 'עד 80%',
  home: 'בית', anatomy: 'אנטומיה חשמלית', map: 'מפת טעינה', vehicles: 'רכבים', route: 'תכנון מסלול', homeCharging: 'טעינה ביתית', battery: 'בריאות הסוללה', care: 'תחזוקת הרכב', ai: 'Volt AI', garage: 'המוסך שלי', dashboard: 'לוח בקרה',
  findCharger: 'מצא עמדת טעינה', more: 'עוד', profile: 'פרופיל', slogan: 'האינטליגנציה שמאחורי כל נסיעה חשמלית.', heroTitle: 'הטעינה הבאה שלך. לאן שהחיים ייקחו אותך.',
  ctaStations: 'מצא עמדות טעינה', ctaVehicle: 'בחר את הרכב שלי', ctaExplore: 'גלה את הבינה החשמלית',
  myVehicle: 'הרכב שלי', noVehicle: 'לא נבחר רכב', setVehicle: 'הגדר כרכב שלי', compare: 'השווה', favorite: 'מועדף', navigate: 'נווט',
  search: 'חפש עיר, כתובת, מפעיל או עמדה', locate: 'השתמש במיקום שלי', battery_level: 'רמת סוללה', list: 'רשימה', filters: 'מסננים',
  nearest: 'הקרובה ביותר', fastest: 'המהירה ביותר שתואמת', cheapest: 'המחיר הידוע הנמוך', best: 'ההתאמה הטובה ביותר',
  incompatible: 'לא תואם',
  demo: 'נתוני הדגמה', loading: 'טוען…', retry: 'נסה שוב', estimate: 'הערכה', from: 'מ', to: 'אל', plan: 'תכנן את הנסיעה', send: 'שלח', ask: 'שאל את Volt AI',
  limited: 'תואם, הספק מוגבל', conditional: 'תואם בתנאים', unknown: 'מידע לא מספיק', compatible: 'תואם', careRoutine: 'תחזוקה שוטפת', careInspection: 'בדיקה מומלצת', carePro: 'טיפול מקצועי', availabilityUnknown: 'זמינות לא ידועה', findMyCharger: 'מצא לי עמדה', exploreEV: 'גלה רכבים חשמליים', discoverBattery: 'גלה את בינת הסוללה', demoTour: 'סיור הדגמה', credits: 'קרדיט לתמונות', noReach: 'אין עמדה בהישג יד עם רזרבת בטיחות של 10%. הורד מהירות, כבה צרכנים לא חיוניים ופנה לשירות דרך במידת הצורך.', arrival: 'הגעה', usablePower: 'הספק שמיש', chargeTime: 'טעינה עד 80%', cost: 'עלות', connector: 'מחבר', next: 'הבא', prev: 'חזרה', close: 'סגור', menu: 'תפריט', details: 'פרטים', language: 'שפה', searchShort: 'חיפוש', settings: 'הגדרות',
};
const fr: Dict = {
  /** car data labels */
  kRange: 'Autonomie', kConsumption: 'Consommation', kEnergy: 'Énergie', kCost: 'Coût', kPower: 'Puissance', kDistance: 'Distance', kBattery: 'Batterie', kBatteryLeft: 'Batterie restante', kTo80: 'Jusqu’à 80 %',
  home: 'Accueil', anatomy: 'Anatomie électrique', map: 'Carte des bornes', vehicles: 'Véhicules', route: 'Planificateur', homeCharging: 'Recharge à domicile', battery: 'Santé batterie', care: 'Entretien', ai: 'Volt AI', garage: 'Mon garage', dashboard: 'Tableau de bord',
  findCharger: 'Trouver une borne', more: 'Plus', profile: 'Profil', slogan: "L'intelligence derrière chaque trajet électrique.", heroTitle: 'Votre prochaine recharge. Où que la vie vous mène.',
  ctaStations: 'Trouver des bornes', ctaVehicle: 'Choisir mon véhicule', ctaExplore: "Explorer l'intelligence électrique",
  myVehicle: 'Mon véhicule', noVehicle: 'Aucun véhicule choisi', setVehicle: 'Définir comme mon véhicule', compare: 'Comparer', favorite: 'Favori', navigate: 'Itinéraire',
  search: 'Rechercher une ville, une adresse, un opérateur ou une borne', locate: 'Utiliser ma position', battery_level: 'Niveau de batterie', list: 'Liste', filters: 'Filtres',
  nearest: 'La plus proche', fastest: 'La plus rapide compatible', cheapest: 'Prix connu le plus bas', best: 'Meilleur compromis',
  incompatible: 'Incompatible',
  demo: 'Données de démonstration', loading: 'Chargement…', retry: 'Réessayer', estimate: 'Estimation', from: 'Départ', to: 'Arrivée', plan: 'Planifier le trajet', send: 'Envoyer', ask: 'Demander à Volt AI',
  limited: 'Compatible, puissance limitée', conditional: 'Compatible sous conditions', unknown: 'Informations insuffisantes', compatible: 'Compatible', careRoutine: 'Entretien courant', careInspection: 'Inspection recommandée', carePro: 'Intervention professionnelle', availabilityUnknown: 'Disponibilité inconnue', findMyCharger: 'Find My Charger', exploreEV: 'Explorer les véhicules électriques', discoverBattery: "Découvrir l'intelligence batterie", demoTour: 'Visite guidée', credits: 'Crédits photo', noReach: "Aucune borne n'est atteignable avec une réserve de sécurité de 10 %. Réduisez la vitesse, coupez les consommateurs non essentiels et contactez l'assistance si nécessaire.", arrival: 'Arrivée', usablePower: 'Puissance utilisable', chargeTime: 'Recharge à 80 %', cost: 'Coût', connector: 'Connecteur', next: 'Suivant', prev: 'Retour', close: 'Fermer', menu: 'Menu', details: 'Détails', language: 'Langue', searchShort: 'Recherche', settings: 'Réglages',
};
const ru: Dict = {
  /** car data labels */
  kRange: 'Запас хода', kConsumption: 'Расход', kEnergy: 'Энергия', kCost: 'Стоимость', kPower: 'Мощность', kDistance: 'Расстояние', kBattery: 'Батарея', kBatteryLeft: 'Остаток заряда', kTo80: 'До 80 %',
  home: 'Главная', anatomy: 'Анатомия электромобиля', map: 'Карта зарядок', vehicles: 'Автомобили', route: 'Маршрут', homeCharging: 'Домашняя зарядка', battery: 'Здоровье батареи', care: 'Обслуживание', ai: 'Volt AI', garage: 'Мой гараж', dashboard: 'Панель',
  findCharger: 'Найти зарядку', more: 'Ещё', profile: 'Профиль', slogan: 'Интеллект каждой электрической поездки.', heroTitle: 'Ваша следующая зарядка. Куда бы ни вела жизнь.',
  ctaStations: 'Найти зарядные станции', ctaVehicle: 'Выбрать мой автомобиль', ctaExplore: 'Исследовать электроинтеллект',
  myVehicle: 'Мой автомобиль', noVehicle: 'Автомобиль не выбран', setVehicle: 'Сделать моим автомобилем', compare: 'Сравнить', favorite: 'В избранное', navigate: 'Маршрут',
  search: 'Город, адрес, оператор или станция', locate: 'Моё местоположение', battery_level: 'Уровень заряда', list: 'Список', filters: 'Фильтры',
  nearest: 'Ближайшая', fastest: 'Самая быстрая совместимая', cheapest: 'Самая низкая известная цена', best: 'Лучшее совпадение',
  incompatible: 'Несовместима',
  demo: 'Демо-данные', loading: 'Загрузка…', retry: 'Повторить', estimate: 'Оценка', from: 'Откуда', to: 'Куда', plan: 'Рассчитать поездку', send: 'Отправить', ask: 'Спросить Volt AI',
  limited: 'Совместима, мощность ограничена', conditional: 'Совместима при условиях', unknown: 'Недостаточно данных', compatible: 'Совместима', careRoutine: 'Плановый уход', careInspection: 'Рекомендуемая проверка', carePro: 'Только специалист', availabilityUnknown: 'Доступность неизвестна', findMyCharger: 'Найти мою зарядку', exploreEV: 'Электромобили', discoverBattery: 'Интеллект батареи', demoTour: 'Демо-тур', credits: 'Авторы фото', noReach: 'Ни одна станция не достижима с резервом 10 %. Снизьте скорость, отключите лишние потребители и при необходимости вызовите помощь.', arrival: 'Прибытие', usablePower: 'Доступная мощность', chargeTime: 'Зарядка до 80 %', cost: 'Стоимость', connector: 'Разъём', next: 'Далее', prev: 'Назад', close: 'Закрыть', menu: 'Меню', details: 'Подробнее', language: 'Язык', searchShort: 'Поиск', settings: 'Настройки',
};
const ar: Dict = {
  /** car data labels */
  kRange: 'المدى', kConsumption: 'الاستهلاك', kEnergy: 'الطاقة', kCost: 'التكلفة', kPower: 'القدرة', kDistance: 'المسافة', kBattery: 'البطارية', kBatteryLeft: 'البطارية المتبقية', kTo80: 'حتى 80٪',
  home: 'الرئيسية', anatomy: 'تشريح السيارة الكهربائية', map: 'خريطة الشحن', vehicles: 'السيارات', route: 'مخطط المسار', homeCharging: 'الشحن المنزلي', battery: 'صحة البطارية', care: 'صيانة السيارة', ai: 'Volt AI', garage: 'مرآبي', dashboard: 'لوحة التحكم',
  findCharger: 'ابحث عن شاحن', more: 'المزيد', profile: 'الملف', slogan: 'الذكاء وراء كل رحلة كهربائية.', heroTitle: 'شحنتك القادمة. أينما أخذتك الحياة.',
  ctaStations: 'ابحث عن محطات الشحن', ctaVehicle: 'اختر سيارتي', ctaExplore: 'اكتشف الذكاء الكهربائي',
  myVehicle: 'سيارتي', noVehicle: 'لم يتم اختيار سيارة', setVehicle: 'اجعلها سيارتي', compare: 'قارن', favorite: 'المفضلة', navigate: 'انتقل',
  search: 'ابحث عن مدينة أو عنوان أو مشغّل أو محطة', locate: 'استخدم موقعي', battery_level: 'مستوى البطارية', list: 'القائمة', filters: 'عوامل التصفية',
  nearest: 'الأقرب', fastest: 'الأسرع المتوافقة', cheapest: 'أقل سعر معروف', best: 'أفضل تطابق',
  incompatible: 'غير متوافقة',
  demo: 'بيانات تجريبية', loading: 'جارٍ التحميل…', retry: 'أعد المحاولة', estimate: 'تقدير', from: 'من', to: 'إلى', plan: 'خطط للرحلة', send: 'إرسال', ask: 'اسأل Volt AI',
  limited: 'متوافقة، قدرة محدودة', conditional: 'متوافقة بشروط', unknown: 'معلومات غير كافية', compatible: 'متوافقة', careRoutine: 'صيانة دورية', careInspection: 'فحص موصى به', carePro: 'تدخل مهني', availabilityUnknown: 'التوفر غير معروف', findMyCharger: 'ابحث عن شاحني', exploreEV: 'استكشف السيارات الكهربائية', discoverBattery: 'اكتشف ذكاء البطارية', demoTour: 'جولة تجريبية', credits: 'حقوق الصور', noReach: 'لا يمكن الوصول إلى أي شاحن مع احتياطي أمان 10٪. خفّف السرعة وأطفئ الأجهزة غير الضرورية واتصل بالمساعدة عند الحاجة.', arrival: 'الوصول', usablePower: 'القدرة القابلة للاستخدام', chargeTime: 'الشحن حتى 80٪', cost: 'التكلفة', connector: 'الموصل', next: 'التالي', prev: 'رجوع', close: 'إغلاق', menu: 'القائمة', details: 'التفاصيل', language: 'اللغة', searchShort: 'بحث', settings: 'الإعدادات',
};

const DICTS: Record<Lang, Dict> = { en, he, fr, ru, ar };
export type Key = keyof Dict;

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string }>({ lang: 'en', setLang: () => {}, t: (k) => en[k] });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('voltroute:lang') as Lang | null;
      if (saved && LANGS.some((l) => l.id === saved)) return saved;
      // first visit: follow the browser's language when the app has it, so a French browser gets
      // the French interface instead of an automatic translation ("Range" → "Plage")
      for (const pref of navigator.languages ?? [navigator.language]) {
        const id = pref.slice(0, 2).toLowerCase() as Lang;
        if (LANGS.some((l) => l.id === id)) return id;
      }
      return 'en';
    } catch {
      return 'en';
    }
  });
  useEffect(() => {
    const rtl = LANGS.find((l) => l.id === lang)!.rtl;
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('voltroute:lang', lang);
    } catch {
      /* ignore */
    }
  }, [lang]);
  return <Ctx.Provider value={{ lang, setLang, t: (k) => DICTS[lang][k] ?? en[k] }}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx);
