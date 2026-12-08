/** Original vector illustrations of generic home chargers (not product renders). */
export function ChargerArt({ shape, color }: { shape: 'wall' | 'slim' | 'pedestal'; color: string }) {
  if (shape === 'pedestal')
    return (
      <svg viewBox="0 0 60 140" className="h-full w-full" aria-hidden>
        <rect x="18" y="8" width="24" height="120" rx="6" fill={color} />
        <rect x="23" y="20" width="14" height="10" rx="2" fill="#080A0C" opacity="0.8" />
        <circle cx="30" cy="44" r="4" fill="#3984FF" />
        <rect x="10" y="126" width="40" height="8" rx="3" fill={color} opacity="0.8" />
        <path d="M42 60 C58 70 58 96 44 104" fill="none" stroke="#15191E" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  if (shape === 'slim')
    return (
      <svg viewBox="0 0 60 120" className="h-full w-full" aria-hidden>
        <rect x="16" y="6" width="28" height="70" rx="12" fill={color} />
        <rect x="27" y="22" width="6" height="22" rx="3" fill="#3984FF" opacity="0.9" />
        <path d="M30 76 C30 96 12 96 14 114" fill="none" stroke="#15191E" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 60 120" className="h-full w-full" aria-hidden>
      <rect x="8" y="8" width="44" height="54" rx="10" fill={color} />
      <circle cx="30" cy="30" r="9" fill="#080A0C" opacity="0.85" />
      <circle cx="30" cy="30" r="5" fill="none" stroke="#39D98A" strokeWidth="2" />
      <path d="M30 62 C30 86 50 88 46 114" fill="none" stroke="#15191E" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
