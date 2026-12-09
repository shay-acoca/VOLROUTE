/** On-screen text of the film, in the app's five languages. Short by design. */
import type { Lang } from '../lib/i18n';

export interface FilmCopy {
  skip: string;
  lite: string;
  scroll: string;
  demo: string;
  estimate: string;
  osm: string;
  loading: string;
  s1: { eyebrow: string; title: string; text: string };
  s2: { eyebrow: string; title: string; text: string; specs: string[] };
  s3: { eyebrow: string; title: string; text: string; scan: string };
  s4: { eyebrow: string; title: string; text: string };
  s5: { eyebrow: string; title: string; steps: [string, string][] };
  s6: { eyebrow: string; title: string; text: string };
  s7: { eyebrow: string; title: string; text: string; speed: string; range: string; cons: string; battery: string };
  s8: { eyebrow: string; title: string; alert: string; why: string; pick: string; arrive: string; charge: string; features: string[]; open: string };
  s9: { eyebrow: string; title: string; text: string; added: string; left: string };
  s10: { eyebrow: string; title: string; text: string; cta: string; map: string; cards: [string, string][] };
  labels: Record<string, string>;
}

const en: FilmCopy = {
  skip: 'Skip the film',
  lite: 'Lite mode',
  scroll: 'Scroll',
  demo: 'Demo data',
  estimate: 'Estimate',
  osm: 'OpenStreetMap',
  loading: 'Loading the car',
  s1: { eyebrow: '01 · VOLTROUTE AI', title: 'The future is electric', text: 'The intelligence behind every electric journey.' },
  s2: { eyebrow: '02 · Design', title: 'Designed to perform', text: 'Air stays attached from the nose to the tail.', specs: ['Cd 0.24', '21″ aero wheels', 'LED light blades', 'Carbon-fibre aero'] },
  s3: { eyebrow: '03 · X-ray', title: 'Beyond the surface', text: 'Battery, motors, chassis, cooling and cabin, seen through the body.', scan: 'Laser scan' },
  s4: { eyebrow: '04 · Exploded view', title: 'Engineered from within', text: 'Every part keeps its shape and its place.' },
  s5: {
    eyebrow: '05 · Battery',
    title: 'The heart of electric power',
    steps: [
      ['Store', '1 090 cylindrical cells hold the energy. 218 in series give about 785 V.'],
      ['Watch', 'The battery management system measures voltage and temperature of every cell group.'],
      ['Convert', 'Inverters turn the pack’s direct current into three-phase alternating current.'],
      ['Drive', 'Motors turn current into torque, and back into energy when you lift off.'],
    ],
  },
  s6: { eyebrow: '06 · Reassembly', title: 'Built as one', text: 'Every part returns to its place.' },
  s7: { eyebrow: '07 · On the road', title: 'Electric motion', text: 'Tel Aviv → Rosh Pina, on the real road.', speed: 'km/h', range: 'Range', cons: 'kWh/100 km', battery: 'Battery' },
  s8: {
    eyebrow: '08 · VOLTROUTE AI',
    title: 'Intelligent routing',
    alert: 'Battery {soc} %',
    why: 'Rosh Pina is {km} km away. Without a stop you would arrive with {direct} %, under the 10 % reserve.',
    pick: 'Compatible charger on your way',
    arrive: 'Arrival',
    charge: 'To 80 %',
    features: ['Connector check', '10 % reserve', 'Time and cost to 80 %', 'Road distance'],
    open: 'Open the map',
  },
  s9: { eyebrow: '09 · Charging', title: 'Power up', text: 'CCS2 fast charging, up to 180 kW here.', added: 'kWh added', left: 'min to 80 %' },
  s10: {
    eyebrow: '10 · VOLTROUTE AI',
    title: 'Never stop moving',
    text: 'Your car, your battery, the chargers you can really use.',
    cta: 'Explore VOLTROUTE AI',
    map: 'Find a charger',
    cards: [['Next charger', 'ranked for your car'], ['Trip check', 'stops only when needed'], ['Battery care', 'LFP or NMC']],
  },
  labels: {
    door: 'Door · carbon inner frame', roof: 'Roof · carbon fibre', glass: 'Laminated glass', seats: 'Seats · leather', wheel: '21″ wheel · caliper', suspension: 'Double wishbones · coil-over', chassis: 'Aluminium rails', pack: 'Battery pack · 102 kWh', frontMotor: 'Front drive unit', rearMotor: 'Rear drive unit', cooling: 'Cooling loop', cells: '1 090 cells · 4680', bms: 'Battery management', inverter: 'Inverter · DC → AC', cables: 'High-voltage cables', port: 'CCS2 inlet', cabin: 'Cabin', lights: 'LED light blade',
  },
};

