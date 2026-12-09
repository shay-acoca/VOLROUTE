/**
 * Power at the battery in the launch demo: what the pack delivers while the car accelerates and
 * what regenerative braking puts back while it slows. Plain longitudinal physics (inertia, air
 * drag, rolling resistance) applied to the concept car's demo figures; nothing here is measured.
 */
import { DEMO_CAR } from './story';

const RHO = 1.2; // air density, kg/m³
const G = 9.81;

export const DRIVE = {
  massKg: DEMO_CAR.massKg,
  frontalM2: DEMO_CAR.frontalM2,
  cd: DEMO_CAR.dragCd,
  /** rolling resistance coefficient of performance tyres */
  crr: 0.009,
  /** battery → wheels while driving, wheels → battery while regenerating */
  driveEff: 0.9,
  regenEff: 0.7,
  maxDriveKw: DEMO_CAR.powerKw,
  /** the friction brakes take whatever the motors cannot absorb above this */
  maxRegenKw: 250,
} as const;

export type DriveModel = typeof DRIVE;

/** Firm braking, ≈ 1 g, in km/h per second. */
export const BRAKE_KMH_PER_S = 35;

/**
 * Battery power in kW at `kmh` while the speed changes by `accel` m/s²: positive when the pack
 * delivers energy, negative when braking recovers some.
 */
export function batteryPowerKw(kmh: number, accel: number, car: DriveModel = DRIVE): number {
  const v = Math.max(0, kmh) / 3.6;
  const resist = 0.5 * RHO * car.cd * car.frontalM2 * v ** 3 + car.crr * car.massKg * G * v;
  const wheels = car.massKg * accel * v + resist; // W
  if (wheels >= 0) return Math.min(car.maxDriveKw, wheels / car.driveEff / 1000);
  return Math.max(-car.maxRegenKw, (wheels * car.regenEff) / 1000);
}

/** Running energy balance at the battery, Wh: add one frame of power. */
export function addEnergyWh(wh: number, kw: number, dtSeconds: number): number {
  return wh + (kw * 1000 * dtSeconds) / 3600;
}
