// Animations des exercices : un personnage vu de profil, articulé (cinématique directe).
// Tout est pur et testable : une pose = des angles en degrés, une démo = des images clés.

export interface Pose {
  t: number; // buste : 0 = droit, + = penché vers l'avant
  c: number; // courbure du dos : + = dos rond, - = dos creux
  hN: number; kN: number; // jambe proche : hanche (0 = vers le bas, + = vers l'avant), flexion du genou
  hF: number; kF: number; // jambe éloignée
  sN: number; eN: number; // bras proche : épaule (0 = le long du corps, + = vers l'avant), flexion du coude
  sF: number; eF: number; // bras éloigné
  r: number; // rotation du corps entier autour de la hanche (+ = bascule vers l'avant)
  dx: number; dy: number; // décalage après ancrage (dy négatif = en l'air)
}

export interface Frame { pose: Partial<Pose>; ms: number; say?: string }

export type Prop = 'chair' | 'wall' | 'box' | 'bench' | 'bar' | 'band' | 'dumbbells' | 'barbell' | 'bike' | 'water' | 'ball' | 'track';

export interface Demo {
  frames: Frame[];
  /** Mouvement cyclique calculé en continu (marche, vélo…) : phase 0→1 sur `period` ms. Les images clés ne servent alors qu'aux consignes. */
  gen?: (phase: number) => Partial<Pose>;
  period?: number;
  /** Position de la hanche dans la scène pour l'ancrage 'fixed'. */
  origin?: Pt;
  /** Pointes de pied tendues dans l'axe de la jambe (nage). */
  pointToes?: boolean;
  /** Vitesse de défilement du sol (unités par ms), pour que les pieds ne glissent pas. */
  groundSpeed?: number;
  anchor?: 'feet' | 'hip' | 'hands' | 'fixed';
  fit?: boolean; // bascule le corps pour que mains et pieds touchent le sol (pompes, planche…)
  props?: Prop[];
  steps: string[]; // consignes affichées, dans l'ordre
}

export const STAND: Pose = { t: 0, c: 0, hN: 0, kN: 2, hF: 0, kF: 2, sN: 4, eN: 12, sF: -4, eF: 12, r: 0, dx: 0, dy: 0 };
const P = (p: Partial<Pose>): Partial<Pose> => p;

// Membres (unités SVG)
export const L = { torso: 58, neck: 8, head: 13, thigh: 46, shin: 46, foot: 15, upper: 32, fore: 30 };

export interface Pt { x: number; y: number }
export interface Skeleton {
  hip: Pt; shoulder: Pt; spineCtrl: Pt; neck: Pt; head: Pt; face: Pt;
  kneeN: Pt; ankleN: Pt; toeN: Pt; kneeF: Pt; ankleF: Pt; toeF: Pt;
  elbowN: Pt; wristN: Pt; elbowF: Pt; wristF: Pt;
}

const rad = (d: number) => (d * Math.PI) / 180;
const down = (o: Pt, len: number, a: number): Pt => ({ x: o.x + len * Math.sin(rad(a)), y: o.y + len * Math.cos(rad(a)) });

/** Squelette dans le repère du corps (hanche à l'origine), puis tourné de r autour de la hanche. */
export function skeleton(p: Pose): Skeleton {
  const hip = { x: 0, y: 0 };
  const shoulder = { x: L.torso * Math.sin(rad(p.t)), y: -L.torso * Math.cos(rad(p.t)) };
  // point de contrôle du dos, décalé perpendiculairement (vers l'arrière si dos rond)
  const mid = { x: shoulder.x / 2, y: shoulder.y / 2 };
  const spineCtrl = { x: mid.x - p.c * Math.cos(rad(p.t)), y: mid.y - p.c * Math.sin(rad(p.t)) };
  const neck = { x: shoulder.x + L.neck * Math.sin(rad(p.t)), y: shoulder.y - L.neck * Math.cos(rad(p.t)) };
  const head = { x: neck.x + L.head * Math.sin(rad(p.t)), y: neck.y - L.head * Math.cos(rad(p.t)) };
  const face = { x: head.x + 7 * Math.cos(rad(p.t)), y: head.y + 7 * Math.sin(rad(p.t)) - 1 };
  const leg = (h: number, k: number) => {
    const knee = down(hip, L.thigh, h);
    const ankle = down(knee, L.shin, h - k);
    const toe = down(ankle, L.foot, h - k + 90);
    return { knee, ankle, toe };
  };
  const arm = (s: number, e: number) => {
    const elbow = down(shoulder, L.upper, s);
    const wrist = down(elbow, L.fore, s + e);
    return { elbow, wrist };
  };
  const n = leg(p.hN, p.kN), f = leg(p.hF, p.kF), an = arm(p.sN, p.eN), af = arm(p.sF, p.eF);
  const sk: Skeleton = {
    hip, shoulder, spineCtrl, neck, head, face,
    kneeN: n.knee, ankleN: n.ankle, toeN: n.toe, kneeF: f.knee, ankleF: f.ankle, toeF: f.toe,
    elbowN: an.elbow, wristN: an.wrist, elbowF: af.elbow, wristF: af.wrist,
  };
  const world = transform(sk, (q) => rotate(q, p.r));
  // Pied posé à plat quand le tibia descend presque à la verticale (debout, pont, banc…)
  for (const [knee, ankle, toe] of [['kneeN', 'ankleN', 'toeN'], ['kneeF', 'ankleF', 'toeF']] as const) {
    const a = world[ankle], k = world[knee];
    const fromDown = Math.atan2(a.x - k.x, a.y - k.y) * (180 / Math.PI);
    if (Math.abs(fromDown) < 55) world[toe] = { x: a.x + L.foot, y: a.y + 1 };
  }
  return world;
}

