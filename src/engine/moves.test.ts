import { describe, expect, it } from 'vitest';
import { DEMOS, GROUND, cycleMs, fullPose, place, poseAt, stepAt } from './moves';
import { EXERCISES } from './workouts';

describe('démos animées', () => {
  it('chaque exercice du moteur a sa démo, avec des consignes', () => {
    for (const ex of EXERCISES) {
      const d = DEMOS[ex.id];
      expect(d, ex.id).toBeDefined();
      expect(d.steps.length, ex.id).toBeGreaterThanOrEqual(2);
      expect(d.frames.every((f) => f.ms > 0), ex.id).toBe(true);
    }
  });

  it('les poses restent finies et dans la scène tout au long du cycle', () => {
    for (const [id, d] of Object.entries(DEMOS)) {
      const ref = place(fullPose(d.frames[0].pose), d);
      for (let ms = 0; ms < cycleMs(d); ms += 97) {
        const sk = place(poseAt(d, ms).pose, d, ref);
        for (const [k, p] of Object.entries(sk)) {
          if (k === 'head' || k === 'face' || k === 'spineCtrl') continue; // la tête repose au sol quand on est allongé
          expect(Number.isFinite(p.x) && Number.isFinite(p.y), id).toBe(true);
          if (d.anchor !== 'fixed') expect(p.y, id).toBeLessThanOrEqual(GROUND + 1);
          expect(Math.abs(p.x), id).toBeLessThan(260);
        }
      }
    }
  });

  it('en pompes, mains et pieds sont au sol', () => {
    const d = DEMOS.pushup;
    const ref = place(fullPose(d.frames[0].pose), d);
    for (const ms of [0, 900, 1800]) {
      const sk = place(poseAt(d, ms).pose, d, ref);
      expect(Math.max(sk.wristN.y, sk.wristF.y)).toBeCloseTo(GROUND, 0);
      expect(Math.max(sk.toeN.y, sk.ankleN.y)).toBeCloseTo(GROUND, 0);
    }
  });

  it('la consigne suit le mouvement', () => {
    const d = DEMOS.squat;
    expect(stepAt(d, poseAt(d, 100).frame)).toBe(0);
    expect(stepAt(d, poseAt(d, 2300).frame)).toBe(3);
  });
});