const fr: FilmCopy = {
  skip: 'Passer le film',
  lite: 'Mode allégé',
  scroll: 'Défiler',
  demo: 'Données de démonstration',
  estimate: 'Estimation',
  osm: 'OpenStreetMap',
  loading: 'Chargement de la voiture',
  s1: { eyebrow: '01 · VOLTROUTE AI', title: 'Le futur est électrique', text: "L'intelligence derrière chaque trajet électrique." },
  s2: { eyebrow: '02 · Design', title: 'Dessinée pour performer', text: "L'air reste collé du nez à la poupe.", specs: ['Cx 0,24', 'Jantes aéro 21″', 'Lames LED', 'Aéro en carbone'] },
  s3: { eyebrow: '03 · Rayons X', title: 'Au-delà de la surface', text: 'Batterie, moteurs, châssis, refroidissement et habitacle, à travers la carrosserie.', scan: 'Nappe laser' },
  s4: { eyebrow: '04 · Vue éclatée', title: "Pensée de l'intérieur", text: 'Chaque pièce garde sa forme et sa place.' },
  s5: {
    eyebrow: '05 · Batterie',
    title: "Le cœur de l'énergie",
    steps: [
      ['Stocker', '1 090 cellules cylindriques stockent l’énergie. 218 en série donnent environ 785 V.'],
      ['Surveiller', 'Le système de gestion mesure la tension et la température de chaque groupe de cellules.'],
      ['Convertir', 'Les onduleurs transforment le courant continu en courant alternatif triphasé.'],
      ['Propulser', 'Les moteurs transforment le courant en couple, puis en énergie quand vous levez le pied.'],
    ],
  },
  s6: { eyebrow: '06 · Remontage', title: "D'un seul bloc", text: 'Chaque pièce retrouve sa place.' },
  s7: { eyebrow: '07 · Sur la route', title: 'Mouvement électrique', text: 'Tel-Aviv → Rosh Pina, sur la vraie route.', speed: 'km/h', range: 'Autonomie', cons: 'kWh/100 km', battery: 'Batterie' },
  s8: {
    eyebrow: '08 · VOLTROUTE AI',
    title: 'Itinéraire intelligent',
    alert: 'Batterie {soc} %',
    why: 'Rosh Pina est à {km} km. Sans arrêt, vous arriveriez avec {direct} %, sous la réserve de 10 %.',
    pick: 'Borne compatible sur votre trajet',
    arrive: 'Arrivée',
    charge: 'Jusqu’à 80 %',
    features: ['Connecteur vérifié', 'Réserve de 10 %', 'Temps et coût à 80 %', 'Distance routière'],
    open: 'Ouvrir la carte',
  },
  s9: { eyebrow: '09 · Recharge', title: 'Pleine puissance', text: 'Recharge rapide CCS2, jusqu’à 180 kW ici.', added: 'kWh ajoutés', left: 'min jusqu’à 80 %' },
  s10: {
    eyebrow: '10 · VOLTROUTE AI',
    title: 'Ne jamais s’arrêter',
    text: 'Votre voiture, votre batterie, les bornes vraiment utilisables.',
    cta: 'Explorer VOLTROUTE AI',
    map: 'Trouver une borne',
    cards: [['Prochaine borne', 'classée pour votre voiture'], ['Trajet vérifié', 'arrêts seulement si besoin'], ['Soin batterie', 'LFP ou NMC']],
  },
  labels: {
    door: 'Porte · cadre carbone', roof: 'Toit · fibre de carbone', glass: 'Verre feuilleté', seats: 'Sièges · cuir', wheel: 'Jante 21″ · étrier', suspension: 'Doubles triangles · combinés', chassis: 'Longerons aluminium', pack: 'Batterie · 102 kWh', frontMotor: 'Moteur avant', rearMotor: 'Moteur arrière', cooling: 'Circuit de refroidissement', cells: '1 090 cellules · 4680', bms: 'Gestion de batterie', inverter: 'Onduleur · CC → CA', cables: 'Câbles haute tension', port: 'Prise CCS2', cabin: 'Habitacle', lights: 'Lame LED',
  },
};

