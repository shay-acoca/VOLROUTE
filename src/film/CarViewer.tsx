/**
 * The film car outside the film: a free-look 3D view (drag to turn, click a system) used by the
 * Electric Anatomy page. Each system has its own camera, x-ray and energy flow.
 */
import { useEffect, useRef } from 'react';
import type { Film, PartId } from './engine';
import { at, SCAN_REAR, type FilmState } from './timeline';
import { reducedMotion } from './Film';

type View = Partial<FilmState>;
const cam = (pos: [number, number, number], target: [number, number, number], fov = 32) => ({ pos, target, fov, shift: [0, 0] as [number, number], fit: 1 });

/** One framing per system: the body turns see-through so the system can be seen in place. */
export const SYSTEM_VIEWS: Record<PartId | 'none', View> = {
  none: { cam: cam([5.2, 1.6, 5.4], [0, 0.5, 0.2]), scanZ: 2.65, cellsGlow: 0, driveFlow: 0, chargeFlow: 0, portOpen: 0, thermal: 0 },
  battery: { cam: cam([2.5, 2.1, 2.6], [0, 0.18, 0.2]), scanZ: SCAN_REAR, cellsGlow: 1, driveFlow: 0, chargeFlow: 0, portOpen: 0, thermal: 0 },
  motor: { cam: cam([3.0, 1.7, 4.4], [0, 0.36, 1.0], 30), scanZ: SCAN_REAR, lift: 0.75, cellsGlow: 0.3, driveFlow: 1, chargeFlow: 0, portOpen: 0, thermal: 0 },
  charging: { cam: cam([3.9, 1.5, -2.6], [0.8, 0.55, -0.9], 30), scanZ: SCAN_REAR, cellsGlow: 0, driveFlow: 0, chargeFlow: 1, portOpen: 1, thermal: 0 },
  thermal: { cam: cam([1.4, 2.8, 5.6], [0, 0.3, 0.9], 32), scanZ: SCAN_REAR, cellsGlow: 0, driveFlow: 0, chargeFlow: 0, portOpen: 0, thermal: 1 },
  regen: { cam: cam([-3.8, 1.25, 3.4], [-0.5, 0.38, 0.9], 30), scanZ: SCAN_REAR, cellsGlow: 0.3, driveFlow: 1, chargeFlow: 0, portOpen: 0, thermal: 0 },
  cockpit: { cam: cam([1.9, 1.75, 1.5], [0.15, 0.78, 0.55], 34), scanZ: SCAN_REAR, cellsGlow: 0, driveFlow: 0, chargeFlow: 0, portOpen: 0, thermal: 0 },
};

export function CarViewer({ part, soc, label, onPick, onFail }: { part: PartId | 'none'; soc: number; label: string; onPick: (p: PartId) => void; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useRef<Film | null>(null);
  const cb = useRef({ onPick, onFail });
  cb.current = { onPick, onFail };

  useEffect(() => {
    if (!canvas.current) return;
    let live = true;
    let f: Film | undefined;
    import('./engine')
      .then(({ createFilm }) => {
        if (!live || !canvas.current) return;
        const soft = /swiftshader|llvmpipe|software/i.test(rendererName());
        f = createFilm(canvas.current, { quality: soft ? 'low' : innerWidth < 900 ? 'medium' : 'high', reducedMotion: reducedMotion(), onFail: () => cb.current.onFail() });
        f.setProgress(at('reassembly', 0.72));
        f.snap();
        film.current = f;
        f.setManual({ ...SYSTEM_VIEWS[part], soc });
      })
      .catch(() => cb.current.onFail());
    return () => {
      live = false;
      f?.dispose();
      film.current = null;
    };
    // the viewer is created once; parts and battery level are pushed below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    film.current?.setManual({ ...SYSTEM_VIEWS[part], soc });
  }, [part, soc]);

  // a click that is not a drag opens the system under the pointer
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
        const p = film.current?.pick(e.clientX, e.clientY);
        if (p) cb.current.onPick(p);
      }
      down = null;
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, []);

  return <canvas ref={canvas} role="img" aria-label={label} data-testid="ev3d" className="block h-full w-full cursor-grab touch-pan-y" />;
}

function rendererName() {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const n = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return n;
  } catch {
    return '';
  }
}
