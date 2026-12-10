/**
 * Lite mode: a lighter 3D film for slower phones. The visitor chooses it in the film or in the menu;
 * the choice is kept in this browser and applied by the film. The film also reports when it runs in
 * lite mode on its own (a slow device), so every switch shows what is really on screen.
 */
type Listener = (on: boolean, chosen: boolean) => void;

const KEY = 'voltroute:lite';
const listeners = new Set<Listener>();

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let state = typeof window === 'undefined' ? false : stored();

function publish(on: boolean, chosen: boolean) {
  if (on === state && !chosen) return;
  state = on;
  listeners.forEach((cb) => cb(on, chosen));
}

export const liteMode = {
  get: () => state,
  /** the visitor's choice: kept, then applied by the film */
  choose(on: boolean) {
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      /* private mode: the choice lasts for this visit only */
    }
    publish(on, true);
  },
  /** what the film runs at right now */
  report(on: boolean) {
    publish(on, false);
  },
  subscribe(cb: Listener) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
};