const he: FilmCopy = {
  skip: 'דלג על הסרט',
  lite: 'מצב קל',
  scroll: 'גלול',
  demo: 'נתוני הדגמה',
  estimate: 'הערכה',
  osm: 'OpenStreetMap',
  loading: 'טוען את הרכב',
  s1: { eyebrow: '01 · VOLTROUTE AI', title: 'העתיד חשמלי', text: 'האינטליגנציה שמאחורי כל נסיעה חשמלית.' },
  s2: { eyebrow: '02 · עיצוב', title: 'מעוצב לביצועים', text: 'האוויר צמוד לגוף מהחרטום ועד הזנב.', specs: ['Cd 0.24', 'חישוקים אווירודינמיים 21″', 'להבי LED', 'אווירודינמיקה מסיבי פחמן'] },
  s3: { eyebrow: '03 · רנטגן', title: 'מעבר לפני השטח', text: 'סוללה, מנועים, שלדה, קירור ותא נוסעים, דרך המרכב.', scan: 'סריקת לייזר' },
  s4: { eyebrow: '04 · תצוגה מפורקת', title: 'מהונדס מבפנים', text: 'כל חלק שומר על צורתו ועל מקומו.' },
  s5: {
    eyebrow: '05 · סוללה',
    title: 'הלב של הכוח החשמלי',
    steps: [
      ['אגירה', '1,090 תאים גליליים אוגרים את האנרגיה. 218 בטור נותנים כ-785 וולט.'],
      ['בקרה', 'מערכת ניהול הסוללה מודדת מתח וטמפרטורה בכל קבוצת תאים.'],
      ['המרה', 'הממירים הופכים זרם ישר לזרם חילופין תלת-פאזי.'],
      ['הנעה', 'המנועים הופכים זרם למומנט, ובחזרה לאנרגיה כשמרפים מהדוושה.'],
    ],
  },
  s6: { eyebrow: '06 · הרכבה', title: 'גוף אחד', text: 'כל חלק חוזר למקומו.' },
  s7: { eyebrow: '07 · בדרך', title: 'תנועה חשמלית', text: 'תל אביב ← ראש פינה, בכביש האמיתי.', speed: 'קמ״ש', range: 'טווח', cons: 'קוט״ש/100 ק״מ', battery: 'סוללה' },
  s8: {
    eyebrow: '08 · VOLTROUTE AI',
    title: 'ניווט חכם',
    alert: 'סוללה {soc}%',
    why: 'ראש פינה במרחק {km} ק״מ. בלי עצירה תגיעו עם {direct}%, מתחת לרזרבה של 10%.',
    pick: 'עמדה תואמת בדרך',
    arrive: 'הגעה',
    charge: 'עד 80%',
    features: ['בדיקת מחבר', 'רזרבה של 10%', 'זמן ועלות עד 80%', 'מרחק בכביש'],
    open: 'פתח את המפה',
  },
  s9: { eyebrow: '09 · טעינה', title: 'טעינה מלאה', text: 'טעינה מהירה CCS2, עד 180 קילוואט כאן.', added: 'קוט״ש נוספו', left: 'דק׳ עד 80%' },
  s10: {
    eyebrow: '10 · VOLTROUTE AI',
    title: 'לא לעצור לעולם',
    text: 'הרכב שלכם, הסוללה שלכם, העמדות שבאמת מתאימות.',
    cta: 'גלו את VOLTROUTE AI',
    map: 'מצא עמדת טעינה',
    cards: [['העמדה הבאה', 'מדורגת לרכב שלכם'], ['בדיקת נסיעה', 'עצירות רק כשצריך'], ['טיפול בסוללה', 'LFP או NMC']],
  },
  labels: {
    door: 'דלת · מסגרת פחמן', roof: 'גג · סיבי פחמן', glass: 'זכוכית רב-שכבתית', seats: 'מושבים · עור', wheel: 'חישוק 21″ · קליפר', suspension: 'משולשים כפולים · קפיצים', chassis: 'קורות אלומיניום', pack: 'סוללה · 102 קוט״ש', frontMotor: 'יחידת הנעה קדמית', rearMotor: 'יחידת הנעה אחורית', cooling: 'מעגל קירור', cells: '1,090 תאים · 4680', bms: 'ניהול סוללה', inverter: 'ממיר · DC → AC', cables: 'כבלי מתח גבוה', port: 'שקע CCS2', cabin: 'תא נוסעים', lights: 'להב LED',
  },
};

