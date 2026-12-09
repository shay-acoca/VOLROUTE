import type { FilmState } from './timeline';

/**
 * The film's sound, synthesised in the browser (no audio files): the air in the tunnel, the road and
 * the electric drive's whine, the laser's hum during the scans, and the charger's mains hum. Off until
 * the visitor turns it on (browsers only allow audio after a click), and silent outside the film.
 */
type Listener = (on: boolean) => void;

class FilmSound {
  private ctx?: AudioContext;
  private master?: GainNode;
  private windGain?: GainNode;
  private windFilter?: BiquadFilterNode;
  private roadGain?: GainNode;
  private whineGain?: GainNode;
  private whine?: [OscillatorNode, OscillatorNode];
  private laserGain?: GainNode;
  private humGain?: GainNode;
  private listeners = new Set<Listener>();
  on = false;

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
    this.on = on;
    if (on) this.start();
    const ctx = this.ctx;
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.12);
      if (on) void ctx.resume();
      else setTimeout(() => !this.on && void ctx.suspend(), 600);
    }
    this.listeners.forEach((cb) => cb(on));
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

  private driving = false;

  /** The launch demo after the film: the drive alone, at this speed (km/h); null hands back to the film. */
  drive(kmh: number | null) {
    const ctx = this.ctx;
    this.driving = kmh !== null;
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
  }

  /** Called every frame by the film; null when the film is off screen. */
  update(s: FilmState | null, scrollSpeed = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.on || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const set = (p: AudioParam | undefined, v: number, tc = 0.15) => p?.setTargetAtTime(v, now, tc);
    if (!s) {
      if (this.driving) return;
      set(this.windGain?.gain, 0);
      set(this.roadGain?.gain, 0);
      set(this.whineGain?.gain, 0);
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
  }
}

export const filmSound = new FilmSound();
