# VOLTROUTE AI

[English](README.md) · [Français](README.fr.md) · **עברית**

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

<div dir="rtl">

אפליקציית ווב לנהגי רכבים חשמליים בישראל: איפה לטעון, האם הרכב יגיע ליעד, כמה זמן זה לוקח וכמה זה עולה.

<a href="https://voltroute-ai-qnvj.onrender.com"><img src="public/film/01-intro.webp" alt="קונספט VOLTROUTE GT בסצנת הפתיחה של הסרט, מרונדר בזמן אמת עם three.js" width="100%"></a>

**[הדגמה חיה ← voltroute-ai-qnvj.onrender.com](https://voltroute-ai-qnvj.onrender.com)** · אתר סטטי, זמין תמיד, בלי חשבון

## סקירה

מפות עמדות טעינה מציגות שקעים, לא תשובות. VOLTROUTE AI מתחילה מהרכב שלכם ומרמת הסוללה, ואומרת לאילו עמדות אפשר באמת להגיע ולהשתמש, כמה זמן לוקחת טעינה עד 80%, והאם נסיעה דורשת עצירה. כל מספר אומר מאיפה הוא מגיע: מה שהזנתם, קטלוג הרכבים, OpenStreetMap או הערכה.

## יכולות עיקריות

- **דף הבית**: בוחרים רכב, מגדירים את רמת הסוללה ורואים את הטווח המוערך על מד סוללה, עם קישור ישיר למתכנן המסלול ולעמדות שבטווח.
- **לוח בקרה**: סוללה וטווח, עמדת הטעינה התואמת הקרובה (מרחק, הספק, זמן ועלות עד 80%), בדיקת נסיעה מהירה, הוצאות ותחזוקה. כל מספר מסומן בתגית: *Your input*, ‏*EV Database*, ‏*OpenStreetMap*, ‏*Estimate* או *Simulation*.
- **מפת עמדות** של ישראל מ-OpenStreetMap: חיפוש לפי עיר, סינון לפי הספק, סוג מחבר ומפעיל, התאמה לרכב שלכם, וקישורים ל-Waze, ‏Google Maps ו-Apple Maps. אפשר להטות את המפה לתלת־ממד.
- **מתכנן מסלול**: מסלול כביש, צריכה לפי מהירות, טמפרטורה, מזגן ועליות, עצירות טעינה וגרף סוללה.
- **אולם רכבים**: 22 גרסאות שנבדקו מול EV Database, השוואה, והמלצה שמדרגת רכבים לפי המרחק היומי, הנסיעות הארוכות והטעינה בבית, עם הנימוקים.
- **סטודיו טעינה ביתית**: תשעה מצבי חניה עם תמונות, הספק המטען המתאים, ותצוגה מקדימה על תמונה שלכם שמעובדת בדפדפן.
- **Volt AI**: עוזר מקומי מבוסס כללים לטווח, טעינה, נסיעות, שמירה על הסוללה, צריכה והתאמה. הוא מפרט מה הוא לא יכול לדעת.
- **הסרט** (דף הבית): סרט תלת־ממד של עשר סצנות שהגלילה מניעה: רנטגן, תצוגה מפורקת, סוללה, נסיעה אמיתית בישראל ועצירת טעינה אמיתית. פרטים בסעיף *הסרט*.
- **אנטומיה חשמלית**: אותו רכב בתלת־ממד חופשי, מערכת אחר מערכת.
- אנגלית, עברית, צרפתית, רוסית וערבית, עם פריסה מימין לשמאל.

## טכנולוגיות

</div>

<p><img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,threejs,vitest,githubactions" alt="TypeScript, React, Vite, Tailwind CSS, Three.js, Vitest, GitHub Actions" height="40"></p>

<div dir="rtl">

| שכבה | טכנולוגיות |
| --- | --- |
| אפליקציה | React 19, TypeScript, Vite, React Router, Tailwind CSS 4 |
| מפה ותלת־ממד | MapLibre GL עם אריחי OpenFreeMap, ‏three.js ‏(glTF + meshopt, עיבוד-אחר, השתקפויות) |
| סרט | ציר זמן לגלילה ב-TypeScript, גלילה טבעית, Web Audio, גופנים Anybody, ‏Outfit ו-Martian Mono ‏(OFL) |
| נתונים | עמדות OpenStreetMap (עדכון שבועי), קטלוג רכבים שנבדק מול EV Database, ניתוב OSRM |
| איכות | oxlint, ‏TypeScript strict, ‏Vitest, ‏Playwright |
| אחסון | GitHub Actions, ‏Render (אתר סטטי) |

## איך זה עובד

1. **הרכב שלכם.** הרכב ורמת הסוללה נשמרים בדפדפן (`src/lib/store.ts`). אין חשבון ואין חיבור לרכב: הרמה היא זו שהגדרתם.
2. **העמדות.** `scripts/fetch-stations.mjs` הופך נתוני OpenStreetMap ל-`public/data/stations.json`; ‏GitHub Action מרענן אותם כל שבוע.
3. **הדירוג.** `findChargers` ‏(`src/lib/core.ts`) בודק את התאמת המחבר וההספק של כל עמדה לרכב, מעריך את המרחק ואת הסוללה בהגעה, שומר רזרבה של 10%, ואז מדרג לפי המצב שנבחר ומסביר כל בחירה.
4. **הערכות.** `estimateCharge` נותן את הזמן והעלות עד 80%; ‏`quickTrip` ו-`planTrip` מעריכים את האנרגיה של נסיעה; ‏`recommendVehicles` ‏(`src/lib/insights.ts`) מדרג את הקטלוג רק לפי הנתונים שלו.
5. **תצוגה.** הדפים מציגים את התוצאות עם תגית המקור. מחירים מוצגים רק אם הם ממופים ב-OpenStreetMap; אחרת משתמשים בתעריפי ברירת המחדל, שאפשר לערוך, ומסמנים אותם כהערכה. זמינות בזמן אמת אף פעם לא מוצגת כידועה.

## הסרט (דף הבית)

| שיקוף | תצוגה מפורקת | סוללה | טעינה |
| :---: | :---: | :---: | :---: |
| <img src="public/film/03-xray.webp" alt="שיקוף" width="200"> | <img src="public/film/04-explode.webp" alt="תצוגה מפורקת" width="200"> | <img src="public/film/05-battery.webp" alt="תאי הסוללה" width="200"> | <img src="public/film/09-powerup.webp" alt="טעינה" width="200"> |

<sub>תמונות שרונדרו מהסרט החי על ידי <code>scripts/capture-film.mjs</code>; האתר מציג אותן בזמן טעינת התלת-ממד או כשאין WebGL.</sub>


דף הבית נפתח בסרט של עשר סצנות שהגלילה מניעה, פריים אחר פריים, קדימה ואחורה: **The future is electric ← Designed to perform ← Beyond the surface ← Engineered from within ← The heart of electric power ← Reassembly ← Electric motion ← Intelligent routing ← Power up ← Never stop moving**, ומשם ללוח הבקרה ולשאר האפליקציה.

- **תלת־ממד בזמן אמת, לא וידאו.** קנבס three.js אחד מציג את הרכב, את הפלטפורמה החשמלית ושלוש תפאורות (מעבדה שחורה, כביש לילי, תחנת טעינה). ‏`src/film/timeline.ts` הוא התסריט: כל ערך (מסלול מצלמה, אורות, מישור הלייזר, פירוק, מהירות, סוללה, מפה) הוא פונקציה טהורה של התקדמות הגלילה, ולכן גלילה אחורה מריצה את הסרט לאחור. הרציפות נבדקת בבדיקות יחידה.
- **הרכב** הוא מודל glTF מפורט (‏“Car Concept” של Eric Chadwick, ‏CC BY 4.0, ‏Khronos glTF Sample Assets) שקיבל חומרים חדשים כקונספט VOLTROUTE GT: צבע טיטניום עם לכה, סיבי פחמן, עור, זכוכית שקופה, קליפרים כחולים, לוח מחוונים חשמלי, בלי לוגואים (`scripts/build-car.mjs`, ‏meshopt עם רשתות מפושטות + WebP, ‏1.8MB). הגלגלים נבנים בקוד (`src/film/wheel.ts`): חישוק 21 אינץ' עם חמישה זוגות חישורים ופנים מלוטשות וקעורות, וצמיג נמוך שעוצב במחרטה, עגול לחלוטין וממורכז על הציר, עם דיסק טשטוש תנועה במהירות כדי שהחישורים לא ייראו מסתובבים לאחור. דלתות, מכסה מנוע, גלגלים, מושבים ופנלים הם חלקים נפרדים אמיתיים שהתצוגה המפורקת מרחיקה.
- **הפלטפורמה החשמלית** בנויה בקוד בקנה מידה אמיתי (`src/film/powertrain.ts`): כ-1,090 תאי 4680 ‏(218s5p), פסי צבירה, לוח קירור, BMS, שתי יחידות הנעה עם סטטור, סיכות נחושת ורוטור בחתך, ממירים, צירים, מתלה משולשים כפולים, קורות אלומיניום, רדיאטור ומעגל קירור, וכבלי מתח גבוה כתומים עם זרם שזורם בהם.
- **הסיפור אמיתי כשאפשר:** הנסיעה היא מסלול הכביש של OSRM מתל אביב לראש פינה, העצירה היא עמדת Afcon EV בכרמיאל כפי שמופתה ב-OpenStreetMap ‏(4 × CCS2, ‏180 קילוואט), וההחלטה, הסוללה בהגעה וזמן הטעינה מחושבים בפונקציות של האפליקציה (`src/film/story.ts`). כל מה שנוגע לרכב עצמו הוא **נתוני הדגמה** ומסומן כך על המסך.
- **פתיחה ומנהרת רוח:** קו אור חוצה את המסך וחושף את הרכב; כותרות הסצנות עולות אות אחר אות; ב-*Designed to perform* המצלמה מחזיקה את הפרופיל בזמן שהרוח מתחזקת (פסי אוויר על canvas דו־ממדי, מספר ענק שעומד מאחורי הרכב בסצנה התלת־ממדית והקריאה בפינה) עד שמקדם הגרר נמדד. הקריאות בגופן mono צר, והחלקים מסומנים בתוויות ממוספרות על קו דק.
- **צליל (כבוי כברירת מחדל):** האוויר במנהרה, הכביש ויללת המנוע החשמלי, הבלימה הרגנרטיבית, זמזום הלייזר בזמן הסריקות וזמזום עמדת הטעינה, וגם צלילים קצרים (הפעלה, מכסה שקע הטעינה, חיבור התקע, תחילת וסוף טעינה), כולם מסונתזים ב-Web Audio ממצב הסרט (`src/film/sound.ts`), בלי קובצי שמע. ליד המתג יש מחוון עוצמה; הבחירה והעוצמה נשמרות בדפדפן, הצליל חוזר רק בלחיצה הבאה של המבקר, והוא מושהה כשהלשונית מוסתרת.
- **אחרי הסרט:** הדגמת לחיצה ארוכה, 0–100 קמ״ש בזמן ההדגמה של הקונספט, עם מד, תמונה שנשענת קדימה וצליל המנוע. שחרור הכפתור בולם בכ-1 g. הספק הסוללה (kW, שלילי בזמן השבת אנרגיה) והאנרגיה נטו (Wh) מחושבים מהאינרציה, מגרר האוויר ומהתנגדות הגלגול לפי המסה ומקדם הגרר של ההדגמה (`src/film/drive.ts`, עם בדיקות; `src/film/Launch.tsx`).
- **בכל מכשיר:** רמות איכות עם גודל רינדור שמשתנה כדי לשמור על 60 פריימים בשנייה, וירידה לרמה נמוכה יותר רק אם זה לא מספיק, כפתור *מצב קל*, מסגור מותאם למסכים לאורך, גלילה טבעית, ותמונה סטטית לכל סצנה (`public/film`) שמוצגת בזמן הטעינה, בלי WebGL או כשהמערכת מבקשת פחות אנימציות. גרסת טקסט של הסרט זמינה לקוראי מסך, וכפתור *דלג על הסרט* מוביל ישר לאפליקציה.
- **אנטומיה חשמלית** (`/anatomy`) משתמשת באותו רכב בתצוגה חופשית: גוררים כדי לסובב, לוחצים על מערכת כדי לפתוח את הפרק שלה.

## ארכיטקטורה

</div>

```
src/
├── film/         the home film: script (timeline), car, electric platform, sets, renderer, overlays, map scene
├── pages/        Home, Dashboard, MapPage, RoutePlanner, Vehicles, HomeCharging, Assistant, Anatomy, …
├── components/   UI kit (battery gauge, data tags, photo frames), schematic
├── lib/          pure functions: compatibility, reach, charge time and cost, trips, recommendations, assistant rules
└── data/         vehicle catalogue, cities, home chargers, licensed photos with credits
public/models/    the car (glTF, meshopt + WebP)       public/film/   one still per scene
scripts/          station extraction from OpenStreetMap, car model build, film stills capture
```

<div dir="rtl">

החישובים ב-`src/lib` לא מכילים קוד ממשק, ולכן נבדקים בבדיקות יחידה בנפרד.

## הרצה מקומית

</div>

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # optional: refresh the stations from OpenStreetMap
npm run model        # optional: rebuild public/models/voltroute-gt.glb from the Khronos source
npm run stills       # optional: re-render the film stills (needs `vite preview` running)
npm run trailer      # optional: render a short trailer of the film frame by frame (needs FFmpeg)
```

<div dir="rtl">

לא צריך משתני סביבה.

## בדיקות

</div>

```bash
npm run lint         # oxlint
npm run typecheck
npm test             # 44 unit tests: calculators, recommendations, trip check, film script and story
npm run build
npm run test:e2e     # 46 Playwright tests, desktop and mobile emulation, WebGL in software
```

<div dir="rtl">

ה-CI מריץ את כולן בכל push. חבילת בדיקות רספונסיביות (e2e/responsive.spec.ts) פותחת כל דף ברוחב 320 עד 1920 פיקסלים, לאורך ולרוחב, ונכשלת על גלילה אופקית (נמדדת מול רוחב המסך), פקדים קטנים מיעד מגע של 44 פיקסלים, שגיאות JavaScript ותמונות שבורות; היא בודקת גם את תפריט הטלפון (פוקוס נשאר בתפריט, Escape, נעילת גלילה, ימין לשמאל), את חלונית המפה ואת העוזר כשהמקלדת פתוחה. הבדיקות רצות באמולציה של Chromium, לא על מכשירים אמיתיים.

## מצב הפרויקט

**אפליקציה עובדת, גרסה 3: הסרט.** כתבתי את האפיון, בחרתי את מקורות הנתונים ובדקתי את התוצאות; עוזרי קוד מבוססי AI עזרו לכתוב ולבדוק חלק גדול מהקוד. אני עובר על כל שינוי ויכול להסביר כל חלק.

מגבלות ידועות: הכיסוי תלוי במה שמופה ב-OpenStreetMap, מחירים ידועים לעיתים רחוקות וזמינות אף פעם; נתוני הרכבים הם של הגרסאות האירופיות; רכב הסרט הוא קונספט המבוסס על מודל ברישיון CC BY 4.0 (עם קרדיט על המסך ובדף Credits) והנתונים שלו הם נתוני הדגמה; התלת־ממד רץ בזמן אמת, ולכן המראה תלוי במכשיר (בלי WebGL מוצגות תמונות סטטיות). לאפליקציה אין קשר לאף יצרן או רשת טעינה.

## דמו חי

**https://voltroute-ai-qnvj.onrender.com** (אתר סטטי, תמיד זמין)

© 2026 Shay Acoca, כל הזכויות שמורות (הקוד פתוח לקריאה, ללא רישיון לשימוש חוזר). נתוני העמדות © תורמי OpenStreetMap ‏(ODbL). קרדיטים לתמונות בדף Credits.

</div>