const ru: FilmCopy = {
  skip: 'Пропустить фильм',
  lite: 'Облегчённый режим',
  scroll: 'Прокрутите',
  demo: 'Демо-данные',
  estimate: 'Оценка',
  osm: 'OpenStreetMap',
  loading: 'Загрузка автомобиля',
  s1: { eyebrow: '01 · VOLTROUTE AI', title: 'Будущее за электричеством', text: 'Интеллект каждой электрической поездки.' },
  s2: { eyebrow: '02 · Дизайн', title: 'Создан для скорости', text: 'Поток не отрывается от носа до кормы.', specs: ['Cx 0,24', 'Аэродиски 21″', 'Светодиодные лезвия', 'Карбоновая аэродинамика'] },
  s3: { eyebrow: '03 · Рентген', title: 'Под поверхностью', text: 'Батарея, моторы, шасси, охлаждение и салон — сквозь кузов.', scan: 'Лазерный срез' },
  s4: { eyebrow: '04 · В разборе', title: 'Изнутри', text: 'Каждая деталь сохраняет форму и место.' },
  s5: {
    eyebrow: '05 · Батарея',
    title: 'Сердце электромобиля',
    steps: [
      ['Хранить', '1 090 цилиндрических элементов хранят энергию. 218 последовательно — около 785 В.'],
      ['Следить', 'Система управления батареей измеряет напряжение и температуру каждой группы.'],
      ['Преобразовать', 'Инверторы превращают постоянный ток в трёхфазный переменный.'],
      ['Ехать', 'Моторы превращают ток в момент, а при сбросе газа — обратно в энергию.'],
    ],
  },
  s6: { eyebrow: '06 · Сборка', title: 'Единое целое', text: 'Каждая деталь возвращается на место.' },
  s7: { eyebrow: '07 · В пути', title: 'Электрическое движение', text: 'Тель-Авив → Рош-Пина, по реальной дороге.', speed: 'км/ч', range: 'Запас хода', cons: 'кВт·ч/100 км', battery: 'Батарея' },
  s8: {
    eyebrow: '08 · VOLTROUTE AI',
    title: 'Умный маршрут',
    alert: 'Батарея {soc} %',
    why: 'До Рош-Пины {km} км. Без остановки вы приедете с {direct} %, ниже резерва 10 %.',
    pick: 'Совместимая зарядка по пути',
    arrive: 'Прибытие',
    charge: 'До 80 %',
    features: ['Проверка разъёма', 'Резерв 10 %', 'Время и цена до 80 %', 'Расстояние по дороге'],
    open: 'Открыть карту',
  },
  s9: { eyebrow: '09 · Зарядка', title: 'Полная мощность', text: 'Быстрая зарядка CCS2, до 180 кВт здесь.', added: 'кВт·ч добавлено', left: 'мин до 80 %' },
  s10: {
    eyebrow: '10 · VOLTROUTE AI',
    title: 'Всегда в движении',
    text: 'Ваш автомобиль, ваша батарея, зарядки, которые подходят.',
    cta: 'Открыть VOLTROUTE AI',
    map: 'Найти зарядку',
    cards: [['Ближайшая зарядка', 'для вашего авто'], ['Проверка поездки', 'остановки по делу'], ['Уход за батареей', 'LFP или NMC']],
  },
  labels: {
    door: 'Дверь · карбоновая рама', roof: 'Крыша · карбон', glass: 'Многослойное стекло', seats: 'Сиденья · кожа', wheel: 'Диск 21″ · суппорт', suspension: 'Двойные рычаги · койловеры', chassis: 'Алюминиевые лонжероны', pack: 'Батарея · 102 кВт·ч', frontMotor: 'Передний привод', rearMotor: 'Задний привод', cooling: 'Контур охлаждения', cells: '1 090 элементов · 4680', bms: 'Управление батареей', inverter: 'Инвертор · DC → AC', cables: 'Высоковольтные кабели', port: 'Разъём CCS2', cabin: 'Салон', lights: 'Светодиодное лезвие',
  },
};

