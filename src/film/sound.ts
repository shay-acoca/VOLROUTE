import type { FilmState } from './timeline';

/**
 * The film's sound, synthesised in the browser (no audio files): the air in the tunnel, the road and
 * the electric drive's whine, the regenerative braking, the laser's hum during the scans, the
 * charger's mains hum, and short cues (power on, charge port, plug, charge start and end).
 *
 * Off until the visitor turns it on (browsers only allow audio after a click), silent outside the
 * film, and suspended while the tab is hidden. The choice and the volume are kept in this browser:
 * a visitor who turned the sound on gets it back on their next click or key press, never before.
 */
type Listener = (on: boolean) => void;
type Cue = 'power' | 'latch' | 'plug' | 'chargeStart' | 'chargeEnd';

const PREF_KEY = 'voltroute:sound';
const DEFAULT_VOLUME = 0.7;

interface Pref {
  on: boolean;
  volume: number;
}

function readPref(): Pref {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as Partial<Pref>;
    const volume = typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1 ? p.volume : DEFAULT_VOLUME;
    return { on: p.on === true, volume };
  } catch {
    return { on: false, volume: DEFAULT_VOLUME };
  }
}

class FilmSound {
  private ctx?: AudioContext;
  private master?: GainNode;
  private noiseBuf?: AudioBuffer;
  private windGain?: GainNode;
  private windFilter?: BiquadFilterNode;
  private roadGain?: GainNode;
  private whineGain?: GainNode;
  private whine?: [OscillatorNode, OscillatorNode];
  private regenGain?: GainNode;
  private regen?: OscillatorNode;
  private laserGain?: GainNode;
  private humGain?: GainNode;
  private listeners = new Set<Listener>();
  /** what the film showed last frame, to hear the edges (plug in, charge start…) and the braking */
  private last?: { speed: number; plug: number; port: number; flow: number; t: number };
  private lastDrive?: { v: number; t: number };
  on = false;
  volume = DEFAULT_VOLUME;
  /** the visitor turned sound off during this visit: their last choice is not brought back */
  private declined = false;

  constructor() {
    if (typeof window === 'undefined') return;
    const pref = readPref();
    this.volume = pref.volume;
    document.addEventListener('visibilitychange', () => {
      const ctx = this.ctx;
      if (!ctx) return;
      if (document.hidden) void ctx.suspend();
      else if (this.on) void ctx.resume();
    });
    // Browsers start audio only inside a real tap or key press. On a touch screen that is the end of a
    // tap (pointerup, touchend, click), not the touch that begins it, and a scroll is not a tap. So:
    // - a visitor who chose sound last time hears it again from their first tap or key press,
    //   unless that press is on the sound controls themselves (they decide there);
    // - sound that is on but held by the system (iOS after a call or the app switcher: "interrupted",
    //   or a resume refused outside a tap) comes back on the next tap.
    const unlock = (e: Event) => {
      const ctx = this.ctx;
      if (!this.on) {
        if (!pref.on || this.declined || (e.target as Element | null)?.closest?.('[data-sound-control]')) return;
        this.set(true);
      } else if (ctx && ctx.state !== 'running') void ctx.resume();
    };
    for (const type of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, { capture: true, passive: true });
  }


  subscribe(cb: Listener) {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  toggle() {
    this.set(!this.on);
  }

  set(on: boolean) {
    const was = this.on;
    this.on = on;
    if (!on) this.declined = true;
    this.save();
    if (on) this.start();
    const ctx = this.ctx;
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(on ? this.volume : 0, ctx.currentTime, 0.12);
      if (on) void ctx.resume().then(() => !was && this.cue('power'));
      else setTimeout(() => !this.on && void ctx.suspend(), 600);
    }
    this.listeners.forEach((cb) => cb(on));
  }