const deg = (r: number) => (r * 180) / Math.PI;

/** Cinématique inverse de la jambe : angles (h, k) pour amener la cheville sur `target` (repère du corps). */
export function ikLeg(target: Pt): { h: number; k: number } {
  const d = Math.min(Math.hypot(target.x, target.y), L.thigh + L.shin - 0.5);
  const a = deg(Math.atan2(target.x, target.y));
  const alpha = deg(Math.acos((L.thigh ** 2 + d * d - L.shin ** 2) / (2 * L.thigh * d)));
  const h = a + alpha; // genou vers l'avant
  const knee = down({ x: 0, y: 0 }, L.thigh, h);
  return { h, k: h - deg(Math.atan2(target.x - knee.x, target.y - knee.y)) };
}

/** Cinématique inverse du bras (coude vers le bas) depuis l'épaule d'un buste penché de `t`. */
export function ikArm(t: number, target: Pt): { s: number; e: number } {
  const sh = { x: L.torso * Math.sin(rad(t)), y: -L.torso * Math.cos(rad(t)) };
  const dx = target.x - sh.x, dy = target.y - sh.y;
  const d = Math.min(Math.hypot(dx, dy), L.upper + L.fore - 0.5);
  const a = deg(Math.atan2(dx, dy));
  const beta = deg(Math.acos((L.upper ** 2 + d * d - L.fore ** 2) / (2 * L.upper * d)));
  const s = a - beta;
  const elbow = down(sh, L.upper, s);
  return { s, e: deg(Math.atan2(target.x - elbow.x, target.y - elbow.y)) - s };
}

function rotate(q: Pt, deg: number): Pt {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return { x: q.x * c - q.y * s, y: q.x * s + q.y * c };
}

export function transform(sk: Skeleton, f: (q: Pt) => Pt): Skeleton {
  const out = {} as Skeleton;
  for (const k of Object.keys(sk) as (keyof Skeleton)[]) out[k] = f(sk[k]);
  return out;
}

const BODY_PTS: (keyof Skeleton)[] = ['hip', 'shoulder', 'kneeN', 'ankleN', 'toeN', 'kneeF', 'ankleF', 'toeF', 'elbowN', 'wristN', 'elbowF', 'wristF'];
const LEG_PTS: (keyof Skeleton)[] = ['kneeN', 'ankleN', 'toeN', 'kneeF', 'ankleF', 'toeF'];
const lowest = (sk: Skeleton, keys: (keyof Skeleton)[]) => Math.max(...keys.map((k) => sk[k].y));

/** Bascule r pour que les mains et les jambes touchent le même sol. */
export function fitPose(p: Pose): Pose {
  let lo = p.r - 45, hi = p.r + 45;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const sk = skeleton({ ...p, r: mid });
    const diff = Math.max(sk.wristN.y, sk.wristF.y) - lowest(sk, LEG_PTS);
    if (diff > 0) hi = mid; else lo = mid;
  }
  return { ...p, r: (lo + hi) / 2 };
}

export const GROUND = 0;

