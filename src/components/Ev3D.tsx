import { useEffect, useRef, useState } from 'react';
import type { Stage } from '../three/stage';

/** True when the browser can create a WebGL context (otherwise pages keep their photos and illustration). */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export const reducedMotion = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

export interface Ev3DProps {
  label: string;
  interactive?: boolean;
  className?: string;
  onReady: (stage: Stage) => void;
  onFail: () => void;
}

/** The three.js stage, loaded on demand so the rest of the app does not carry it. */
export function Ev3D({ label, interactive = false, className = '', onReady, onFail }: Ev3DProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef({ onReady, onFail });
  cb.current = { onReady, onFail };
  const [mod, setMod] = useState<typeof import('../three/stage') | null>(null);
  useEffect(() => {
    let live = true;
    import('../three/stage').then((m) => live && setMod(m), () => live && cb.current.onFail());
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!mod || !ref.current) return;
    let stage: Stage;
    try {
      stage = mod.createStage(ref.current, { reducedMotion: reducedMotion(), interactive });
    } catch {
      cb.current.onFail();
      return;
    }
    cb.current.onReady(stage);
    return () => stage.dispose();
  }, [mod, interactive]);
  return <canvas ref={ref} role="img" aria-label={label} data-testid="ev3d" className={`block h-full w-full ${interactive ? 'cursor-grab' : ''} ${className}`} />;
}
