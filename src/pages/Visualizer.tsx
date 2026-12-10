import { useEffect, useRef, useState } from 'react';
import { HOME_CHARGERS } from '../data/chargers';
import { ChargerArt } from '../components/ChargerArt';
import { Note, PageHeader, Wrap } from '../components/ui';

interface Placement { x: number; y: number; scale: number; rotate: number; color: string; model: string }
const KEY = 'voltroute:visualizer';
const DEFAULT: Placement = { x: 0.5, y: 0.55, scale: 1, rotate: 0, color: '#C3CBD4', model: HOME_CHARGERS[0]!.id };
const COLORS = ['#C3CBD4', '#F4F7FA', '#15191E', '#3984FF', '#39D98A'];

export default function Visualizer() {
  const [photo, setPhoto] = useState<string>();
  const [p, setP] = useState<Placement>(() => {
    try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULT; }
  });
  const [split, setSplit] = useState(100);
  const stage = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const drag = useRef(false);
  const charger = HOME_CHARGERS.find((c) => c.id === p.model) ?? HOME_CHARGERS[0]!;

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } }, [p]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const move = (e: React.PointerEvent) => {
    if (!drag.current || !stage.current) return;
    const r = stage.current.getBoundingClientRect();
    setP((q) => ({ ...q, x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }));
  };

  const save = async () => {
    const st = stage.current;
    const svg = art.current?.querySelector('svg');
    if (!st || !photo || !svg) return;
    const img = await loadImage(photo);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const k = img.naturalWidth / st.clientWidth;
    const w = 80 * p.scale * k;
    const h = w * 2;
    const svgImg = await loadImage(URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })));
    ctx.translate(p.x * canvas.width, p.y * canvas.height);
    ctx.rotate((p.rotate * Math.PI) / 180);
    ctx.drawImage(svgImg, -w / 2, -h / 2, w, h);
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'voltroute-charger-preview.png';
    a.click();
  };

  return (
    <>
      <PageHeader eyebrow="Home Charging" title="Home Charger Visualizer">Upload a photo of your garage, wall or parking space and try chargers on it. The photo never leaves your device.</PageHeader>
      <Wrap className="grid gap-6 pb-24 lg:grid-cols-[1fr_320px]">
        <div>
          <div
            ref={stage}
            className="panel relative aspect-[4/3] touch-none select-none overflow-hidden"
            onPointerMove={move}
            onPointerUp={() => (drag.current = false)}
            onPointerLeave={() => (drag.current = false)}
            data-testid="visualizer-stage"
          >
            {photo ? <img src={photo} alt="Your photo" className="absolute inset-0 h-full w-full object-cover" /> : (
              <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 text-titanium">
                <span className="btn btn-primary">Choose a photo</span>
                <span className="text-xs">JPG or PNG · processed locally</span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(URL.createObjectURL(f)); }} data-testid="photo-input" />
              </label>
            )}
            {photo && (
              <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
                <div
                  ref={art}
                  role="slider"
                  aria-label="Charger position (drag)"
                  aria-valuenow={Math.round(p.x * 100)}
                  tabIndex={0}
                  onPointerDown={(e) => { drag.current = true; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
                  onKeyDown={(e) => { const d = 0.01; if (e.key === 'ArrowLeft') setP({ ...p, x: p.x - d }); if (e.key === 'ArrowRight') setP({ ...p, x: p.x + d }); if (e.key === 'ArrowUp') setP({ ...p, y: p.y - d }); if (e.key === 'ArrowDown') setP({ ...p, y: p.y + d }); }}
                  className="absolute cursor-grab active:cursor-grabbing"
                  style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: 80 * p.scale, height: 160 * p.scale, transform: `translate(-50%,-50%) rotate(${p.rotate}deg)`, filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.55))' }}
                >
                  <ChargerArt shape={charger.shape} color={p.color} />
                </div>
              </div>
            )}
          </div>
          {photo && <label className="mt-3 block"><span className="label">Before / after: {split}%</span><input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="w-full accent-electric" /></label>}
        </div>
        <div className="panel h-fit space-y-4 p-4">
          <label className="block"><span className="label">Model</span>
            <select className="field mt-1" value={p.model} onChange={(e) => setP({ ...p, model: e.target.value })}>{HOME_CHARGERS.map((c) => <option key={c.id} value={c.id}>{c.brand} {c.model}</option>)}</select>
          </label>
          <label className="block"><span className="label">Size: {Math.round(p.scale * 100)}%</span><input type="range" min={0.3} max={3} step={0.05} value={p.scale} onChange={(e) => setP({ ...p, scale: Number(e.target.value) })} className="w-full accent-electric" /></label>
          <label className="block"><span className="label">Rotation: {p.rotate}°</span><input type="range" min={-45} max={45} value={p.rotate} onChange={(e) => setP({ ...p, rotate: Number(e.target.value) })} className="w-full accent-electric" /></label>
          <div><span className="label">Colour</span><div className="mt-1 flex gap-2">{COLORS.map((c) => <button key={c} aria-label={`Colour ${c}`} aria-pressed={p.color === c} onClick={() => setP({ ...p, color: c })} className={`h-8 w-8 rounded-full border-2 tap:h-11 tap:w-11 ${p.color === c ? 'border-electric' : 'border-titanium/20'}`} style={{ background: c }} />)}</div></div>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={save} disabled={!photo}>Save image</button>
            {photo && <button className="btn btn-ghost" onClick={() => setPhoto(undefined)}>New photo</button>}
          </div>
          <Note>Generic illustrations sized for orientation only. This preview is not a technical validation: a licensed electrician decides where and how a charger can be installed.</Note>
        </div>
      </Wrap>
    </>
  );
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
}
