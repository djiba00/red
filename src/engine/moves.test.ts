import { describe, expect, it } from 'vitest';
import { BIKE_GEO, DEMOS, GROUND, cycleMs, pedal, place, poseAt, skeleton, startPose, stepAt } from './moves';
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
      const ref = place(startPose(d), d);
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
    const ref = place(startPose(d), d);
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

  it('le mouvement est fluide : aucune articulation ne saute d’une image à l’autre (pas de 2 ms)', () => {
    for (const [id, d] of Object.entries(DEMOS)) {
      const total = Math.max(cycleMs(d), d.period ?? 0) + 100;
      let prev = poseAt(d, 0).pose;
      for (let ms = 2; ms <= total; ms += 2) {
        const cur = poseAt(d, ms).pose;
        for (const k of Object.keys(cur) as (keyof typeof cur)[]) {
          let delta = Math.abs(cur[k] - prev[k]);
          if (k === 'sN' || k === 'sF') delta = Math.min(delta, Math.abs(360 - delta)); // un tour complet
          expect(delta, `${id}.${k} à ${ms} ms`).toBeLessThan(5);
        }
        prev = cur;
      }
    }
  }, 30_000);

  it('à vélo, les pieds restent sur les pédales et les mains au guidon', () => {
    const d = DEMOS.bike;
    for (let ph = 0; ph < 1; ph += 0.05) {
      const sk = skeleton(poseAt(d, ph * (d.period ?? 1)).pose);
      const p = pedal(ph);
      expect(Math.hypot(sk.ankleN.x - (p.x - 5), sk.ankleN.y - (p.y - 5))).toBeLessThan(1);
      expect(Math.hypot(sk.wristN.x - BIKE_GEO.bar.x, sk.wristN.y - BIKE_GEO.bar.y)).toBeLessThan(1);
    }
  });
});

describe('mouvement naturel', () => {
  it('reste continu et garde les appuis', async () => {
    const { livePose } = await import('./moves');
    for (const [id, d] of Object.entries(DEMOS)) {
      let prev = livePose(d, 0).pose;
      const total = Math.max(cycleMs(d), d.period ?? 0) + 100;
      for (let ms = 4; ms <= total; ms += 4) {
        const cur = livePose(d, ms).pose;
        for (const k of ['t', 'hN', 'kN', 'hF', 'kF', 'eN', 'eF'] as const) {
          expect(Math.abs(cur[k] - prev[k]), `${id}.${k} à ${ms} ms`).toBeLessThan(8);
        }
        prev = cur;
      }
    }
    // pompes : les mains restent au sol malgré la respiration
    const d = DEMOS.pushup, ref = place(startPose(d), d);
    const sk = place(livePose(d, 1200).pose, d, ref);
    expect(Math.max(sk.wristN.y, sk.wristF.y)).toBeCloseTo(GROUND, 0);
  }, 30_000);
});
