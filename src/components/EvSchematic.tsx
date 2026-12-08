/**
 * Original technical illustration of an electric car (side view): body outline, battery pack,
 * motors, charge port, thermal loop, cockpit. Clearly an illustration, not a photograph of a model.
 */
export type Part = 'battery' | 'motor' | 'charging' | 'thermal' | 'regen' | 'cockpit' | 'none';

export function EvSchematic({ focus = 'none', soc = 72, flow = 'none' }: { focus?: Part; soc?: number; flow?: 'none' | 'drive' | 'regen' | 'charge' }) {
  const on = (p: Part) => focus === 'none' || focus === p;
  const dim = (p: Part) => (on(p) ? 1 : 0.18);
  const cells = 12;
  const lit = Math.round((soc / 100) * cells);
  return (
    <svg viewBox="0 0 900 380" role="img" aria-label="Technical illustration of an electric car" className="h-auto w-full">
      <defs>
        <linearGradient id="body" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#C3CBD4" stopOpacity="0.55" />
          <stop offset="1" stopColor="#C3CBD4" stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id="floor" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#3984FF" stopOpacity="0.25" />
          <stop offset="1" stopColor="#3984FF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="450" cy="330" rx="400" ry="26" fill="url(#floor)" />
      {/* body */}
      <path d="M70 262 C80 214 120 200 196 194 L300 140 C344 116 402 104 470 104 C560 104 620 120 684 168 L770 190 C820 200 842 222 842 262 Z" fill="url(#body)" stroke="#C3CBD4" strokeOpacity="0.7" strokeWidth="1.5" opacity={focus === 'none' || focus === 'cockpit' ? 1 : 0.55} />
      <path d="M318 146 C360 124 410 116 470 116 C540 116 590 128 640 166 L330 170 Z" fill="#080A0C" fillOpacity="0.7" stroke="#C3CBD4" strokeOpacity="0.35" />
      {/* wheels */}
      {[230, 680].map((x) => (
        <g key={x}>
          <circle cx={x} cy="268" r="56" fill="#080A0C" stroke="#C3CBD4" strokeOpacity="0.6" strokeWidth="2" />
          <circle cx={x} cy="268" r="34" fill="none" stroke="#C3CBD4" strokeOpacity="0.35" strokeWidth="6" strokeDasharray="10 8" />
          <circle cx={x} cy="268" r="10" fill="#C3CBD4" fillOpacity="0.6" />
        </g>
      ))}
      {/* battery pack */}
      <g opacity={dim('battery')}>
        <rect x="292" y="238" width="336" height="34" rx="6" fill="#15191E" stroke={focus === 'battery' ? '#39D98A' : '#C3CBD4'} strokeOpacity="0.8" />
        {Array.from({ length: cells }, (_, i) => (
          <rect key={i} x={300 + i * 27} y="244" width="21" height="22" rx="3" fill={i < lit ? '#39D98A' : '#C3CBD4'} fillOpacity={i < lit ? 0.85 : 0.12} />
        ))}
      </g>
      {/* motors */}
      <g opacity={dim('motor')}>
        {[230, 680].map((x) => <rect key={x} x={x - 30} y="222" width="60" height="30" rx="8" fill="#15191E" stroke={focus === 'motor' ? '#3984FF' : '#C3CBD4'} strokeOpacity="0.8" />)}
      </g>
      {/* charge port */}
      <g opacity={dim('charging')}>
        <circle cx="792" cy="214" r="11" fill="#080A0C" stroke={focus === 'charging' ? '#3984FF' : '#C3CBD4'} strokeWidth="2" />
        <circle cx="792" cy="214" r="4" fill="#3984FF" />
      </g>
      {/* thermal loop */}
      <g opacity={dim('thermal')}>
        <path d="M300 280 H620 M620 280 C700 280 720 210 760 206" fill="none" stroke="#3984FF" strokeWidth="2" className="energy-line" />
        <path d="M300 230 C260 200 250 190 210 196" fill="none" stroke="#F5B14C" strokeWidth="2" className="energy-line reverse" />
      </g>
      {/* cockpit */}
      <g opacity={dim('cockpit')}>
        <rect x="430" y="150" width="58" height="34" rx="4" fill="#080A0C" stroke={focus === 'cockpit' ? '#3984FF' : '#C3CBD4'} strokeOpacity="0.8" />
        <rect x="436" y="156" width="46" height="5" rx="2" fill="#39D98A" fillOpacity="0.8" />
        <rect x="436" y="166" width="30" height="4" rx="2" fill="#3984FF" fillOpacity="0.8" />
      </g>
      {/* energy flows */}
      {flow === 'drive' && <path d="M460 236 L460 214 L250 214 M460 214 L670 214" fill="none" stroke="#39D98A" strokeWidth="3" className="energy-line" />}
      {flow === 'regen' && <path d="M250 214 L460 214 L460 236 M670 214 L460 214" fill="none" stroke="#3984FF" strokeWidth="3" className="energy-line" />}
      {flow === 'charge' && <path d="M792 214 C760 214 700 226 628 252" fill="none" stroke="#3984FF" strokeWidth="3" className="energy-line" />}
      <text x="450" y="370" textAnchor="middle" fill="#C3CBD4" fillOpacity="0.5" fontSize="11" letterSpacing="2">TECHNICAL ILLUSTRATION · NOT TO SCALE</text>
    </svg>
  );
}
