import { describe, expect, it } from 'vitest';
import { PART_VIEWS, sample, sectionProgress, TOUR } from './path';

describe('3D tour keyframes', () => {
  it('starts and ends on the first and last views', () => {
    expect(sample(TOUR, 0).cam).toEqual(TOUR[0]!.cam);
    expect(sample(TOUR, 1).cam).toEqual(TOUR[TOUR.length - 1]!.cam);
    expect(sample(TOUR, 1).step).toBe(TOUR.length - 1);
  });

  it('holds each view for a moment so the caption can be read', () => {
    const n = TOUR.length - 1;
    const justAfter = sample(TOUR, 2 / n + 0.1 / n);
    expect(justAfter.cam).toEqual(TOUR[2]!.cam);
    expect(justAfter.xray).toBe(TOUR[2]!.xray);
  });

  it('eases between two views and switches the energy flow half-way', () => {
    const n = TOUR.length - 1;
    const a = sample(TOUR, 3.3 / n);
    const b = sample(TOUR, 3.7 / n);
    expect(a.cam[1]).toBeGreaterThan(TOUR[3]!.cam[1]);
    expect(a.cam[1]).toBeLessThan(TOUR[4]!.cam[1]);
    expect(a.flow).toBe(TOUR[3]!.flow);
    expect(b.flow).toBe(TOUR[4]!.flow);
  });

  it('jumps straight to the nearest view with reduced motion', () => {
    const n = TOUR.length - 1;
    const f = sample(TOUR, 3.4 / n, true);
    expect(f.step).toBe(3);
    expect(f.cam).toEqual(TOUR[3]!.cam);
    expect(f.port).toBe(1);
  });

  it('maps the scroll position of a sticky section to 0..1', () => {
    expect(sectionProgress(100, 3000, 800)).toBe(0);
    expect(sectionProgress(-1100, 3000, 800)).toBe(0.5);
    expect(sectionProgress(-5000, 3000, 800)).toBe(1);
    expect(sectionProgress(-10, 500, 800)).toBe(0);
  });

  it('has a framing for every system of the anatomy page', () => {
    for (const p of ['battery', 'motor', 'charging', 'thermal', 'regen', 'cockpit', 'none']) expect(PART_VIEWS[p]).toBeDefined();
  });
});
