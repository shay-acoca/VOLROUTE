# VOLTROUTE AI

[English](README.md) · [Français](README.fr.md) · **עברית**

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

<div dir="rtl">

אפליקציית ווב לנהגי רכבים חשמליים בישראל: איפה לטעון, האם הרכב יגיע ליעד, כמה זמן זה לוקח וכמה זה עולה.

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
- **תלת־ממד בזמן אמת** (three.js): מודל רכב מקורי שמסתובב בגלילה ונעשה שקוף כדי להראות את הסוללה והמנועים.
- אנגלית, עברית, צרפתית, רוסית וערבית, עם פריסה מימין לשמאל.

## טכנולוגיות

</div>

<p><img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,threejs,vitest,githubactions" alt="TypeScript, React, Vite, Tailwind CSS, Three.js, Vitest, GitHub Actions" height="40"></p>

<div dir="rtl">

| שכבה | טכנולוגיות |
| --- | --- |
| אפליקציה | React 19, TypeScript, Vite, React Router, Tailwind CSS 4 |
| מפה ותלת־ממד | MapLibre GL עם אריחי OpenFreeMap, ‏three.js |
| נתונים | עמדות OpenStreetMap (עדכון שבועי), קטלוג רכבים שנבדק מול EV Database, ניתוב OSRM |
| בדיקות ואחסון | Vitest, Playwright, GitHub Actions, Render (אתר סטטי) |

## איך זה עובד

1. **הרכב שלכם.** הרכב ורמת הסוללה נשמרים בדפדפן (`src/lib/store.ts`). אין חשבון ואין חיבור לרכב: הרמה היא זו שהגדרתם.
2. **העמדות.** `scripts/fetch-stations.mjs` הופך נתוני OpenStreetMap ל-`public/data/stations.json`; ‏GitHub Action מרענן אותם כל שבוע.
3. **הדירוג.** `findChargers` ‏(`src/lib/core.ts`) בודק את התאמת המחבר וההספק של כל עמדה לרכב, מעריך את המרחק ואת הסוללה בהגעה, שומר רזרבה של 10%, ואז מדרג לפי המצב שנבחר ומסביר כל בחירה.
4. **הערכות.** `estimateCharge` נותן את הזמן והעלות עד 80%; ‏`quickTrip` ו-`planTrip` מעריכים את האנרגיה של נסיעה; ‏`recommendVehicles` ‏(`src/lib/insights.ts`) מדרג את הקטלוג רק לפי הנתונים שלו.
5. **תצוגה.** הדפים מציגים את התוצאות עם תגית המקור. מחירים מוצגים רק אם הם ממופים ב-OpenStreetMap; אחרת משתמשים בתעריפי ברירת המחדל, שאפשר לערוך, ומסמנים אותם כהערכה. זמינות בזמן אמת אף פעם לא מוצגת כידועה.

## ארכיטקטורה

</div>

```
src/
├── pages/        Home, Dashboard, MapPage, RoutePlanner, Vehicles, HomeCharging, Assistant, …
├── components/   UI kit (battery gauge, data tags, photo frames), 3D canvas, schematic
├── lib/          pure functions: compatibility, reach, charge time and cost, trips, recommendations, assistant rules
├── data/         vehicle catalogue, cities, home chargers, licensed photos with credits
└── three/        the 3D car built in code, camera keyframes
scripts/          station extraction from OpenStreetMap
```

<div dir="rtl">

החישובים ב-`src/lib` לא מכילים קוד ממשק, ולכן נבדקים בבדיקות יחידה בנפרד.

## הרצה מקומית

</div>

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # optional: refresh the stations from OpenStreetMap
```

<div dir="rtl">

לא צריך משתני סביבה.

## בדיקות

</div>

```bash
npm run typecheck
npm test             # 36 unit tests: calculators, recommendations, trip check, 3D keyframes
npm run build
npm run test:e2e     # 25 Playwright tests, desktop and mobile emulation
```

<div dir="rtl">

ה-CI מריץ את כולן בכל push. בדיקות הקצה לקצה בודקות גם שכל דף נכנס במסך טלפון בלי גלילה אופקית.

## מצב הפרויקט

**אפליקציה עובדת, גרסה 2, באוויר.** כתבתי את האפיון, בחרתי את מקורות הנתונים ובדקתי את התוצאות; עוזרי קוד מבוססי AI עזרו לכתוב ולבדוק חלק גדול מהקוד. אני עובר על כל שינוי ויכול להסביר כל חלק.

מגבלות ידועות: הכיסוי תלוי במה שמופה ב-OpenStreetMap, מחירים ידועים לעיתים רחוקות וזמינות אף פעם; נתוני הרכבים הם של הגרסאות האירופיות; רכב התלת־ממד הוא מודל גנרי מקורי, לא דגם מסוים. לאפליקציה אין קשר לאף יצרן או רשת טעינה.

## דמו חי

**https://voltroute-ai-qnvj.onrender.com** (אתר סטטי, תמיד זמין)

מאגר פרטי · © 2026 Shay Acoca, כל הזכויות שמורות. נתוני העמדות © תורמי OpenStreetMap ‏(ODbL). קרדיטים לתמונות בדף Credits.

</div>
