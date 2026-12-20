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
  return transform(sk, (q) => rotate(q, p.r));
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
  if (anchor === 'fixed' && ref) {
    dx = ref.hip.x; dy = ref.hip.y;
  } else if (anchor === 'hands' && ref) {
    dx = ref.wristN.x - sk.wristN.x; dy = ref.wristN.y - sk.wristN.y;
  } else {
    dy = GROUND - lowest(sk, BODY_PTS);
    if (anchor === 'feet' && ref) dx = ref.ankleN.x - sk.ankleN.x;
    else if (anchor === 'feet') dx = -sk.ankleN.x;
  }
  return transform(sk, (q) => ({ x: q.x + dx + pose.dx, y: q.y + dy + pose.dy }));
}

const ROTARY: (keyof Pose)[] = ['sN', 'sF'];
export function lerpPose(a: Pose, b: Pose, u: number): Pose {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Pose)[]) {
    // les épaules tournent par le chemin le plus court (cercles de bras, nage)
    const d = ROTARY.includes(k) ? ((((b[k] - a[k]) % 360) + 540) % 360) - 180 : b[k] - a[k];
    out[k] = a[k] + d * u;
  }
  return out;
}

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

export function fullPose(p: Partial<Pose>): Pose {
  return { ...STAND, ...p };
}

export function cycleMs(d: Demo) {
  return d.frames.reduce((s, f) => s + f.ms, 0);
}

/**
 * Pose à l'instant `ms` (en boucle). Chaque image clé est la pose atteinte à la fin de sa durée :
 * on va de l'image précédente vers elle, et sa consigne s'affiche pendant ce mouvement.
 */
