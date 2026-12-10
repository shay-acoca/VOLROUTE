import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { LANGS, useT, type Key } from './lib/i18n';
import { activeCar, useStore } from './lib/store';
import { vehicleById } from './data/vehicles';
import { Home } from './pages/Home';
import { DemoTour } from './components/DemoTour';
import { Credits } from './pages/Credits';
import { Menu } from './components/Menu';

const MapPage = lazy(() => import('./pages/MapPage'));
const Anatomy = lazy(() => import('./pages/Anatomy'));
const Vehicles = lazy(() => import('./pages/Vehicles'));
const RoutePlanner = lazy(() => import('./pages/RoutePlanner'));
const HomeCharging = lazy(() => import('./pages/HomeCharging'));
const Visualizer = lazy(() => import('./pages/Visualizer'));
const Battery = lazy(() => import('./pages/Battery'));
const Care = lazy(() => import('./pages/Care'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Garage = lazy(() => import('./pages/Garage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));

const FILM_NAV: [string, Key][] = [['/map', 'map'], ['/route', 'route'], ['/anatomy', 'anatomy']];
const MAIN_NAV: [string, Key][] = [['/map', 'map'], ['/route', 'route'], ['/vehicles', 'vehicles'], ['/dashboard', 'dashboard']];
const MOBILE: [string, Key, string][] = [['/', 'home', 'M3 11l9-8 9 8v10h-6v-6H9v6H3z'], ['/map', 'map', 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14'], ['/garage', 'garage', 'M5 17h14l-1.5-6.5A2 2 0 0 0 15.6 9H8.4a2 2 0 0 0-1.9 1.5zM7 17v2m10-2v2'], ['/ai', 'ai', 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6'], ['/dashboard', 'profile', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0']];

class Boundary extends Component<{ children: ReactNode; resetKey: string }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: undefined });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center" role="alert">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="mt-4 text-3xl font-semibold">This part of VoltRoute could not load.</h1>
        <p className="mt-3 text-titanium">{this.state.error.message}</p>
        <button className="btn btn-primary mt-8" onClick={() => location.reload()}>Reload</button>
      </div>
    );
  }
}

/** True while the home film fills the screen: the chrome steps back (minimal header, no bottom bar). */
function useInFilm(onHome: boolean) {
  const [inFilm, setInFilm] = useState(onHome);
  useEffect(() => {
    if (!onHome) {
      setInFilm(false);
      return;
    }
    let raf = 0;
    const check = () => {
      raf = 0;
      const after = document.getElementById('after-film');
      setInFilm(after ? after.getBoundingClientRect().top > innerHeight * 0.4 : true);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [onHome]);
  return inFilm;
}

/** True while a text field has the focus on a phone: the on-screen keyboard is up, the bottom bar steps aside. */
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isText = (el: EventTarget | null) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color'].includes(el.type));
    const on = (e: FocusEvent) => setTyping(isText(e.target));
    const off = (e: FocusEvent) => !isText(e.relatedTarget) && setTyping(false);
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => {
      document.removeEventListener('focusin', on);
      document.removeEventListener('focusout', off);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('typing', typing);
  }, [typing]);
  return typing;
}

export function App() {
  const { t, lang, setLang } = useT();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenu(false), []);
  const typing = useTyping();
  const car = useStore(activeCar);
  const demo = useStore((s) => s.demo);
  const v = vehicleById(car?.vehicleId);
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  const onHome = loc.pathname === '/';
  const inFilm = useInFilm(onHome);

  return (
    <div className="min-h-svh pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 btn btn-primary">Skip to content</a>
      <header className={`sticky top-0 z-40 transition-colors duration-500 ${inFilm ? 'border-b border-transparent bg-gradient-to-b from-[#030405]/85 to-transparent' : 'border-b border-titanium/10 bg-obsidian/95 backdrop-blur'}`}>
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-6 [@media(max-height:500px)]:h-14">
          <Link to="/" className="wordmark inline-flex min-h-11 shrink-0 items-center whitespace-nowrap tap:!min-h-11" aria-label="VOLTROUTE AI, home">
            <span>VOLTROUTE<span className="text-electric"> AI</span></span>
          </Link>
          {/* a few doors into the app beside the name; the whole list is under More */}
          <nav aria-label="Main" className="ms-8 hidden items-center gap-6 text-[14px] text-titanium min-[1440px]:flex">
            {(inFilm ? FILM_NAV : MAIN_NAV).map(([to, k]) => (
              <NavLink key={to} to={to} className={({ isActive }) => `whitespace-nowrap transition-colors ${isActive ? 'text-ice' : 'hover:text-ice'}`}>{t(k)}</NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            {v && <Link to="/garage" className="hidden max-w-40 truncate border border-titanium/20 px-3 py-1.5 text-xs text-titanium md:block tap:py-[13px]" title={t('myVehicle')}>{v.brand} {v.model}</Link>}
            <Link to="/map" className="btn btn-primary !min-h-10 whitespace-nowrap !px-4 max-[479px]:!hidden sm:!px-5 tap:!min-h-11" data-testid="find-charger">{t('findCharger')}</Link>
            <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="field !hidden !min-h-10 !w-auto !rounded-none !px-2 text-xs sm:!block tap:!min-h-11">
              {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
            <button ref={menuButton} className="btn btn-ghost !min-h-10 !px-4 tap:!min-h-11" aria-expanded={menu} aria-controls="menu" aria-haspopup="true" onClick={() => setMenu((m) => !m)} data-testid="menu-button">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="lg:hidden"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              <span className="lg:hidden">{t('menu')}</span>
              <span className="max-lg:hidden">{t('more')}</span>
            </button>
          </div>
        </div>
        <Menu open={menu} onClose={closeMenu} inFilm={inFilm} trigger={menuButton} />
      </header>
      {demo && <p className="bg-amber/15 px-4 py-1.5 text-center text-xs text-amber" role="status">{t('demo')}: fictional garage, charges and dates.</p>}

      <main id="main">
        <Boundary resetKey={loc.pathname}>
          <Suspense
            fallback={
              <div className="px-6 py-24 text-center" role="status">
                <p className="mono text-titanium">{t('loading')}</p>
                <span className="mx-auto mt-3 block h-px w-40 overflow-hidden bg-titanium/20"><span className="block h-full origin-left animate-[load_1.2s_ease-in-out_infinite] bg-electric" /></span>
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/anatomy" element={<Anatomy />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/vehicles" element={<Vehicles />} />
              <Route path="/vehicles/:id" element={<Vehicles />} />
              <Route path="/route" element={<RoutePlanner />} />
              <Route path="/home-charging" element={<HomeCharging />} />
              <Route path="/home-charging/visualizer" element={<Visualizer />} />
              <Route path="/battery" element={<Battery />} />
              <Route path="/care" element={<Care />} />
              <Route path="/ai" element={<Assistant />} />
              <Route path="/garage" element={<Garage />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/credits" element={<Credits />} />
              <Route path="*" element={<div className="px-6 py-24 text-center"><h1 className="text-3xl font-semibold">Page not found</h1><Link to="/map" className="btn btn-primary mt-6">{t('findCharger')}</Link></div>} />
            </Routes>
          </Suspense>
        </Boundary>
      </main>

      <DemoTour />
      <footer className="overflow-hidden border-t border-titanium/10 bg-carbon/40 px-6 pt-10 text-xs text-titanium/70">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 sm:flex-row sm:justify-between">
          <p>VOLTROUTE AI — {t('slogan')} A portfolio project by Shay Acoca. Not affiliated with any manufacturer or charging network.</p>
          <p>Map data © OpenStreetMap contributors (ODbL) · Tiles OpenFreeMap · Routing OSRM · Vehicle data checked against EV Database · <Link to="/credits" className="underline">{t('credits')}</Link></p>
        </div>
        <p className="footer-mark mx-auto mt-10 max-w-[1440px] select-none text-center" aria-hidden>VOLTROUTE</p>
      </footer>

      {/* steps aside during the film and while the on-screen keyboard is up */}
      <nav aria-label="Main (mobile)" className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-titanium/10 bg-obsidian/95 pb-[env(safe-area-inset-bottom)] pe-[env(safe-area-inset-right)] ps-[env(safe-area-inset-left)] backdrop-blur transition-transform duration-500 lg:hidden ${inFilm || typing ? 'translate-y-full' : ''}`} inert={inFilm || typing}>
        {MOBILE.map(([to, k, d]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] min-[360px]:text-[11px] [@media(max-height:500px)]:min-h-11 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:gap-1.5 ${isActive ? 'text-electric' : 'text-titanium'}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
            {t(k)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
