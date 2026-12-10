/**
 * After the film: press and hold to launch the VOLTROUTE GT from 0 to 100 km/h. The time is the concept
 * car's demo figure; the picture leans in, the air streaks and (with sound on) the drive whines while
 * the button is held, and everything settles when it is let go: the car brakes at about 1 g and the
 * motors put part of the energy back. The power and energy readouts come from `drive.ts`.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useT, type Lang } from '../lib/i18n';
import { DEMO_CAR } from './story';
import { filmSound } from './sound';
import { addEnergyWh, batteryPowerKw, BRAKE_KMH_PER_S } from './drive';
import { reducedMotion } from './Film';

const COPY: Record<Lang, { label: string; title: string; text: string; hold: string; demo: string; aria: string; power: string; energy: string; regen: string }> = {
  en: { power: 'Battery', energy: 'Net energy', regen: 'Regen', label: '0–100 km/h · press and hold', title: '{s} seconds.', text: 'Press and hold. Let go to brake.', hold: 'Hold', demo: 'Demo data', aria: 'Demo: press and hold the button, or the space bar while it has focus, to go from 0 to 100 km/h' },
  fr: { power: 'Batterie', energy: 'Énergie nette', regen: 'Régénération', label: '0–100 km/h · appui long', title: '{s} secondes.', text: 'Appuyez et tenez. Relâchez pour freiner.', hold: 'Tenir', demo: 'Données de démo', aria: 'Démonstration : maintenez le bouton, ou la barre d’espace quand il a le focus, pour passer de 0 à 100 km/h' },
  he: { power: 'סוללה', energy: 'אנרגיה נטו', regen: 'רגנרציה', label: '0–100 קמ״ש · לחיצה ארוכה', title: '{s} שניות.', text: 'לחצו והחזיקו. שחררו כדי לבלום.', hold: 'החזק', demo: 'נתוני הדגמה', aria: 'הדגמה: החזיקו את הכפתור, או את מקש הרווח כשהוא בפוקוס, כדי להאיץ מ-0 ל-100 קמ״ש' },
  ru: { power: 'Батарея', energy: 'Энергия, нетто', regen: 'Рекуперация', label: '0–100 км/ч · удерживайте', title: '{s} секунды.', text: 'Нажмите и держите. Отпустите, чтобы затормозить.', hold: 'Держать', demo: 'Демо-данные', aria: 'Демонстрация: удерживайте кнопку или пробел, когда она в фокусе, чтобы разогнаться с 0 до 100 км/ч' },
  ar: { power: 'البطارية', energy: 'صافي الطاقة', regen: 'استرجاع', label: '0–100 كم/س · اضغط مطولًا', title: '{s} ثانية.', text: 'اضغط واستمر. ارفع إصبعك للكبح.', hold: 'اضغط', demo: 'بيانات تجريبية', aria: 'عرض: اضغط مطولًا على الزر، أو على مفتاح المسافة عند التركيز عليه، للانطلاق من 0 إلى 100 كم/س' },
};

const T = DEMO_CAR.zeroTo100; // seconds, demo figure
const ARC = 2 * Math.PI * 52 * 0.75; // the gauge: three quarters of a circle, r = 52

export function Launch() {
  const { lang } = useT();
  const c = COPY[lang] ?? COPY.en;
  const nf = useMemo(() => new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), [lang]);
  const [held, setHeld] = useState(false);
  const holding = useRef(false);
  const root = useRef<HTMLElement>(null);
  const pic = useRef<HTMLImageElement>(null);
  const air = useRef<HTMLDivElement>(null);
  const speedEl = useRef<HTMLSpanElement>(null);
  const timeEl = useRef<HTMLSpanElement>(null);
  const arc = useRef<SVGCircleElement>(null);
  const powerEl = useRef<HTMLSpanElement>(null);
  const energyEl = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let t = 0; // seconds of throttle
    let v = 0; // km/h
    let best = 0;
    let wh = 0; // net energy at the battery since the launch began
    const still = reducedMotion();
    const kw = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, { maximumFractionDigits: 0, signDisplay: 'exceptZero' });
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const v0 = v;
      if (holding.current) {
        if (v === 0) wh = 0;
        t = Math.min(T, t + dt);
        // an electric drive pulls hardest from standstill, then eases as power takes over from torque
        v = 100 * (1 - Math.pow(1 - t / T, 1.35));
        if (t >= T) best = T;
      } else if (v > 0) {
        v = Math.max(0, v - dt * BRAKE_KMH_PER_S);
        t = T * (1 - Math.pow(1 - v / 100, 1 / 1.35));
      } else {
        filmSound.drive(null);
        return;
      }
      const k = v / 100;
      const p = dt > 0 ? batteryPowerKw(v, (v - v0) / 3.6 / dt) : 0;
      wh = addEnergyWh(wh, p, dt);
      filmSound.drive(v);
      if (powerEl.current) {
        powerEl.current.textContent = `${kw.format(Math.round(p))} kW${p < -1 ? ` · ${c.regen}` : ''}`;
        powerEl.current.dataset.regen = p < -1 ? '1' : '0';
      }
      if (energyEl.current) energyEl.current.textContent = `${kw.format(Math.round(wh))} Wh`;
      if (speedEl.current) speedEl.current.textContent = String(Math.round(v)).padStart(3, '0');
      if (timeEl.current) timeEl.current.textContent = `${nf.format(best || t)} s`;
      if (arc.current) arc.current.style.strokeDashoffset = String(ARC * (1 - k));
      if (pic.current && !still) {
        const shake = holding.current ? k * 1.6 : 0;
        pic.current.style.transform = `scale(${(1 + 0.07 * k).toFixed(4)}) translate3d(${((Math.random() - 0.5) * shake).toFixed(2)}px, ${((Math.random() - 0.5) * shake).toFixed(2)}px, 0)`;
      }
      if (air.current) air.current.style.opacity = (still ? 0 : k * 0.9).toFixed(3);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      filmSound.drive(null);
    };
  }, [nf, lang, c.regen]);

  const press = (on: boolean) => {
    holding.current = on;
    setHeld(on);
  };

  return (
    <section ref={root} aria-label={c.aria} className="relative h-svh min-h-[560px] overflow-hidden bg-[#030405]" data-testid="launch">
      <img ref={pic} src="/film/07-motion.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80 will-change-transform" />
      <div ref={air} className="launch-air absolute inset-0" style={{ opacity: 0 }} aria-hidden />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(3_4_5/0.75)_0%,transparent_30%,transparent_55%,rgb(3_4_5/0.9)_100%)]" aria-hidden />

      <div className="relative mx-auto flex h-full max-w-[1440px] flex-col px-6 pb-10 pt-28 lg:px-10 lg:pb-12">
        <div className="text-center">
          <p className="film-logo text-ice">VOLTROUTE GT</p>
          <p className="film-mono mt-3">{c.label}</p>
        </div>

        <div className="mt-auto grid items-end gap-8 sm:grid-cols-3">
          {/* the gauge */}
          <div className="flex items-end gap-4" aria-live="off">
            <div className="relative h-[124px] w-[124px]">
              <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-[225deg]" aria-hidden>
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(236 235 230 / 0.16)" strokeWidth="1.5" strokeDasharray={`${ARC} 999`} />
                <circle ref={arc} cx="60" cy="60" r="52" fill="none" stroke="var(--color-ice)" strokeWidth="2" strokeDasharray={`${ARC} 999`} style={{ strokeDashoffset: ARC }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span ref={speedEl} className="font-[family-name:var(--font-mono)] text-[30px] font-medium tracking-wide [font-stretch:80%]">000</span>
                <span className="film-mono !text-[10px]">km/h</span>
              </div>
            </div>
            <div className="film-mono space-y-1 pb-2">
              <p><span ref={timeEl}>{nf.format(0)} s</span></p>
              <p className="text-titanium">{c.power} <span ref={powerEl} className="text-ice data-[regen=1]:text-electric" data-testid="launch-power">0 kW</span></p>
              <p className="text-titanium">{c.energy} <span ref={energyEl} className="text-ice">0 Wh</span></p>
            </div>
          </div>

          {/* the button */}
          <div className="flex justify-center">
            <button
              type="button"
              className={`launch-hold ${held ? 'is-held' : ''}`}
              aria-pressed={held}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                press(true);
              }}
              onPointerUp={() => press(false)}
              onPointerCancel={() => press(false)}
              onLostPointerCapture={() => press(false)}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  press(true);
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') press(false);
              }}
              onBlur={() => press(false)}
              onContextMenu={(e) => e.preventDefault()}
              data-testid="launch-hold"
            >
              {c.hold}
            </button>
          </div>

          {/* the figure */}
          <div className="text-start sm:text-end">
            <p className="film-statement sm:ms-auto">{c.title.replace('{s}', nf.format(T))}</p>
            <p className="film-lede !mt-3 sm:ms-auto">{c.text}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-titanium"><span className="inline-block h-1 w-1 rounded-full bg-amber" />{c.demo}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