/** Place le squelette dans la scène selon l'ancrage de la démo. `ref` = squelette posé de la première image. */
export function place(p: Pose, demo: Demo, ref?: Skeleton): Skeleton {
  const pose = demo.fit ? fitPose(p) : p;
  const sk = skeleton(pose);
  const anchor = demo.anchor ?? 'feet';
  let dx = 0, dy = 0;
  if (anchor === 'fixed' && demo.origin) {
    dx = demo.origin.x; dy = demo.origin.y;
  } else if (anchor === 'fixed' && ref) {
    dx = ref.hip.x; dy = ref.hip.y;
  } else if (anchor === 'hands' && ref) {
    dx = ref.wristN.x - sk.wristN.x; dy = ref.wristN.y - sk.wristN.y;
  } else {
    dy = GROUND - lowest(sk, BODY_PTS);
    if (anchor === 'feet' && ref) dx = ref.ankleN.x - sk.ankleN.x;
    else if (anchor === 'feet') dx = -sk.ankleN.x;
  }
  const out = transform(sk, (q) => ({ x: q.x + dx + pose.dx, y: q.y + dy + pose.dy }));
  if (demo.pointToes) {
    for (const [knee, ankle, toe] of [['kneeN', 'ankleN', 'toeN'], ['kneeF', 'ankleF', 'toeF']] as const) {
      const k = out[knee], a = out[ankle], len = Math.hypot(a.x - k.x, a.y - k.y);
      out[toe] = { x: a.x + ((a.x - k.x) / len) * L.foot, y: a.y + ((a.y - k.y) / len) * L.foot };
    }
  }
  return out;
}

export function lerpPose(a: Pose, b: Pose, u: number): Pose {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Pose)[]) out[k] = a[k] + (b[k] - a[k]) * u;
  return out;
}

/** Pente en une image clé : nulle aux extrêmes (le geste ralentit et repart), moyenne harmonique sinon. */
function slope(prev: number, cur: number, next: number, dPrev: number, dNext: number) {
  const l = (cur - prev) / dPrev, r = (next - cur) / dNext;
  if (l * r <= 0) return 0;
  return 2 / (1 / l + 1 / r);
}

function hermite(a: number, b: number, ma: number, mb: number, d: number, u: number) {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * d * ma + (-2 * u3 + 3 * u2) * b + (u3 - u2) * d * mb;
}

export function fullPose(p: Partial<Pose>): Pose {
  return { ...STAND, ...p };
}

export function cycleMs(d: Demo) {
  return d.frames.reduce((s, f) => s + f.ms, 0);
}

/**
 * Pose à l'instant `ms` (en boucle). Chaque image clé est la pose atteinte à la fin de sa durée ;
 * sa consigne s'affiche pendant le mouvement qui y mène. L'interpolation garde une vitesse continue.
 */
export function poseAt(d: Demo, ms: number): { pose: Pose; frame: number; u: number } {
  const n = d.frames.length, total = cycleMs(d);
  let t = ((ms % total) + total) % total;
  let i = 0;
  for (; i < n - 1 && t >= d.frames[i].ms; i++) t -= d.frames[i].ms;
  const u = Math.min(1, t / d.frames[i].ms);
  if (d.gen) {
    const period = d.period ?? total;
    return { pose: fullPose(d.gen((((ms % period) + period) % period) / period)), frame: i, u };
  }
  const at = (j: number) => fullPose(d.frames[((j % n) + n) % n].pose);
  const dur = (j: number) => d.frames[((j % n) + n) % n].ms;
  const A = at(i - 1), B = at(i), P0 = at(i - 2), N1 = at(i + 1);
  const out = { ...A };
  for (const k of Object.keys(A) as (keyof Pose)[]) {
    const ma = slope(P0[k], A[k], B[k], dur(i - 1), dur(i));
    const mb = slope(A[k], B[k], N1[k], dur(i), dur(i + 1));
    out[k] = hermite(A[k], B[k], ma, mb, dur(i), u);
  }
  return { pose: out, frame: i, u };
}