const ar: FilmCopy = {
  skip: 'تخطَّ الفيلم',
  lite: 'الوضع الخفيف',
  scroll: 'مرّر',
  demo: 'بيانات تجريبية',
  estimate: 'تقدير',
  osm: 'OpenStreetMap',
  loading: 'جارٍ تحميل السيارة',
  s1: { eyebrow: '01 · VOLTROUTE AI', title: 'المستقبل كهربائي', text: 'الذكاء وراء كل رحلة كهربائية.' },
  s2: { eyebrow: '02 · التصميم', title: 'مصمَّمة للأداء', text: 'يبقى الهواء ملتصقًا من المقدّمة حتى المؤخرة.', specs: ['Cd 0.24', 'جنوط هوائية 21″', 'شفرات LED', 'ديناميكا من ألياف الكربون'] },
  s3: { eyebrow: '03 · أشعة سينية', title: 'ما وراء السطح', text: 'البطارية والمحركات والهيكل والتبريد والمقصورة عبر الهيكل الخارجي.', scan: 'مسح ليزري' },
  s4: { eyebrow: '04 · عرض مفكَّك', title: 'هندسة من الداخل', text: 'كل قطعة تحتفظ بشكلها ومكانها.' },
  s5: {
    eyebrow: '05 · البطارية',
    title: 'قلب الطاقة الكهربائية',
    steps: [
      ['التخزين', '1090 خلية أسطوانية تخزّن الطاقة. 218 خلية على التوالي تعطي نحو 785 فولت.'],
      ['المراقبة', 'يقيس نظام إدارة البطارية الجهد والحرارة لكل مجموعة خلايا.'],
      ['التحويل', 'تحوّل العواكس التيار المستمر إلى تيار متناوب ثلاثي الطور.'],
      ['القيادة', 'تحوّل المحركات التيار إلى عزم، وتعيده طاقة عند رفع القدم.'],
    ],
  },
  s6: { eyebrow: '06 · إعادة التجميع', title: 'كتلة واحدة', text: 'كل قطعة تعود إلى مكانها.' },
  s7: { eyebrow: '07 · على الطريق', title: 'حركة كهربائية', text: 'تل أبيب ← روش بينا، على الطريق الحقيقي.', speed: 'كم/س', range: 'المدى', cons: 'ك.و.س/100 كم', battery: 'البطارية' },
  s8: {
    eyebrow: '08 · VOLTROUTE AI',
    title: 'توجيه ذكي',
    alert: 'البطارية {soc}٪',
    why: 'روش بينا على بُعد {km} كم. دون توقف ستصل بـ {direct}٪، تحت احتياطي 10٪.',
    pick: 'شاحن متوافق على طريقك',
    arrive: 'الوصول',
    charge: 'حتى 80٪',
    features: ['فحص الموصل', 'احتياطي 10٪', 'الوقت والكلفة حتى 80٪', 'المسافة على الطريق'],
    open: 'افتح الخريطة',
  },
  s9: { eyebrow: '09 · الشحن', title: 'طاقة كاملة', text: 'شحن سريع CCS2 حتى 180 كيلوواط هنا.', added: 'ك.و.س مضافة', left: 'دقيقة حتى 80٪' },
  s10: {
    eyebrow: '10 · VOLTROUTE AI',
    title: 'لا تتوقف أبدًا',
    text: 'سيارتك، بطاريتك، والشواحن التي تناسبها فعلًا.',
    cta: 'استكشف VOLTROUTE AI',
    map: 'ابحث عن شاحن',
    cards: [['الشاحن التالي', 'مرتب لسيارتك'], ['فحص الرحلة', 'توقف عند الحاجة فقط'], ['العناية بالبطارية', 'LFP أو NMC']],
  },
  labels: {
    door: 'باب · إطار كربوني', roof: 'سقف · ألياف كربون', glass: 'زجاج مُصفَّح', seats: 'مقاعد · جلد', wheel: 'جنط 21″ · فكّ فرامل', suspension: 'أذرع مزدوجة · نوابض', chassis: 'عوارض ألمنيوم', pack: 'البطارية · 102 ك.و.س', frontMotor: 'وحدة الدفع الأمامية', rearMotor: 'وحدة الدفع الخلفية', cooling: 'دائرة التبريد', cells: '1090 خلية · 4680', bms: 'إدارة البطارية', inverter: 'عاكس · DC → AC', cables: 'كابلات الجهد العالي', port: 'مقبس CCS2', cabin: 'المقصورة', lights: 'شفرة LED',
  },
};

export const FILM_COPY: Record<Lang, FilmCopy> = { en, fr, he, ru, ar };

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