export function poseAt(d: Demo, ms: number): { pose: Pose; frame: number } {
  const n = d.frames.length;
  let t = ((ms % cycleMs(d)) + cycleMs(d)) % cycleMs(d);
  for (let i = 0; i < n; i++) {
    const f = d.frames[i];
    if (t < f.ms || i === n - 1) {
      const a = fullPose(d.frames[(i - 1 + n) % n].pose);
      return { pose: lerpPose(a, fullPose(f.pose), ease(Math.min(1, t / f.ms))), frame: i };
    }
    t -= f.ms;
  }
  return { pose: fullPose(d.frames[0].pose), frame: 0 };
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

const ARMS_SWING = (a: number, bend = 25) => ({ sN: -a, eN: bend, sF: a, eF: bend });
const walkA = P({ hN: 24, kN: 6, hF: -20, kF: 18, ...ARMS_SWING(22) });
const walkB = P({ hN: -20, kN: 18, hF: 24, kF: 6, ...ARMS_SWING(-22) });
const runA = P({ t: 10, hN: 45, kN: 70, hF: -30, kF: 60, sN: -45, eN: 95, sF: 45, eF: 95, dy: -6 });
const runB = P({ t: 10, hN: -30, kN: 60, hF: 45, kF: 70, sN: 45, eN: 95, sF: -45, eF: 95, dy: -6 });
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
const BIKE = (a: number): Partial<Pose> => {
  // pédalage : la cuisse et le genou suivent un cercle, l'autre jambe est en opposition
  const leg = (p: number) => ({ h: 47 + 28 * Math.sin(rad(p)), k: 65 + 45 * Math.cos(rad(p)) });
  const n = leg(a), f = leg(a + 180);
  return { t: 32, hN: n.h, kN: n.k, hF: f.h, kF: f.k, sN: 70, eN: 10, sF: 70, eF: 10 };
};
const SWIM = (a: number): Partial<Pose> => ({ r: 88, sN: 180 - a, eN: 15, sF: -a, eF: 15, hN: a % 180 ? -8 : 8, hF: a % 180 ? 8 : -8 });
const KNEE_UP = (near: boolean): Partial<Pose> => (near
  ? { hN: 85, kN: 95, hF: -2, kF: 4, sN: -40, eN: 90, sF: 40, eF: 90, dy: -8 }
  : { hN: -2, kN: 4, hF: 85, kF: 95, sN: 40, eN: 90, sF: -40, eF: 90, dy: -8 });
const BALANCE = P({ hN: 70, kN: 85, sN: 80, eN: 0, sF: 70, eF: 0 });
const FOLD = P({ t: 78, c: 5, hN: -6, hF: -6, sN: 8, eN: 0, sF: 8, eF: 0 });
const runFast = (a: Partial<Pose>) => ({ ...a, t: 22, hN: a === runA ? 70 : -40, hF: a === runA ? -40 : 70 });

/** Démo d'un exercice, retrouvée par l'identifiant du moteur de séances. */
export const DEMOS: Record<string, Demo> = {
  walk: demo([
    [walkA, 520, 'Regard droit devant, épaules relâchées'], [walkB, 520],
    [walkA, 520, 'Pose le talon puis déroule le pied'], [walkB, 520],
    [walkA, 520, 'Balance les bras en opposition aux jambes'], [walkB, 520],
  ], { anchor: 'hip', props: ['track'] }),
  'brisk-walk-intervals': demo([
    [{ ...walkA, hN: 28, hF: -24, sN: -35, eN: 80, sF: 35, eF: 80 }, 400, 'Deux minutes à allure rapide'],
    [{ ...walkB, hN: -24, hF: 28, sN: 35, eN: 80, sF: -35, eF: 80 }, 400],
    [{ ...walkA, hN: 28, hF: -24, sN: -35, eN: 80, sF: 35, eF: 80 }, 400, 'Bras pliés, ils rythment le pas'],
    [{ ...walkB, hN: -24, hF: 28, sN: 35, eN: 80, sF: -35, eF: 80 }, 400],
    [walkA, 600, 'Puis une minute tranquille pour récupérer'], [walkB, 600],
  ], { anchor: 'hip', props: ['track'] }),
  run: demo([
    [runA, 340, 'Buste légèrement penché vers l’avant'], [runB, 340],
    [runA, 340, 'Foulée courte, pied sous le bassin'], [runB, 340],
    [runA, 340, 'Coudes à 90°, mains détendues'], [runB, 340],
  ], { anchor: 'hip', props: ['track'] }),
  intervals: demo([
    [{ ...runA, t: 16 }, 260, '30 secondes d’effort intense'], [{ ...runB, t: 16 }, 260],
    [{ ...runA, t: 16 }, 260], [{ ...runB, t: 16 }, 260],
    [{ ...runA, hN: 30, kN: 50, hF: -20, kF: 45 }, 480, 'Puis 30 secondes en trottinant'],
    [{ ...runB, hN: -20, kN: 45, hF: 30, kF: 50 }, 480, 'Respire, et recommence'],
  ], { anchor: 'hip', props: ['track'] }),
  bike: demo([
    [BIKE(0), 220, 'Selle à hauteur de hanche'], [BIKE(90), 220], [BIKE(180), 220], [BIKE(270), 220],
    [BIKE(0), 220, 'Pédale de façon régulière'], [BIKE(90), 220], [BIKE(180), 220], [BIKE(270), 220],
    [BIKE(0), 220, 'Genou légèrement fléchi en bas'], [BIKE(90), 220], [BIKE(180), 220], [BIKE(270), 220],
  ], { anchor: 'fixed', props: ['bike'] }),
  swim: demo([
    [SWIM(0), 600, 'Allongé sur l’eau, regard vers le fond'], [SWIM(90), 600],
    [SWIM(180), 600, 'Un bras après l’autre, loin devant'], [SWIM(270), 600],
    [SWIM(0), 600, 'Petits battements de jambes réguliers'], [SWIM(90), 600], [SWIM(180), 600], [SWIM(270), 600],
  ], { anchor: 'fixed', props: ['water'] }),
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
  sprint: demo([
    [runFast(runA), 230, 'Penché vers l’avant au départ'], [runFast(runB), 230],
    [runFast(runA), 230, 'Genoux hauts, bras puissants'], [runFast(runB), 230],
    [runFast(runA), 230, 'Récupère complètement entre deux sprints'], [runFast(runB), 230],
  ], { anchor: 'hip', props: ['track'] }),
  'med-ball': demo([
    [{ sN: 40, eN: 110, sF: 40, eF: 110 }, 800, 'Ballon contre la poitrine'],
    [{ t: -8, ...OVERHEAD }, 700, 'Monte-le au-dessus de la tête'],
    [{ t: 50, hN: 40, kN: 55, hF: 40, kF: 55, sN: 60, eN: 0, sF: 60, eF: 0 }, 350, 'Lance-le au sol avec force'],
    [{ sN: 40, eN: 110, sF: 40, eF: 110 }, 1000, 'Rattrape-le en contrôlant'],
  ], { props: ['ball'] }),
  skipping: demo([
    [KNEE_UP(true), 260, 'Sur l’avant du pied'], [KNEE_UP(false), 260],
    [KNEE_UP(true), 260, 'Monte le genou à hauteur de hanche'], [KNEE_UP(false), 260],
    [KNEE_UP(true), 260, 'Alterne vite, bras en rythme'], [KNEE_UP(false), 260],
  ], { anchor: 'hip' }),
  'mobility-flow': demo([
    [{ sN: 90, eN: 0, sF: 90, eF: 0 }, 700, 'Grands cercles de bras, lents'],
    [{ sN: 180, eN: 0, sF: 180, eF: 0 }, 700],
    [{ sN: 270, eN: 0, sF: 270, eF: 0 }, 700, 'Accompagne avec la respiration'],
    [{ sN: 0, eN: 0, sF: 0, eF: 0 }, 700, 'Sans douleur : réduis l’amplitude si besoin'],
  ]),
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
    [{ ...KNEES, c: -9 }, 1500, 'Inspire : creuse le dos, regard devant'],
    [{ ...KNEES, c: 12 }, 1500, 'Expire : arrondis le dos, menton rentré'],
  ], { fit: true }),
};
