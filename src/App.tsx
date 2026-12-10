import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { LANGS, useT, type Key } from './lib/i18n';
import { activeCar, useStore } from './lib/store';
import { vehicleById } from './data/vehicles';
import { Home } from './pages/Home';
import { DemoTour } from './components/DemoTour';
import { Credits } from './pages/Credits';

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

const NAV: [string, Key][] = [
  ['/', 'home'], ['/anatomy', 'anatomy'], ['/map', 'map'], ['/vehicles', 'vehicles'], ['/route', 'route'], ['/home-charging', 'homeCharging'],
  ['/battery', 'battery'], ['/care', 'care'], ['/ai', 'ai'], ['/garage', 'garage'], ['/dashboard', 'dashboard'],
];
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

export function App() {
  const { t, lang, setLang } = useT();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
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
    <div className="min-h-svh pb-20 lg:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 btn btn-primary">Skip to content</a>
      <header className={`sticky top-0 z-40 transition-colors duration-500 ${inFilm ? 'border-b border-transparent bg-gradient-to-b from-[#030405]/85 to-transparent' : 'border-b border-titanium/10 bg-obsidian/95 backdrop-blur'}`}>
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" className="wordmark shrink-0 whitespace-nowrap" aria-label="VOLTROUTE AI, home">
            VOLTROUTE<span className="text-electric"> AI</span>
          </Link>
          {/* a few doors into the app beside the name; the whole list is under More */}
          <nav aria-label="Main" className="ms-8 hidden items-center gap-6 text-[14px] text-titanium min-[1440px]:flex">
            {(inFilm ? FILM_NAV : MAIN_NAV).map(([to, k]) => (
              <NavLink key={to} to={to} className={({ isActive }) => `whitespace-nowrap transition-colors ${isActive ? 'text-ice' : 'hover:text-ice'}`}>{t(k)}</NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            {v && <Link to="/garage" className="hidden max-w-40 truncate border border-titanium/20 px-3 py-1.5 text-xs text-titanium md:block" title={t('myVehicle')}>{v.brand} {v.model}</Link>}
            <Link to="/map" className="btn btn-primary !min-h-10 whitespace-nowrap !px-4 max-[479px]:!hidden sm:!px-5" data-testid="find-charger">{t('findCharger')}</Link>
            <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="field !hidden !min-h-10 !w-auto !rounded-none !px-2 text-xs sm:!block">
              {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
            <button className="btn btn-ghost !min-h-10 !px-4" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu((m) => !m)}>{t('more')}</button>
          </div>
        </div>
        {menu && (
          <nav id="menu" aria-label="Main (menu)" className={`mx-auto grid max-w-[1440px] grid-cols-2 gap-1 px-4 pb-4 sm:grid-cols-3 ${inFilm ? 'bg-[#030405]/92 pt-2 backdrop-blur lg:grid-cols-4' : 'lg:grid-cols-4'}`}>
            {NAV.map(([to, k]) => <NavLink key={to} to={to} className="rounded-xl px-3 py-2.5 text-sm text-titanium hover:bg-carbon hover:text-ice">{t(k)}</NavLink>)}
            <div className="col-span-full flex gap-1 pt-2 sm:hidden" role="group" aria-label="Language (menu)">
              {LANGS.map((l) => <button key={l.id} onClick={() => setLang(l.id)} aria-pressed={lang === l.id} className={`flex-1 rounded-lg py-2 text-xs ${lang === l.id ? 'bg-electric-strong text-white' : 'bg-carbon text-titanium'}`}>{l.label}</button>)}
            </div>
          </nav>
        )}
      </header>
      {demo && <p className="bg-amber/15 px-4 py-1.5 text-center text-xs text-amber" role="status">{t('demo')}: fictional garage, charges and dates.</p>}

      <main id="main">
        <Boundary resetKey={loc.pathname}>
          <Suspense fallback={<p className="px-6 py-24 text-center text-titanium">{t('loading')}</p>}>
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

      <nav aria-label="Main (mobile)" className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-titanium/10 bg-obsidian/95 pb-[env(safe-area-inset-bottom)] backdrop-blur transition-transform duration-500 lg:hidden ${inFilm ? 'translate-y-full' : ''}`} inert={inFilm}>
        {MOBILE.map(([to, k, d]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] ${isActive ? 'text-electric' : 'text-titanium'}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
            {t(k)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