  /** 0..1, kept in this browser */
  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    this.save();
    const ctx = this.ctx;
    if (ctx && this.master && this.on) this.master.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.05);
  }

  private save() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ on: this.on, volume: this.volume }));
    } catch {
      /* private mode: the choice lasts for this visit only */
    }
  }

  private start() {
    if (this.ctx) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;

    // two seconds of noise, looped: the source of the air and the road
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b = (b + 0.02 * w) / 1.02; // a touch of brown noise under the white
      d[i] = w * 0.5 + b * 3.5;
    }
    this.noiseBuf = buf;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 500;
    this.windFilter.Q.value = 0.7;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(this.windFilter).connect(this.windGain).connect(master);

    const road = ctx.createBiquadFilter();
    road.type = 'lowpass';
    road.frequency.value = 240;
    this.roadGain = ctx.createGain();
    this.roadGain.gain.value = 0;
    noise.connect(road).connect(this.roadGain).connect(master);
    noise.start();

    // the drive: two detuned tones through a soft low-pass, pitched by the speed
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    this.whineGain = ctx.createGain();
    this.whineGain.gain.value = 0;
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o1.connect(lp);
    o2.connect(lp);
    lp.connect(this.whineGain).connect(master);
    o1.start();
    o2.start();
    this.whine = [o1, o2];

    // regenerative braking: the motor turned generator, a thinner and higher tone that follows the
    // speed down and is as loud as the car slows hard
    const rb = ctx.createBiquadFilter();
    rb.type = 'bandpass';
    rb.Q.value = 4;
    rb.frequency.value = 1400;
    this.regenGain = ctx.createGain();
    this.regenGain.gain.value = 0;
    const r = ctx.createOscillator();
    r.type = 'triangle';
    r.connect(rb).connect(this.regenGain).connect(master);
    r.start();
    this.regen = r;

    // the laser: a high sine with a slow tremolo
    const laser = ctx.createOscillator();
    laser.frequency.value = 1760;
    const trem = ctx.createOscillator();
    trem.frequency.value = 7;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.35;
    const laserAmp = ctx.createGain();
    laserAmp.gain.value = 0.65;
    trem.connect(tremDepth).connect(laserAmp.gain);
    this.laserGain = ctx.createGain();
    this.laserGain.gain.value = 0;
    laser.connect(laserAmp).connect(this.laserGain).connect(master);
    laser.start();
    trem.start();

    // the charger: mains hum, 50 Hz and its harmonic
    const h1 = ctx.createOscillator();
    h1.frequency.value = 50;
    const h2 = ctx.createOscillator();
    h2.frequency.value = 100;
    h2.type = 'triangle';
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    h1.connect(this.humGain);
    h2.connect(this.humGain);
    this.humGain.connect(master);
    h1.start();
    h2.start();
  }

  /** A short sound that plays once: soft sine notes, or a muffled click for the mechanical parts. */
  private cue(kind: Cue) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.on || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.01;
    const note = (hz: number, at: number, len: number, peak: number, type: OscillatorType = 'sine') => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(peak, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + len + 0.05);
    };
    const click = (at: number, peak: number, cutoff: number, thumpHz: number) => {
      if (this.noiseBuf) {
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuf;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = cutoff;
        const g = ctx.createGain();
        g.gain.setValueAtTime(peak, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
        n.connect(f).connect(g).connect(master);
        n.start(at, Math.random());
        n.stop(at + 0.1);
      }
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(thumpHz, at);
      o.frequency.exponentialRampToValueAtTime(thumpHz * 0.6, at + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak * 0.8, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + 0.2);
    };
    switch (kind) {
      case 'power': // the car wakes up: a low swell under two rising notes
        note(55, t0, 0.9, 0.08, 'triangle');
        note(392, t0 + 0.08, 0.45, 0.045);
        note(587.3, t0 + 0.26, 0.7, 0.04);
        break;
      case 'latch': // the charge port flap
        click(t0, 0.08, 2400, 220);
        break;
      case 'plug': // the connector locks in
        click(t0, 0.22, 900, 95);
        click(t0 + 0.09, 0.1, 1600, 140);
        break;
      case 'chargeStart':
        note(659.3, t0, 0.35, 0.035);
        note(830.6, t0 + 0.12, 0.35, 0.035);
        note(987.8, t0 + 0.24, 0.6, 0.035);
        break;
      case 'chargeEnd':
        note(987.8, t0, 0.35, 0.035);
        note(659.3, t0 + 0.16, 0.7, 0.035);
        break;
    }
  }

  private setRegen(kmh: number, decel: number, now: number) {
    // decel in km/h per second; about 30 km/h/s is a firm stop, where the tone is at its loudest
    const k = Math.min(1, Math.max(0, decel / 30)) * Math.min(1, kmh / 10);
    this.regenGain?.gain.setTargetAtTime(0.03 * k, now, 0.08);
    this.regen?.frequency.setTargetAtTime(500 + kmh * 11, now, 0.06);
  }

  private driving = false;

  /** The launch demo after the film: the drive alone, at this speed (km/h); null hands back to the film. */
  drive(kmh: number | null) {
    const ctx = this.ctx;
    this.driving = kmh !== null;
    if (kmh === null) this.lastDrive = undefined;
    if (!ctx || !this.on || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const v = kmh ?? 0;
    this.windGain?.gain.setTargetAtTime(0.03 * Math.min(1, v / 100), now, 0.1);
    this.roadGain?.gain.setTargetAtTime(0.3 * Math.min(1, v / 100), now, 0.1);
    this.whineGain?.gain.setTargetAtTime(v > 0.5 ? 0.04 : 0, now, 0.08);
    if (this.whine) {
      this.whine[0].frequency.setTargetAtTime(90 + v * 9, now, 0.05);
      this.whine[1].frequency.setTargetAtTime(180 + v * 18.2, now, 0.05);
    }
    const prev = this.lastDrive;
    const dt = prev ? now - prev.t : 0;
    this.setRegen(v, dt > 0.005 && prev ? (prev.v - v) / dt : 0, now);
    this.lastDrive = { v, t: now };
  }

  /**
   * Called every frame by the film; null when the film is off screen. `scrollSpeed` is how fast the
   * page moves and `forward` its direction: the one-off cues only play when the story moves forward
   * at a scrolling pace, not when it is rewound or skipped.
   */
  update(s: FilmState | null, scrollSpeed = 0, forward = true) {
    const ctx = this.ctx;
    if (!ctx || !this.on || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const set = (p: AudioParam | undefined, v: number, tc = 0.15) => p?.setTargetAtTime(v, now, tc);
    if (!s) {
      this.last = undefined;
      if (this.driving) return;
      set(this.windGain?.gain, 0);
      set(this.roadGain?.gain, 0);
      set(this.whineGain?.gain, 0);
      set(this.regenGain?.gain, 0);
      set(this.laserGain?.gain, 0);
      set(this.humGain?.gain, 0);
      return;
    }
    const wind = s.tunnel * Math.min(1, s.wind / 320);
    const rush = Math.min(1, scrollSpeed * 6);
    set(this.windGain?.gain, 0.05 + 0.32 * wind + 0.12 * rush);
    set(this.windFilter?.frequency, 380 + 1500 * wind + 400 * rush);
    const v = Math.min(1, s.speed / 120);
    set(this.roadGain?.gain, 0.32 * v);
    set(this.whineGain?.gain, 0.035 * Math.min(1, s.speed / 15));
    if (this.whine) {
      set(this.whine[0].frequency, 90 + s.speed * 7.5, 0.08);
      set(this.whine[1].frequency, 180 + s.speed * 15.2, 0.08);
    }
    set(this.laserGain?.gain, 0.03 * s.laser);
    set(this.humGain?.gain, 0.06 * s.chargeFlow);

    const prev = this.last;
    const dt = prev ? now - prev.t : 0;
    this.setRegen(s.speed, forward && prev && dt > 0.005 ? (prev.speed - s.speed) / dt : 0, now);
    if (prev && forward && scrollSpeed < 3) {
      const up = (a: number, b: number, at: number) => a < at && b >= at;
      if (up(prev.port, s.portOpen, 0.5)) this.cue('latch');
      if (up(prev.plug, s.plug, 0.95)) this.cue('plug');
      if (up(prev.flow, s.chargeFlow, 0.15)) this.cue('chargeStart');
      if (prev.flow >= 0.15 && s.chargeFlow < 0.15) this.cue('chargeEnd');
    }
    this.last = { speed: s.speed, plug: s.plug, port: s.portOpen, flow: s.chargeFlow, t: now };
  }
}

export const filmSound = new FilmSound();
