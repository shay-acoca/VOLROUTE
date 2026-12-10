import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink } from 'react-router';
import { LANGS, useT, type Key } from '../lib/i18n';
import { liteMode } from '../lib/prefs';
import { filmSound } from '../film/sound';
import { FILM_COPY } from '../film/copy';

/** Every door into the app, in the order a phone visitor looks for them. */
const ITEMS: [string, Key, string][] = [
  ['/', 'home', 'M3 11l9-8 9 8v10h-6v-6H9v6H3z'],
  ['/map', 'map', 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14'],
  ['/map?focus=search', 'searchShort', 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 3-4.35-4.35'],
  ['/route', 'route', 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12-10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h6M18 9v6a4 4 0 0 1-4 4H8'],
  ['/anatomy', 'anatomy', 'M4 15h16M6 15l1.5-5h9L18 15M7 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 5v5'],
  ['/vehicles', 'vehicles', 'M5 17h14l-1.5-6.5A2 2 0 0 0 15.6 9H8.4a2 2 0 0 0-1.9 1.5zM7 17v2m10-2v2'],
  ['/ai', 'ai', 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6'],
  ['/garage', 'garage', 'M3 21V9l9-6 9 6v12M7 21v-7h10v7'],
  ['/dashboard', 'dashboard', 'M4 13h6V4H4zm10 7h6V11h-6zM4 20h6v-4H4zm10-11h6V4h-6z'],
  ['/home-charging', 'homeCharging', 'M13 3 5 14h6l-1 7 8-11h-6z'],
  ['/battery', 'battery', 'M3 8h15v8H3zm15 3h3v2h-3M6 11v2m3-2v2'],
  ['/care', 'care', 'M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z'],
];
/** the desktop dropdown keeps its original list */
const DESKTOP: [string, Key][] = [
  ['/', 'home'], ['/anatomy', 'anatomy'], ['/map', 'map'], ['/vehicles', 'vehicles'], ['/route', 'route'], ['/home-charging', 'homeCharging'],
  ['/battery', 'battery'], ['/care', 'care'], ['/ai', 'ai'], ['/garage', 'garage'], ['/dashboard', 'dashboard'],
];

const desktopQuery = '(min-width: 1024px)';

function useDesktop() {
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && matchMedia(desktopQuery).matches);
  useEffect(() => {
    const mq = matchMedia(desktopQuery);
    const on = () => setDesktop(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return desktop;
}

const focusables = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,[tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);

/**
 * The menu behind "Menu". On phones and tablets it is a full-screen sheet (a modal dialog: focus
 * stays inside, Escape closes, the page behind does not scroll, notches and the home bar are left
 * clear); from 1024 px it is the dropdown under the header, as before.
 */
export function Menu({ open, onClose, inFilm, trigger }: { open: boolean; onClose: () => void; inFilm: boolean; trigger: RefObject<HTMLButtonElement | null> }) {
  const { t, lang, setLang } = useT();
  const desktop = useDesktop();
  const sheet = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLElement>(null);
  const lite = useSyncExternalStore(liteMode.subscribe, liteMode.get, () => false);
  const sound = useSyncExternalStore(
    (cb) => filmSound.subscribe(cb),
    () => filmSound.on,
    () => false,
  );
  const c = FILM_COPY[lang] ?? FILM_COPY.en;

  // the sheet: lock the page behind, move focus in, keep it there, Escape closes; focus goes back to the button
  useEffect(() => {
    if (!open) return;
    const root = (desktop ? drop.current : sheet.current) as HTMLElement | null;
    const back = trigger.current;
    if (!desktop) document.documentElement.classList.add('menu-open');
    const first = root ? focusables(root).find((el) => el.matches('[aria-current="page"]')) ?? focusables(root)[desktop ? 0 : 1] : undefined;
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        back?.focus();
        return;
      }
      if (e.key !== 'Tab' || desktop || !root) return;
      const list = focusables(root);
      if (!list.length) return;
      const a = list[0]!;
      const z = list[list.length - 1]!;
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      } else if (!root.contains(document.activeElement)) {
        e.preventDefault();
        a.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('menu-open');
    };
  }, [open, desktop, onClose, trigger]);

  if (!open) return null;

  if (desktop)
    return (
      <nav ref={drop} id="menu" aria-label="Main (menu)" className={`mx-auto grid max-w-[1440px] grid-cols-4 gap-1 px-4 pb-4 ${inFilm ? 'bg-[#030405]/92 pt-2 backdrop-blur' : ''}`}>
        {DESKTOP.map(([to, k]) => <NavLink key={to} to={to} className="rounded-xl px-3 py-2.5 text-sm text-titanium hover:bg-carbon hover:text-ice">{t(k)}</NavLink>)}
      </nav>
    );

  const close = () => {
    onClose();
    trigger.current?.focus();
  };
  // in a portal: the header's backdrop blur would otherwise make it the frame of this fixed sheet
  return createPortal(
    <div
      ref={sheet}
      id="menu"
      role="dialog"
      aria-modal="true"
      aria-label={t('menu')}
      data-testid="menu-sheet"
      className="fixed inset-0 z-50 flex flex-col bg-obsidian pe-[env(safe-area-inset-right)] ps-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)]"
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-titanium/10 px-4 sm:px-6">
        <Link to="/" onClick={onClose} className="wordmark inline-flex min-h-11 items-center whitespace-nowrap" aria-label="VOLTROUTE AI, home">
          <span>VOLTROUTE<span className="text-electric"> AI</span></span>
        </Link>
        <button type="button" onClick={close} className="btn btn-ghost !min-h-11 !px-4" data-testid="menu-close">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
          {t('close')}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
        <nav aria-label="Main (menu)">
          <ul className="grid grid-cols-1 gap-1 min-[420px]:grid-cols-2 md:grid-cols-3">
            {ITEMS.map(([to, k, d]) => {
              const icon = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-electric"><path d={d} /></svg>;
              const cls = 'flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors';
              return (
                <li key={to}>
                  {/* the search entry opens the map with its search field focused: never "current" */}
                  {to.includes('?') ? (
                    <Link to={to} onClick={onClose} className={`${cls} text-titanium hover:bg-carbon hover:text-ice`}>{icon}{t(k)}</Link>
                  ) : (
                    <NavLink to={to} end onClick={onClose} className={({ isActive }) => `${cls} ${isActive ? 'bg-carbon text-ice' : 'text-titanium hover:bg-carbon hover:text-ice'}`}>{icon}{t(k)}</NavLink>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <section className="mt-6 border-t border-titanium/10 pt-5" aria-labelledby="menu-lang">
          <h2 id="menu-lang" className="label">{t('language')}</h2>
          <div className="mt-3 grid grid-cols-5 gap-1" role="group" aria-labelledby="menu-lang">
            {LANGS.map((l) => (
              <button key={l.id} type="button" lang={l.id} onClick={() => setLang(l.id)} aria-pressed={lang === l.id} className={`min-h-11 rounded-lg text-sm ${lang === l.id ? 'bg-electric-strong text-white' : 'bg-carbon text-titanium'}`}>
                {l.label}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-6 border-t border-titanium/10 pt-5" aria-labelledby="menu-settings">
          <h2 id="menu-settings" className="label">{t('settings')}</h2>
          <div className="mt-2 divide-y divide-titanium/10" data-sound-control>
            <Switch label={c.sound} hint={c.soundLabel} on={sound} onChange={() => filmSound.toggle()} testId="menu-sound" />
            <Switch label={c.lite} on={lite} onChange={() => liteMode.choose(!lite)} testId="menu-lite" />
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}

function Switch({ label, hint, on, onChange, testId }: { label: string; hint?: string; on: boolean; onChange: () => void; testId: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onChange} className="flex min-h-14 w-full items-center justify-between gap-4 text-start" data-testid={testId}>
      <span>
        <span className="block text-[15px] text-ice">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-titanium">{hint}</span>}
      </span>
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-electric-strong' : 'bg-titanium/25'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-[inset-inline-start] ${on ? 'start-6' : 'start-1'}`} />
      </span>
    </button>
  );
}
