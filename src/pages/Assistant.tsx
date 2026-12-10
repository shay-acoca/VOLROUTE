import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ask, askOnline, ONLINE_ENABLED, type Answer } from '../lib/assistant';
import { useStations } from '../lib/stations';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { DataTag, PageHeader, Wrap, useVehicle } from '../components/ui';

/** Topic → index of the matching example question, in every language. */
const TOPICS: [string, number][] = [['Range', 4], ['Charging', 1], ['Trips', 2], ['Battery care', 5], ['Consumption', 3], ['Compatibility', 0]];
const LIMITS = [
  'Not connected to your car: the battery level and mileage are the ones you enter.',
  'Live availability is never known; prices only when they are mapped on OpenStreetMap.',
  'Ranges, times and costs are estimates from WLTP figures and the conditions you set.',
  'No fault diagnosis and no high-voltage instructions: those are for a qualified technician.',
];

const EXAMPLES: Record<string, string[]> = {
  en: ['Where can I find a compatible charger near me?', 'Which charger should I buy?', 'Can I reach Eilat?', 'Why is my battery draining fast?', 'How can I improve my range?', 'How do I protect my battery in summer?', 'Where should I put a charger in my garden?', 'When should I service my car?', 'How does fast charging work?', 'How do I use the 3D film and the launch demo?'],
  fr: ['Où trouver une borne compatible près de moi ?', 'Quelle borne acheter ?', 'Puis-je atteindre Eilat ?', 'Pourquoi ma batterie se vide rapidement ?', 'Comment améliorer mon autonomie ?', 'Comment protéger ma batterie en été ?', 'Où placer une borne dans mon jardin ?', 'Quand entretenir ma voiture ?', 'Comment fonctionne la recharge rapide ?', 'Comment utiliser le film 3D et la simulation ?'],
  he: ['איפה יש עמדה תואמת קרוב אליי?', 'איזה מטען ביתי לקנות?', 'האם אגיע לאילת?', 'למה הסוללה מתרוקנת מהר?', 'איך לשפר את הטווח?', 'איך להגן על הסוללה בקיץ?', 'איפה למקם עמדה בגינה?', 'מתי לעשות טיפול?', 'איך עובדת טעינה מהירה?', 'איך משתמשים בסימולציה בתלת-ממד?'],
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
  const last = useRef<HTMLDivElement>(null);
  // a new answer comes into view (phones: above the field and the bottom bar)
  useEffect(() => {
    if (chat.length) last.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [chat.length]);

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
      <PageHeader eyebrow={t('ai')} title="Volt AI">Plain answers about range, charging, trips, battery care and compatibility, built from VOLTROUTE’s stations, catalogue and calculators. It explains each recommendation and says what it cannot know.</PageHeader>
      {/* phones: topics first, then the conversation with its field kept above the bottom bar, then the limits;
          desktop: the conversation on the left, topics and limits on the right */}
      <Wrap className="grid gap-6 pb-24 lg:grid-cols-[1fr_320px] lg:grid-rows-[auto_1fr] lg:gap-y-5">
        <div className="lg:col-start-2 lg:row-start-1">
          <p className="label">Ask about</p>
          <div className="mt-2 flex flex-wrap gap-2" data-testid="topics">
            {TOPICS.map(([label, i]) => {
              const q = (EXAMPLES[lang] ?? EXAMPLES.en!)[i]!;
              return <button key={label} onClick={() => send(q)} title={q} className="rounded-full border border-titanium/20 px-3 py-1.5 text-sm text-ice hover:border-electric hover:text-electric tap:min-h-11">{label}</button>;
            })}
          </div>
        </div>
        <section className="panel flex min-h-[38svh] flex-col p-4 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-[60vh]" aria-label="Conversation">
          <div className="flex-1 space-y-4" aria-live="polite" data-testid="chat">
            {!chat.length && <p className="text-titanium">{vehicle ? `Ready for your ${vehicle.brand} ${vehicle.model}.` : 'Tip: select your car first for precise answers.'}</p>}
            {chat.map((m, i) => (
              <div key={i} className="space-y-2" ref={i === chat.length - 1 ? last : undefined}>
                <p className="ms-auto w-fit max-w-[85%] rounded-2xl bg-electric-strong px-4 py-2 text-sm text-white">{m.q}</p>
                <div className="max-w-[90%] rounded-2xl bg-obsidian px-4 py-3 text-sm leading-relaxed">
                  {m.a.text.map((l) => <p key={l} className="mt-1 first:mt-0">{l}</p>)}
                  {m.a.links && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{m.a.links.map((l) => <Link key={l.to} to={l.to} className="inline-flex items-center text-electric underline-offset-4 hover:underline tap:min-h-11">{l.label} →</Link>)}</div>}
                </div>
              </div>
            ))}
          </div>
          <form className="chat-compose mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(q); }}>
            <input className="field min-w-0" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ask')} aria-label={t('ask')} enterKeyHint="send" autoComplete="off" data-testid="ask-input" />
            <button className="btn btn-primary shrink-0" disabled={busy}>{busy ? '…' : t('send')}</button>
          </form>
        </section>
        <aside className="space-y-5 lg:col-start-2 lg:row-start-2 lg:self-start">
          <details className="panel p-3 text-sm">
            <summary className="cursor-pointer text-titanium tap:py-3">More questions</summary>
            <div className="mt-2 space-y-2">{(EXAMPLES[lang] ?? EXAMPLES.en!).slice(6).map((e) => <button key={e} onClick={() => send(e)} className="block w-full rounded-xl bg-obsidian p-2.5 text-start hover:text-electric tap:p-3">{e}</button>)}</div>
          </details>
          <button className="btn btn-ghost w-full" onClick={() => navigator.geolocation?.getCurrentPosition((p) => setHere({ lat: p.coords.latitude, lon: p.coords.longitude }))}>{here ? '✓ Location shared' : t('locate')}</button>
          <section className="panel p-4" aria-label="Limits" data-testid="ai-limits">
            <p className="label">What Volt AI does not know</p>
            <ul className="mt-2 space-y-2 text-sm text-titanium">{LIMITS.map((l) => <li key={l}>· {l}</li>)}</ul>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-titanium"><DataTag kind="estimate" /> <DataTag kind="mapped" /> <DataTag kind="catalogue" /></p>
            <p className="mt-3 text-xs text-titanium">{ONLINE_ENABLED ? 'Local rules first; general questions may go to the configured online model (key kept server-side).' : 'Answers come from local rules over the app’s data. Nothing you type leaves this browser.'}</p>
          </section>
        </aside>
      </Wrap>
    </>
  );
}
