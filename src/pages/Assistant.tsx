import { useState } from 'react';
import { Link } from 'react-router';
import { ask, askOnline, ONLINE_ENABLED, type Answer } from '../lib/assistant';
import { useStations } from '../lib/stations';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { PageHeader, Wrap, useVehicle } from '../components/ui';

const EXAMPLES: Record<string, string[]> = {
  en: ['Where can I find a compatible charger near me?', 'Which charger should I buy?', 'Can I reach Eilat?', 'Why is my battery draining fast?', 'How can I improve my range?', 'How do I protect my battery in summer?', 'Where should I put a charger in my garden?', 'When should I service my car?'],
  fr: ['Où trouver une borne compatible près de moi ?', 'Quelle borne acheter ?', 'Puis-je atteindre Eilat ?', 'Pourquoi ma batterie se vide rapidement ?', 'Comment améliorer mon autonomie ?', 'Comment protéger ma batterie en été ?', 'Où placer une borne dans mon jardin ?', 'Quand entretenir ma voiture ?'],
  he: ['איפה יש עמדה תואמת קרוב אליי?', 'איזה מטען ביתי לקנות?', 'האם אגיע לאילת?', 'למה הסוללה מתרוקנת מהר?', 'איך לשפר את הטווח?', 'איך להגן על הסוללה בקיץ?', 'איפה למקם עמדה בגינה?', 'מתי לעשות טיפול?'],
};

export default function Assistant() {
  const { t, lang } = useT();
  const { vehicle, soc, carUid, odometer } = useVehicle();
  const [busy, setBusy] = useState(false);
  const [stations] = useStations();
  const prices = useStore((s) => s.prices);
  const careLog = useStore((s) => (carUid ? s.care[carUid] : undefined));
  const [q, setQ] = useState('');
  const [chat, setChat] = useState<{ q: string; a: Answer }[]>([]);
  const [here, setHere] = useState<{ lat: number; lon: number }>();

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    setQ('');
    const ctx = { vehicle, socPct: soc, here, stations: stations.status === 'ready' ? stations.data.stations : [], prices, odometerKm: odometer, careLog };
    const local = ask(text, ctx);
    // Safety and data-driven answers always come from the local engine; the optional online model only handles general questions.
    let a = local;
    if (ONLINE_ENABLED && local.intent === 'help') {
      setBusy(true);
      a = (await askOnline(text, ctx)) ?? local;
      setBusy(false);
    }
    setChat((c) => [...c, { q: text, a }]);
  };

  return (
    <>
      <PageHeader eyebrow={t('ai')} title="Volt AI">An assistant for your car, working locally on VoltRoute’s stations, catalogue and calculators. It does not diagnose faults and never invents safety information.</PageHeader>
      <Wrap className="grid gap-6 pb-24 lg:grid-cols-[1fr_320px]">
        <section className="panel flex min-h-[60vh] flex-col p-4" aria-label="Conversation">
          <div className="flex-1 space-y-4" aria-live="polite" data-testid="chat">
            {!chat.length && <p className="text-titanium">{vehicle ? `Ready for your ${vehicle.brand} ${vehicle.model}.` : 'Tip: select your car first for precise answers.'}</p>}
            {chat.map((m, i) => (
              <div key={i} className="space-y-2">
                <p className="ms-auto w-fit max-w-[85%] rounded-2xl bg-electric px-4 py-2 text-sm text-white">{m.q}</p>
                <div className="max-w-[90%] rounded-2xl bg-obsidian px-4 py-3 text-sm leading-relaxed">
                  {m.a.text.map((l) => <p key={l} className="mt-1 first:mt-0">{l}</p>)}
                  {m.a.links && <div className="mt-2 flex flex-wrap gap-2">{m.a.links.map((l) => <Link key={l.to} to={l.to} className="text-electric underline-offset-4 hover:underline">{l.label} →</Link>)}</div>}
                </div>
              </div>
            ))}
          </div>
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(q); }}>
            <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ask')} aria-label={t('ask')} data-testid="ask-input" />
            <button className="btn btn-primary" disabled={busy}>{busy ? '…' : t('send')}</button>
          </form>
        </section>
        <aside className="space-y-3">
          <p className="label">Try</p>
          {(EXAMPLES[lang] ?? EXAMPLES.en!).map((e) => <button key={e} onClick={() => send(e)} className="panel block w-full p-3 text-start text-sm hover:border-titanium/30">{e}</button>)}
          <button className="btn btn-ghost w-full" onClick={() => navigator.geolocation?.getCurrentPosition((p) => setHere({ lat: p.coords.latitude, lon: p.coords.longitude }))}>{here ? '✓ Location shared' : t('locate')}</button>
          <p className="text-xs text-titanium">{ONLINE_ENABLED ? 'Local engine first; general questions may go to the configured online model (key kept server-side).' : 'Local mode (no online AI configured). Location stays in this browser.'}</p>
        </aside>
      </Wrap>
    </>
  );
}