/** Numéro de la consigne en cours : celle de la dernière image clé parlée (jusqu'à `frame`, en boucle). */
export function stepAt(d: Demo, frame: number): number {
  for (let k = 0; k < d.frames.length; k++) {
    const say = d.frames[(frame - k + d.frames.length) % d.frames.length].say;
    if (say) return Math.max(0, d.steps.indexOf(say));
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Poses de base

const SQUAT_LOW = P({ t: 38, hN: 95, kN: 120, hF: 95, kF: 120, sN: 80, eN: 0, sF: 80, eF: 0 });
const HANG = P({ sN: 0, eN: 4, sF: 0, eF: 4 });
const OVERHEAD = P({ sN: 180, eN: 0, sF: 178, eF: 0 });


type F = [Partial<Pose>, number, string?];
/** Construit une démo : les consignes sont reprises, dans l'ordre, des images clés parlées. */
function demo(frames: F[], opts: Omit<Demo, 'frames' | 'steps'> = {}): Demo {
  const fr = frames.map(([pose, ms, say]) => ({ pose, ms, say }));
  return { ...opts, frames: fr, steps: fr.flatMap((f) => (f.say ? [f.say] : [])) };
}

const SIT = P({ t: 30, hN: 88, kN: 92, hF: 88, kF: 92, sN: 80, eN: 0, sF: 80, eF: 0 });
const SQUAT_MID = P({ t: 18, hN: 45, kN: 60, hF: 45, kF: 60, sN: 50, eN: 0, sF: 50, eF: 0 });
const BRIDGE_DOWN = P({ r: -90, hN: 45, kN: 135, hF: 45, kF: 135, sN: 0, eN: 0, sF: 0, eF: 0 });
const BRIDGE_UP = P({ r: -90, t: -30, hN: 15, kN: 105, hF: 15, kF: 105, sN: 25, eN: 0, sF: 25, eF: 0 });
const WALL_OUT = P({ r: 22, sN: 68, eN: 0, sF: 68, eF: 0 });
const WALL_IN = P({ r: 36, sN: 18, eN: 105, sF: 18, eF: 105 });
const PUSH_UP = P({ r: 70, sN: 90, eN: 0, sF: 90, eF: 0 });
const PUSH_LOW = P({ r: 80, sN: -10, eN: 140, sF: -10, eF: 140 });
const ROW_HANG = P({ t: 58, hN: 25, kN: 30, hF: 25, kF: 30, sN: 0, eN: 0, sF: 0, eF: 0 });
const ROW_PULL = P({ ...ROW_HANG, sN: -55, eN: 85, sF: -55, eF: 85 });
const BAND_OUT = P({ hN: 8, kN: 14, hF: -4, kF: 14, sN: 88, eN: 0, sF: 88, eF: 0 });
const BAND_IN = P({ ...BAND_OUT, sN: -25, eN: 110, sF: -25, eF: 110 });
const RACK = P({ sN: 15, eN: 160, sF: 15, eF: 160 });
const SPLIT_UP = P({ hN: 32, kN: 6, hF: -22, kF: 8, ...HANG });
const SPLIT_LOW = P({ hN: 82, kN: 84, hF: -6, kF: 86, ...HANG });
const STEP_ON = P({ hN: 62, kN: 75, hF: -4, kF: 2, ...HANG });
const STEP_TOP = P({ hN: 2, kN: 2, hF: 55, kF: 75, ...HANG, dx: 30, dy: -24 });
const BAR_BACK = P({ sN: -35, eN: -145, sF: -35, eF: -145 });
const BACK_LOW = P({ t: 40, hN: 95, kN: 118, hF: 95, kF: 118, sN: 5, eN: -175, sF: 5, eF: -175 });
const DL_LOW = P({ t: 62, hN: 70, kN: 85, hF: 70, kF: 85, sN: -2, eN: 0, sF: -2, eF: 0 });
const DL_TOP = P({ ...HANG, sN: 2, sF: 2 });
const BENCH_UP = P({ r: -90, hN: 0, kN: 90, hF: 0, kF: 90, sN: 90, eN: 0, sF: 90, eF: 0 });
const BENCH_LOW = P({ ...BENCH_UP, sN: -55, eN: 140, sF: -55, eF: 140 });
const PULL_HANG = P({ hN: 10, kN: 35, hF: 4, kF: 35, sN: 180, eN: 0, sF: 180, eF: 0 });
const PULL_TOP = P({ hN: 14, kN: 40, hF: 8, kF: 40, sN: 25, eN: 150, sF: 25, eF: 150 });
const GOBLET_LOW = P({ t: 30, hN: 95, kN: 120, hF: 95, kF: 120, sN: 40, eN: 120, sF: 40, eF: 120 });
const HINGE = P({ t: 72, hN: -8, kN: 14, hF: -8, kF: 14, sN: 2, eN: 0, sF: 2, eF: 0 });
const PLANK = P({ r: 75, sN: 90, eN: 90, sF: 90, eF: 90 });
const SIDE = P({ r: 72, sN: 90, eN: 90, sF: -90, eF: 0 });
const BUG = P({ r: -90, hN: 90, kN: 90, hF: 90, kF: 90, sN: 90, eN: 0, sF: 90, eF: 0 });
const BUG_A = P({ ...BUG, hF: 14, kF: 0, sN: 172 });
const BUG_B = P({ ...BUG, hN: 14, kN: 0, sF: 172 });
const CROUCH = P({ t: 30, hN: 60, kN: 85, hF: 60, kF: 85, sN: -55, eN: 10, sF: -55, eF: 10 });
const KNEES = P({ r: 90, hN: 90, kN: 90, hF: 90, kF: 90, sN: 90, eN: 0, sF: 90, eF: 0 });
const BALANCE = P({ hN: 70, kN: 85, sN: 80, eN: 0, sF: 70, eF: 0 });
const FOLD = P({ t: 78, c: 5, hN: -6, hF: -6, sN: 8, eN: 0, sF: 8, eF: 0 });


// ---------------------------------------------------------------------------
// Mouvements cycliques calculés en continu (aucun à-coup)

const TAU = Math.PI * 2;
const pos = (x: number) => Math.max(0, x);

/** Marche / course : amplitude de hanche, flexion de genou en phase d'oscillation, bras opposés. */
function gait(o: { amp: number; knee: number; lean: number; arm: number; elbow: number; flight: number; base?: number }) {
  return (ph: number): Partial<Pose> => {
    const th = ph * TAU, s = Math.sin(th);
    // le genou se plie pendant que la jambe revient vers l'avant, puis se tend avant de poser le pied
    const kneeOf = (a: number) => (o.base ?? 4) + o.knee * pos(Math.sin(a - 0.9)) ** 1.4;
    return {
      t: o.lean,
      hN: o.amp * s, kN: kneeOf(th + Math.PI / 2),
      hF: -o.amp * s, kF: kneeOf(th + Math.PI / 2 + Math.PI),
      sN: -o.arm * s, eN: o.elbow, sF: o.arm * s, eF: o.elbow,
      dy: -o.flight * s * s,
    };
  };
}

const WALK = gait({ amp: 21, knee: 42, lean: 3, arm: 18, elbow: 18, flight: 0 });
const BRISK = gait({ amp: 25, knee: 48, lean: 5, arm: 34, elbow: 82, flight: 0 });
const RUN = gait({ amp: 36, knee: 95, lean: 11, arm: 40, elbow: 92, flight: 7, base: 14 });
const SPRINT = gait({ amp: 50, knee: 115, lean: 20, arm: 55, elbow: 88, flight: 10, base: 16 });

/** Vélo : le pédalier tourne, les jambes suivent les pédales, les mains restent au guidon. */
export const BIKE_GEO = { crank: { x: 18, y: 60 }, crankR: 17, bar: { x: 72, y: -26 }, lean: 30 };
export function pedal(ph: number, far = false): Pt {
  const a = ph * TAU + (far ? Math.PI : 0);
  return { x: BIKE_GEO.crank.x + BIKE_GEO.crankR * Math.sin(a), y: BIKE_GEO.crank.y - BIKE_GEO.crankR * Math.cos(a) };
}
function BIKE_GEN(ph: number): Partial<Pose> {
  const foot = (p: Pt) => ikLeg({ x: p.x - 5, y: p.y - 5 });
  const n = foot(pedal(ph)), f = foot(pedal(ph, true));
  const arm = ikArm(BIKE_GEO.lean, BIKE_GEO.bar);
  return { t: BIKE_GEO.lean, hN: n.h, kN: n.k, hF: f.h, kF: f.k, sN: arm.s, eN: arm.e, sF: arm.s, eF: arm.e };
}

/** Crawl : les bras tournent en continu, le coude se plie au retour au-dessus de l'eau. */
function SWIM_GEN(ph: number): Partial<Pose> {
  const sN = 180 - ph * 360, sF = sN - 180;
  const bend = (s: number) => 55 * pos(Math.sin(rad(-s))); // coude plié quand le bras revient par-dessus
  const kick = Math.sin(ph * TAU * 3);
  return { r: 86, sN, eN: bend(sN), sF, eF: bend(sF), hN: 7 * kick, kN: 12 + 6 * kick, hF: -7 * kick, kF: 12 - 6 * kick };
}

function KNEES_GEN(ph: number): Partial<Pose> {
  const s = Math.sin(ph * TAU);
  return {
    t: 2, hN: 88 * pos(s) ** 0.8, kN: 4 + 96 * pos(s) ** 0.8, hF: 88 * pos(-s) ** 0.8, kF: 4 + 96 * pos(-s) ** 0.8,
    sN: -42 * s, eN: 90, sF: 42 * s, eF: 90, dy: -5 * Math.abs(s),
  };
}

function CIRCLES_GEN(ph: number): Partial<Pose> {
  const a = ph * 360;
  return { sN: a, eN: 4, sF: a - 8, eF: 4, t: -2 * Math.sin(rad(a)) };
}

/** Consignes seules, pour une démo calculée en continu. */
const says = (ms: number, ...lines: string[]): F[] => lines.map((l) => [{}, ms, l]);

/** Démo d'un exercice, retrouvée par l'identifiant du moteur de séances. */
export const DEMOS: Record<string, Demo> = {
  walk: demo(says(2200, 'Regard droit devant, épaules relâchées', 'Pose le talon puis déroule le pied', 'Balance les bras en opposition aux jambes'), { gen: WALK, period: 1150, anchor: 'hip', props: ['track'], groundSpeed: 0.115 }),
  'brisk-walk-intervals': demo(says(2200, 'Deux minutes à allure rapide', 'Bras pliés, ils rythment le pas', 'Puis une minute tranquille pour récupérer'), { gen: BRISK, period: 900, anchor: 'hip', props: ['track'], groundSpeed: 0.17 }),
  run: demo(says(2100, 'Buste légèrement penché vers l’avant', 'Foulée courte, pied sous le bassin', 'Coudes à 90°, mains détendues'), { gen: RUN, period: 700, anchor: 'hip', props: ['track'], groundSpeed: 0.3 }),
  intervals: demo(says(2100, '30 secondes d’effort intense', 'Puis 30 secondes en trottinant', 'Respire, et recommence'), { gen: RUN, period: 600, anchor: 'hip', props: ['track'], groundSpeed: 0.35 }),
  bike: demo(says(2400, 'Selle à hauteur de hanche', 'Pédale de façon régulière', 'Genou légèrement fléchi en bas'), { gen: BIKE_GEN, period: 1100, anchor: 'fixed', origin: { x: -18, y: -84 }, props: ['bike', 'track'], groundSpeed: 0.2 }),
  swim: demo(says(2400, 'Allongé sur l’eau, regard vers le fond', 'Un bras après l’autre, loin devant', 'Petits battements de jambes réguliers'), { gen: SWIM_GEN, period: 2000, anchor: 'fixed', origin: { x: 0, y: -46 }, props: ['water'], pointToes: true }),
  'chair-squat': demo([
    [STAND, 800, 'Debout devant la chaise, pieds écartés'],
    [SIT, 1700, 'Assieds-toi lentement, bras devant'],
    [SIT, 500],
    [STAND, 1300, 'Relève-toi sans les mains, dos droit'],
  ], { props: ['chair'] }),
  squat: demo([
    [STAND, 700, 'Pieds largeur d’épaules'],
    [SQUAT_MID, 800, 'Descends, fesses vers l’arrière'],
    [SQUAT_LOW, 700, 'Genoux dans l’axe des pieds'],
    [STAND, 1000, 'Pousse dans les talons pour remonter'],
  ]),
  'glute-bridge': demo([
    [BRIDGE_DOWN, 900, 'Allongé, genoux pliés, pieds au sol'],
    [BRIDGE_UP, 1000, 'Monte le bassin en serrant les fessiers'],
    [BRIDGE_UP, 1300, 'Tiens 2 secondes en haut'],
    [BRIDGE_DOWN, 1300, 'Redescends lentement'],
  ], { anchor: 'hip' }),
  'wall-pushup': demo([
    [WALL_OUT, 800, 'Mains au mur, à hauteur d’épaules'],
    [WALL_IN, 1500, 'Corps gainé, plie les coudes'],
    [WALL_OUT, 1100, 'Pousse le mur pour revenir'],
  ], { props: ['wall'] }),
  pushup: demo([
    [PUSH_UP, 800, 'Mains sous les épaules, corps droit'],
    [PUSH_LOW, 1400, 'Descends, coudes à 45°'],
    [PUSH_LOW, 400, 'Poitrine près du sol'],
    [PUSH_UP, 1000, 'Pousse pour remonter, gainé'],
  ], { fit: true }),
  'row-db': demo([
    [ROW_HANG, 900, 'Buste penché, dos plat'],
    [ROW_PULL, 1000, 'Tire le coude vers la hanche'],
    [ROW_HANG, 1300, 'Redescends en contrôlant'],
  ], { props: ['dumbbells'] }),
  'band-row': demo([
    [BAND_OUT, 900, 'Bras tendus devant, élastique tendu'],
    [BAND_IN, 1000, 'Tire en serrant les omoplates'],
    [BAND_OUT, 1300, 'Reviens lentement'],
  ], { props: ['band'] }),
  'shoulder-press': demo([
    [RACK, 800, 'Haltères à hauteur d’épaules'],
    [OVERHEAD, 1000, 'Pousse vers le plafond'],
    [OVERHEAD, 600, 'Ventre serré, sans cambrer'],
    [RACK, 1400, 'Redescends en 2 secondes'],
  ], { props: ['dumbbells'] }),
  lunge: demo([
    [SPLIT_UP, 800, 'Un grand pas en avant'],
    [SPLIT_LOW, 1300, 'Descends le genou arrière vers le sol'],
    [SPLIT_UP, 1100, 'Buste droit, remonte en poussant'],
  ]),
  'step-up': demo([
    [STEP_ON, 900, 'Un pied à plat sur la marche'],
    [STEP_TOP, 1100, 'Pousse par le talon pour monter'],
    [STEP_TOP, 500],
    [STEP_ON, 1100, 'Redescends en contrôlant'],
  ], { props: ['box'] }),
  'back-squat': demo([
    [BAR_BACK, 800, 'Barre sur le haut du dos'],
    [BACK_LOW, 1400, 'Descends en gardant le dos neutre'],
    [BAR_BACK, 1100, 'Remonte en poussant le sol'],
    [BAR_BACK, 900, 'Charge validée par ton coach'],
  ], { props: ['barbell'] }),
  deadlift: demo([
    [DL_LOW, 800, 'Barre au-dessus du milieu du pied'],
    [DL_LOW, 700, 'Dos neutre, bras tendus'],
    [DL_TOP, 1300, 'Pousse le sol, hanches et épaules ensemble'],
    [DL_LOW, 1400, 'Redescends la barre le long des jambes'],
  ], { props: ['barbell'] }),
  bench: demo([
    [BENCH_UP, 800, 'Allongé, pieds bien ancrés au sol'],
    [BENCH_LOW, 1400, 'Descends la barre vers la poitrine'],
    [BENCH_UP, 1000, 'Pousse vers le haut, omoplates serrées'],
  ], { anchor: 'hip', props: ['bench', 'barbell'] }),
  pullup: demo([
    [PULL_HANG, 800, 'Suspendu, bras tendus'],
    [PULL_TOP, 1200, 'Tire la poitrine vers la barre'],
    [PULL_TOP, 500, 'Menton au-dessus, sans élan'],
    [PULL_HANG, 1400, 'Redescends jusqu’en bas'],
  ], { anchor: 'hands', props: ['bar'] }),
  'goblet-squat': demo([
    [RACK, 800, 'Haltère contre la poitrine'],
    [GOBLET_LOW, 1400, 'Descends entre tes genoux'],
    [RACK, 1200, 'Remonte, coudes près du corps'],
  ], { props: ['dumbbells'] }),
  'hip-hinge-db': demo([
    [DL_TOP, 700, 'Debout, haltères devant les cuisses'],
    [HINGE, 1300, 'Recule les hanches, dos plat'],
    [HINGE, 500, 'Haltères le long des jambes'],
    [DL_TOP, 1200, 'Serre les fessiers pour remonter'],
  ], { props: ['dumbbells'] }),
  plank: demo([
    [PLANK, 1600, 'Avant-bras au sol, coudes sous les épaules'],
    [{ ...PLANK, c: 1.5 }, 1600, 'Corps aligné de la tête aux talons'],
    [PLANK, 1600, 'Respire normalement, ne bloque pas'],
  ], { fit: true }),
  'dead-bug': demo([
    [BUG, 900, 'Sur le dos, bras vers le plafond, genoux pliés'],
    [BUG_A, 1300, 'Allonge un bras et la jambe opposée'],
    [BUG, 1000, 'Reviens au centre'],
    [BUG_B, 1300, 'Puis l’autre côté, bas du dos collé au sol'],
    [BUG, 1000],
  ], { anchor: 'hip' }),
  'side-plank': demo([
    [SIDE, 1500, 'Sur un avant-bras, coude sous l’épaule'],
    [{ ...SIDE, c: 1 }, 1500, 'Bassin aligné avec les épaules'],
    [SIDE, 1500, 'L’autre bras vers le ciel, respire'],
  ], { fit: true }),
  'box-jump': demo([
    [STAND, 600, 'Debout face à la box'],
    [CROUCH, 450, 'Plie les jambes, bras en arrière'],
    [{ t: 10, hN: 70, kN: 100, hF: 70, kF: 100, sN: 150, eN: 0, sF: 150, eF: 0, dx: 34, dy: -78 }, 300, 'Saute en lançant les bras'],
    [{ t: 28, hN: 60, kN: 80, hF: 60, kF: 80, sN: 70, eN: 0, sF: 70, eF: 0, dx: 66, dy: -40 }, 300, 'Réception souple, genoux fléchis'],
    [{ dx: 66, dy: -40 }, 900],
    [STAND, 1000, 'Redescends en marchant, sans sauter'],
  ], { props: ['box'] }),
  sprint: demo(says(1800, 'Penché vers l’avant au départ', 'Genoux hauts, bras puissants', 'Récupère complètement entre deux sprints'), { gen: SPRINT, period: 520, anchor: 'hip', props: ['track'], groundSpeed: 0.55 }),
  'med-ball': demo([
    [{ sN: 40, eN: 110, sF: 40, eF: 110 }, 800, 'Ballon contre la poitrine'],
    [{ t: -8, ...OVERHEAD }, 700, 'Monte-le au-dessus de la tête'],
    [{ t: 50, hN: 40, kN: 55, hF: 40, kF: 55, sN: 60, eN: 0, sF: 60, eF: 0 }, 350, 'Lance-le au sol avec force'],
    [{ sN: 40, eN: 110, sF: 40, eF: 110 }, 1000, 'Rattrape-le en contrôlant'],
  ], { props: ['ball'] }),
  skipping: demo(says(1800, 'Sur l’avant du pied', 'Monte le genou à hauteur de hanche', 'Alterne vite, bras en rythme'), { gen: KNEES_GEN, period: 620, anchor: 'hip' }),
  'mobility-flow': demo(says(2600, 'Grands cercles de bras, lents', 'Accompagne avec la respiration', 'Sans douleur : réduis l’amplitude si besoin'), { gen: CIRCLES_GEN, period: 2600 }),
  balance: demo([
    [BALANCE, 1400, 'Près d’une chaise pour te rattraper'],
    [{ ...BALANCE, t: 3, sN: 84 }, 1400, 'Lève un genou, tiens 20 secondes'],
    [{ ...BALANCE, t: -2, sN: 76 }, 1400, 'Regard fixe devant toi'],
  ], { props: ['chair'] }),
  stretch: demo([
    [OVERHEAD, 1400, 'Grandis-toi, bras vers le ciel'],
    [FOLD, 1400, 'Penche-toi doucement vers l’avant'],
    [FOLD, 1800, 'Tiens 20 à 30 secondes en respirant'],
    [OVERHEAD, 1400, 'Remonte en déroulant le dos'],
  ]),
  'cat-cow': demo([
    [KNEES, 900, 'À quatre pattes, mains sous les épaules'],
    [{ ...KNEES, c: -9 }, 1500, 'Inspire : creuse le dos, regard devant'],
    [{ ...KNEES, c: 12 }, 1500, 'Expire : arrondis le dos, menton rentré'],
  ], { fit: true, pointToes: true }),
};

/** Pose de départ d'une démo (sert de référence pour l'ancrage et les accessoires). */
export const startPose = (d: Demo) => fullPose(d.gen ? d.gen(0) : d.frames[0].pose);

// ---------------------------------------------------------------------------
// Mouvement naturel : ce qui distingue un corps d'un pantin.

/** Les bras peuvent suivre le corps avec retard sauf s'ils sont en appui (sol, mur, barre, guidon). */
export function canFollow(d: Demo) {
  return !d.fit && d.anchor !== 'hands' && !d.props?.some((p) => p === 'bike' || p === 'wall' || p === 'barbell');
}

const near = (a: number, b: number) => Math.abs(a - b) < 3;

/**
 * Pose « vivante » à l'instant `ms` :
 * - les bras suivent avec un léger retard (le côté éloigné un peu plus) : mouvement qui se propage ;
 * - quand les deux côtés sont identiques, le côté éloigné est légèrement décalé, comme un vrai corps vu de profil ;
 * - une respiration lente garde le personnage vivant pendant les maintiens.
 */
export function livePose(d: Demo, ms: number): { pose: Pose; frame: number; u: number } {
  const at = poseAt(d, ms);
  const p = { ...at.pose };
  const standing = Math.abs(p.r) < 30;
  if (canFollow(d)) {
    const lagN = poseAt(d, ms - 60).pose, lagF = poseAt(d, ms - 100).pose;
    p.sN = lagN.sN; p.eN = lagN.eN; p.sF = lagF.sF; p.eF = lagF.eF;
    if (standing && !d.gen) {
      if (near(p.sN, p.sF)) { p.sF -= 8; p.eF += 6; }
      if (near(p.hN, p.hF) && near(p.kN, p.kF)) { p.hF -= 4; p.kF += 3; }
    }
  }
  const breath = Math.sin((ms / 3400) * Math.PI * 2);
  if (!d.props?.includes('bike')) {
    if (standing) { p.t += 0.9 * breath; if (canFollow(d)) { p.sN += 1.2 * breath; p.sF += 1.2 * breath; } }
    else p.c += 0.6 * breath;
  }
  return { pose: p, frame: at.frame, u: at.u };
}
