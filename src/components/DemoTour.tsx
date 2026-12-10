import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { getState, loadDemo, setVehicle } from '../lib/store';
import { useT } from '../lib/i18n';

const KEY = 'voltroute:demo-step';
const STEPS: { to: string; title: string; text: string; run?: () => void }[] = [
  { to: '/vehicles/tesla-model-y-rwd-2022', title: 'Select a Tesla', text: 'Model Y RWD is now your car: the whole app adapts to its connectors, battery and range.', run: () => setVehicle('tesla-model-y-rwd-2022') },
  { to: '/map?soc=35', title: 'Find a charger', text: 'Stations from OpenStreetMap, ranked for your car at 35%. Switch between Nearest, Fastest, Lowest known price and Best match.' },
  { to: '/map?soc=35', title: 'Check compatibility', text: 'Open a station: connectors, usable power, arrival battery, charge time, cost and the reasons behind each verdict.' },
  { to: '/route?from=jerusalem&to=eilat', title: 'Plan a trip', text: 'Jerusalem → Eilat: press “Plan the trip” to see the stops, the battery curve and the assumptions.' },
  { to: '/home-charging', title: 'Compare home chargers', text: 'Choose where you park and how you drive; the recommender explains each pick and never defaults to the most expensive.' },
  { to: '/home-charging/visualizer', title: 'Simulate an installation', text: 'Upload a photo of your wall or parking space and place a charger on it. The photo stays on your device.' },
  { to: '/battery', title: 'Battery health', text: 'SOC versus SOH, guides for your battery chemistry and the Energy Optimizer.' },
  { to: '/dashboard', title: 'Dashboard', text: 'Demo garage data (clearly flagged): spending, charging history, maintenance and calculators.', run: () => !getState().demo && loadDemo() },
];

export function startDemo() {
  try { sessionStorage.setItem(KEY, '0'); } catch { /* ignore */ }
  window.dispatchEvent(new Event('voltroute:demo'));
}

export function DemoTour() {
  const { t } = useT();
  const nav = useNavigate();
  const read = () => { try { const v = sessionStorage.getItem(KEY); return v === null ? -1 : Number(v); } catch { return -1; } };
  const [step, setStep] = useState(read);
  useEffect(() => {
    const on = () => setStep(read());
    window.addEventListener('voltroute:demo', on);
    return () => window.removeEventListener('voltroute:demo', on);
  }, []);
  useEffect(() => {
    if (step < 0) return;
    const s = STEPS[step];
    if (!s) return;
    s.run?.();
    nav(s.to);
    try { sessionStorage.setItem(KEY, String(step)); } catch { /* ignore */ }
  }, [step, nav]);
  if (step < 0 || !STEPS[step]) return null;
  const s = STEPS[step];
  const close = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setStep(-1); };
  return (
    <aside className="panel fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-lg p-4 shadow-2xl lg:bottom-6" aria-label={t('demoTour')} data-testid="demo-tour">
      <div className="flex items-center justify-between text-xs text-titanium"><span>{t('demoTour')} · {step + 1}/{STEPS.length}</span><button onClick={close} aria-label={t('close')} className="-me-2 grid min-h-8 min-w-8 place-items-center tap:min-h-11 tap:min-w-11">✕</button></div>
      <p className="mt-1 font-semibold">{s.title}</p>
      <p className="mt-1 text-sm text-titanium">{s.text}</p>
      <div className="mt-3 flex justify-between gap-2">
        <button className="btn btn-ghost !min-h-9 text-xs tap:!min-h-11" disabled={step === 0} onClick={() => setStep(step - 1)}>{t('prev')}</button>
        {step < STEPS.length - 1 ? <button className="btn btn-primary !min-h-9 text-xs tap:!min-h-11" onClick={() => setStep(step + 1)}>{t('next')}</button> : <button className="btn btn-primary !min-h-9 text-xs tap:!min-h-11" onClick={close}>{t('close')}</button>}
      </div>
    </aside>
  );
}
