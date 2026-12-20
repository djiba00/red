import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BIKE_GEO, DEMOS, GROUND, L, cycleMs, livePose, pedal, place, startPose, poseAt, stepAt, type Demo, type Pt, type Skeleton } from '../engine/moves';
import { Icon } from './ui';

// Couleurs du personnage
const SKIN = '#8a5a3b';
const SKIN_FAR = '#6b4329';
const TOP = '#1b1f4b';
const TOP_FAR = '#141737';
const SHORTS = '#e9b44c';
const SHORTS_FAR = '#c9952f';
const SHOE = '#a51f45';
const SOLE = '#f4f1ea';
const HAIR = '#1d1414';
const PROP = '#c7c9da';
const PROP_DARK = '#8f92ad';
const METAL = '#3f4262';

const W = 360, H = 230, FLOOR = 196;

const along = (a: Pt, b: Pt, u: number): Pt => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const line = (a: Pt, b: Pt) => `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
const poly = (...p: Pt[]) => p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('');

/** Cadre qui contient tout le mouvement, calculé une fois par démo. */
function frameBox(demo: Demo, ref: Skeleton) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity;
  const total = Math.max(cycleMs(demo), demo.period ?? 0);
  for (let ms = 0; ms < total; ms += 40) {
    const sk = place(livePose(demo, ms).pose, demo, ref);
    for (const p of Object.values(sk)) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y);
    }
  }
  if (demo.props?.includes('bike')) { minX = Math.min(minX, ref.hip.x - 90); maxX = Math.max(maxX, ref.hip.x + 120); }
  minY = Math.min(minY - L.head - 4, ref.wristN.y - 12);
  return { minX: minX - 18, maxX: maxX + 18, minY: minY - 6 };
}

/** Segment effilé (capsule) entre a et b, de rayons ra et rb : forme d'un membre. */
function capsule(a: Pt, b: Pt, ra: number, rb: number) {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 0.001;
  const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, n = { x: -d.y, y: d.x };
  const f = (q: number) => q.toFixed(2);
  return `M${f(a.x + n.x * ra)} ${f(a.y + n.y * ra)}L${f(b.x + n.x * rb)} ${f(b.y + n.y * rb)}`
    + `A${rb} ${rb} 0 0 0 ${f(b.x - n.x * rb)} ${f(b.y - n.y * rb)}`
    + `L${f(a.x - n.x * ra)} ${f(a.y - n.y * ra)}A${ra} ${ra} 0 0 0 ${f(a.x + n.x * ra)} ${f(a.y + n.y * ra)}Z`;
}

/** Un groupe de formes dessiné en deux passes : contour d'abord, remplissage ensuite (articulations sans couture). */
function Part({ shapes }: { shapes: { d: string; fill: string; ink: string }[] }) {
  return (
    <g>
      {shapes.map((s, i) => <path key={`o${i}`} d={s.d} fill={s.ink} stroke={s.ink} strokeWidth={2.4} strokeLinejoin="round" />)}
      {shapes.map((s, i) => <path key={`f${i}`} d={s.d} fill={s.fill} />)}
    </g>
  );
}

const INK_SKIN = '#4e2f1b', INK_TOP = '#0b0c22', INK_SHORTS = '#8a6418', INK_SHOE = '#5e0f26';
const unit = (a: Pt, b: Pt) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };

function Arm({ sk, far }: { sk: Skeleton; far?: boolean }) {
  const elbow = far ? sk.elbowF : sk.elbowN, wrist = far ? sk.wristF : sk.wristN;
  const skin = far ? SKIN_FAR : SKIN, top = far ? TOP_FAR : TOP;
  const d = unit(elbow, wrist);
  const hand = { x: wrist.x + d.x * 6, y: wrist.y + d.y * 6 };
  return (
    <Part shapes={[
      { d: capsule(sk.shoulder, elbow, 6, 4.8), fill: skin, ink: INK_SKIN },
      { d: capsule(elbow, wrist, 4.8, 3.6), fill: skin, ink: INK_SKIN },
      { d: capsule(wrist, hand, 4.3, 4.6), fill: skin, ink: INK_SKIN },
      { d: capsule(sk.shoulder, along(sk.shoulder, elbow, 0.5), 7.6, 6.4), fill: top, ink: INK_TOP },
    ]} />
  );
}

function Leg({ sk, far }: { sk: Skeleton; far?: boolean }) {
  const [knee, ankle, toe] = far ? [sk.kneeF, sk.ankleF, sk.toeF] : [sk.kneeN, sk.ankleN, sk.toeN];
  const skin = far ? SKIN_FAR : SKIN, shorts = far ? SHORTS_FAR : SHORTS;
  const f = unit(ankle, toe);
  const heel = { x: ankle.x - f.x * 4.5, y: ankle.y - f.y * 4.5 };
  const tip = { x: toe.x - f.x * 1.5, y: toe.y - f.y * 1.5 };
  // semelle : décalée du côté opposé au tibia
  const shin = unit(knee, ankle);
  const side = f.x * shin.y - f.y * shin.x > 0 ? 1 : -1;
  const n = { x: -f.y * side, y: f.x * side };
  const so = (q: Pt) => ({ x: q.x + n.x * 4.2, y: q.y + n.y * 4.2 });
  return (
    <g>
      <Part shapes={[
        { d: capsule(sk.hip, knee, 8.2, 5.8), fill: skin, ink: INK_SKIN },
        { d: capsule(knee, ankle, 5.8, 3.8), fill: skin, ink: INK_SKIN },
        { d: capsule(sk.hip, along(sk.hip, knee, 0.56), 9.6, 7.6), fill: shorts, ink: INK_SHORTS },
        { d: capsule(heel, tip, 4.8, 4), fill: SHOE, ink: INK_SHOE },
      ]} />
      <path d={line(so(heel), so(tip))} stroke={SOLE} strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

type Layer = 'back' | 'mid' | 'near' | 'front';
interface SceneCtx { id: string; demo: Demo; sk: Skeleton; ref: Skeleton; ms: number; frame: number; u: number }

function Figure({ sk, upright, slot }: { sk: Skeleton; upright: boolean; slot: (l: Layer) => ReactNode }) {
  // la tête garde le regard vers l'avant quand le buste se penche (debout) ; allongé, elle suit le buste
  const torsoTilt = Math.atan2(sk.shoulder.x - sk.hip.x, -(sk.shoulder.y - sk.hip.y)) * (180 / Math.PI);
  const tilt = upright ? torsoTilt * 0.55 : torsoTilt;
  const neckBase = along(sk.shoulder, sk.neck, 0.2);
  const hd = { x: Math.sin((tilt * Math.PI) / 180), y: -Math.cos((tilt * Math.PI) / 180) };
  const neckTop = { x: neckBase.x + hd.x * 9, y: neckBase.y + hd.y * 9 };
  const head = { x: neckBase.x + hd.x * (9 + L.head - 2), y: neckBase.y + hd.y * (9 + L.head - 2) };
  // buste : épaules plus larges que la taille, courbure du dos conservée
  const torso = `M${sk.hip.x} ${sk.hip.y}Q${sk.spineCtrl.x} ${sk.spineCtrl.y} ${sk.shoulder.x} ${sk.shoulder.y}`;
  return (
    <g>
      {/* du plus loin au plus proche : côté éloigné, accessoire central, buste, côté proche */}
      <Arm sk={sk} far />
      <Leg sk={sk} far />
      {slot('mid')}
      <g strokeLinecap="round" fill="none">
        <path d={torso} stroke={INK_TOP} strokeWidth={24.5} />
        <path d={capsule(sk.shoulder, neckTop, 4.6, 4.2)} fill={INK_SKIN} stroke={INK_SKIN} strokeWidth={2.4} />
        <path d={torso} stroke={TOP} strokeWidth={21} />
        <path d={capsule(sk.shoulder, neckTop, 4.6, 4.2)} fill={SKIN} />
        {/* poitrine plus large que la taille */}
        <path d={capsule(along(sk.hip, sk.shoulder, 0.55), sk.shoulder, 11, 12.4)} fill={TOP} />
        <path d={capsule(sk.hip, along(sk.hip, sk.shoulder, 0.2), 10.6, 10.4)} fill={SHORTS} stroke={INK_SHORTS} strokeWidth={1.6} />
      </g>
      <g transform={`translate(${head.x.toFixed(2)} ${head.y.toFixed(2)}) rotate(${tilt.toFixed(2)})`}>
        <circle r={L.head} fill={SKIN} stroke={INK_SKIN} strokeWidth={1.6} />
        <path d="M-12.4 -1.5a12.6 12.6 0 0 1 21.8 -9.4a13 13 0 0 1 -3.2 4.4c-6 -3 -12.4 -1 -18.6 5z" fill={HAIR} />
        <circle cx={-2.6} cy={1.8} r={2.7} fill={SKIN_FAR} />
        <path d="M-12.8 -4.2 11.8 -7.2" stroke={SHOE} strokeWidth={3.4} strokeLinecap="round" />
        <path d="M4.2 -3.6q2.4 -1.2 4.6 0" stroke={HAIR} strokeWidth={1.1} strokeLinecap="round" fill="none" />
        <circle cx={6.6} cy={-0.6} r={1.45} fill={HAIR} />
        <path d="M12.4 0.2q2 1.6 0.2 2.8" stroke={INK_SKIN} strokeWidth={1.2} strokeLinecap="round" fill="none" />
        <path d="M5.2 5.4q2.6 1.4 5 -0.6" stroke={HAIR} strokeWidth={1.2} strokeLinecap="round" fill="none" />
      </g>
      {slot('near')}
      <Leg sk={sk} />
      <Arm sk={sk} />
    </g>
  );
}

function Dumbbell({ p, k }: { p: Pt; k: string }) {
  return (
    <g key={k} transform={`translate(${p.x} ${p.y})`}>
      <rect x={-10} y={-2} width={20} height={4} rx={2} fill={PROP_DARK} />
      <rect x={-14} y={-6.5} width={6} height={13} rx={2} fill={METAL} />
      <rect x={8} y={-6.5} width={6} height={13} rx={2} fill={METAL} />
    </g>
  );
}

/** Vélo d'appartement : roues à rayons, cadre, pédalier qui tourne avec les jambes. */
function Bike({ c, layer }: { c: SceneCtx; layer: 'mid' | 'near' }) {
  const hip = c.ref.hip;
  const ph = ((c.ms % (c.demo.period ?? 1000)) + (c.demo.period ?? 1000)) % (c.demo.period ?? 1000) / (c.demo.period ?? 1000);
  const crank = add(hip, BIKE_GEO.crank);
  const pN = add(hip, pedal(ph)), pF = add(hip, pedal(ph, true));
  const pedalBar = (p: Pt, k: string, color: string) => <path key={k} d={`M${p.x - 6} ${p.y}h12`} stroke={color} strokeWidth={4} strokeLinecap="round" />;
  if (layer === 'near') {
    return (
      <g strokeLinecap="round">
        <path d={line(crank, pN)} stroke={METAL} strokeWidth={4} />
        {pedalBar(pN, 'pn', '#23264f')}
        <circle cx={crank.x} cy={crank.y} r={3} fill={PROP} />
      </g>
    );
  }
  const r = 28, rear = add(crank, { x: -56, y: -4 }), front = add(crank, { x: 64, y: -4 });
  const saddle = add(hip, { x: -2, y: 13 }), head = add(hip, { x: 60, y: -6 }), bar = add(hip, BIKE_GEO.bar);
  const spin = (ph * 360 * 2.4) % 360;
  const wheel = (o: Pt, k: string) => (
    <g key={k} transform={`translate(${o.x} ${o.y})`}>
      <circle r={r} stroke="#2b2e55" strokeWidth={4.5} fill="none" />
      <circle r={r - 4} stroke={PROP} strokeWidth={1} fill="none" />
      <g transform={`rotate(${spin})`} stroke={PROP_DARK} strokeWidth={1}>
        {[0, 30, 60, 90, 120, 150].map((a) => <path key={a} d={`M${-(r - 4) * Math.cos((a * Math.PI) / 180)} ${-(r - 4) * Math.sin((a * Math.PI) / 180)}L${(r - 4) * Math.cos((a * Math.PI) / 180)} ${(r - 4) * Math.sin((a * Math.PI) / 180)}`} />)}
      </g>
      <circle r={3} fill={METAL} />
    </g>
  );
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* manivelle et pédale du côté éloigné */}
      <path d={line(crank, pF)} stroke={PROP_DARK} strokeWidth={3.5} />
      {pedalBar(pF, 'pf', PROP_DARK)}
      {wheel(rear, 'r')}{wheel(front, 'f')}
      {/* chaîne */}
      <path d={`M${crank.x} ${crank.y - 9}L${rear.x} ${rear.y - 4}M${crank.x} ${crank.y + 9}L${rear.x} ${rear.y + 4}`} stroke={PROP_DARK} strokeWidth={1.4} strokeDasharray="2 2" strokeDashoffset={-ph * 40} />
      {/* cadre */}
      <path d={poly(rear, crank, saddle, rear)} stroke={SHOE} strokeWidth={4} />
      <path d={poly(saddle, head, crank)} stroke={SHOE} strokeWidth={4.5} />
      <path d={line(head, front)} stroke={METAL} strokeWidth={3.5} />
      {/* selle, potence, guidon */}
      <path d={`M${saddle.x - 13} ${saddle.y - 2}q12 -4 22 0`} stroke="#1d1f3f" strokeWidth={5} />
      <path d={poly(head, add(head, { x: 4, y: -10 }), bar)} stroke={METAL} strokeWidth={3.5} />
      <path d={line(bar, add(bar, { x: 4, y: 7 }))} stroke="#1d1f3f" strokeWidth={5} />
      {/* plateau */}
      <circle cx={crank.x} cy={crank.y} r={9} stroke={METAL} strokeWidth={2.5} strokeDasharray="3 2" transform={`rotate(${ph * 360} ${crank.x} ${crank.y})`} />
    </g>
  );
}

/** Accessoires, rangés par profondeur. */
function Props({ c, layer }: { c: SceneCtx; layer: Layer }) {
  const { id, demo, sk, ref, ms } = c;
  const has = (p: string) => demo.props?.includes(p as never);
  const out: ReactNode[] = [];
  if (layer === 'back') {
    if (has('track')) {
      const shift = (ms * (demo.groundSpeed ?? 0.15)) % 40;
      out.push(<g key="track" stroke={PROP_DARK} strokeWidth={2} strokeLinecap="round" opacity={0.55}>
        {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${-260 + i * 40 - shift} ${GROUND + 9}h16`} />)}
      </g>);
    }
    if (has('chair')) {
      const x = id === 'balance' ? ref.ankleN.x - 72 : ref.ankleN.x - 68;
      out.push(<g key="chair" stroke={PROP_DARK} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M${x + 4} ${GROUND - 38}V${GROUND}M${x + 40} ${GROUND - 38}V${GROUND}M${x + 30} ${GROUND - 38}V${GROUND - 2}`} strokeWidth={3.5} />
        <path d={`M${x - 1} ${GROUND - 40}h46`} strokeWidth={6} stroke="#a9acc4" />
        <path d={`M${x + 2} ${GROUND - 40}l-4 -52`} strokeWidth={4} />
        <path d={`M${x} ${GROUND - 80}l-1.5 -12`} strokeWidth={9} stroke="#a9acc4" />
      </g>);
    }
    if (has('wall')) {
      const x = ref.wristN.x + 6;
      out.push(<g key="wall"><rect x={x} y={ref.head.y - 80} width={40} height={GROUND - ref.head.y + 80} fill={PROP} />
        <rect x={x} y={GROUND - 8} width={40} height={8} fill="#b3b6cc" /></g>);
    }
    if (has('box')) {
      const [x, w, h] = id === 'step-up' ? [ref.ankleN.x - 22, 64, GROUND - ref.toeN.y - 2] : [ref.ankleN.x + 40, 62, 40];
      out.push(<g key="box"><rect x={x} y={GROUND - h} width={w} height={h} rx={3} fill={PROP} stroke={PROP_DARK} strokeWidth={1.5} />
        <path d={`M${x + 3} ${GROUND - h + 4}h${w - 6}`} stroke="#e1e2ec" strokeWidth={2} /></g>);
    }
    if (has('bench')) {
      const x0 = Math.min(ref.shoulder.x, ref.hip.x) - 16, x1 = Math.max(ref.shoulder.x, ref.hip.x) + 10, top = ref.hip.y + 11;
      out.push(<g key="bench">
        <rect x={x0} y={top} width={x1 - x0} height={8} rx={3} fill="#2b2e55" />
        <rect x={x0 + 10} y={top + 8} width={5} height={GROUND - top - 8} fill={PROP_DARK} />
        <rect x={x1 - 15} y={top + 8} width={5} height={GROUND - top - 8} fill={PROP_DARK} />
        <path d={`M${x0 + 4} ${GROUND}h${x1 - x0 - 8}`} stroke={PROP_DARK} strokeWidth={4} strokeLinecap="round" />
      </g>);
    }
    if (has('bar')) {
      const y = ref.wristN.y, x = ref.wristN.x;
      out.push(<g key="bar" stroke={PROP_DARK} strokeLinecap="round">
        <path d={`M${x - 64} ${y}V${GROUND}M${x + 64} ${y}V${GROUND}`} strokeWidth={5} />
        <path d={`M${x - 70} ${GROUND}h12M${x + 58} ${GROUND}h12`} strokeWidth={4} />
        <path d={`M${x - 64} ${y}H${x + 64}`} strokeWidth={4} stroke={METAL} />
      </g>);
    }
    if (has('water')) {
      const y = ref.hip.y - 5;
      out.push(<g key="water-bg"><rect x={-300} y={y} width={700} height={GROUND - y + 60} fill="#d6e8f6" />
        <path d={`M-300 ${GROUND + 20}H400`} stroke="#b4d0e8" strokeWidth={2} strokeDasharray="10 14" /></g>);
    }
  }
  if (layer === 'mid') {
    if (has('bike')) out.push(<Bike key="bike" c={c} layer="mid" />);
    if (has('dumbbells') && id !== 'goblet-squat') out.push(<Dumbbell key="df" p={sk.wristF} k="df" />);
    if (has('band')) {
      const ax = ref.wristN.x + 74, ay = ref.wristN.y;
      out.push(<g key="post"><path d={`M${ax + 4} ${ay - 80}V${GROUND}`} stroke={PROP_DARK} strokeWidth={6} strokeLinecap="round" />
        <circle cx={ax + 4} cy={ay} r={3.5} fill={METAL} /></g>);
    }
  }
  if (layer === 'near') {
    if (has('bike')) out.push(<Bike key="bike-n" c={c} layer="near" />);
  }
  if (layer === 'front') {
    if (has('dumbbells')) out.push(<Dumbbell key="dn" p={id === 'goblet-squat' ? along(sk.wristN, sk.shoulder, 0.15) : sk.wristN} k="dn" />);
    if (has('band')) {
      const ax = ref.wristN.x + 78, ay = ref.wristN.y;
      out.push(<path key="band" d={`M${ax} ${ay}Q${(ax + sk.wristN.x) / 2} ${ay + 6} ${sk.wristN.x} ${sk.wristN.y}`} stroke={SHOE} strokeWidth={3} fill="none" strokeLinecap="round" />);
    }
    if (has('barbell')) {
      const p = id === 'back-squat' ? along(sk.shoulder, sk.neck, -0.3) : sk.wristN;
      out.push(<g key="bb">
        <circle cx={p.x} cy={p.y} r={18} fill={METAL} />
        <circle cx={p.x} cy={p.y} r={12} fill="none" stroke="#565a80" strokeWidth={2} />
        <circle cx={p.x} cy={p.y} r={4} fill={PROP} />
      </g>);
    }
    if (has('ball')) {
      // le ballon quitte les mains au lancer, rebondit au sol et revient
      const hands = along(sk.wristN, sk.wristF, 0.5);
      const floor = { x: ref.ankleN.x + 42, y: GROUND - 11 };
      let b = { x: hands.x + 4, y: hands.y - 6 };
      if (c.frame === 2) b = along(b, floor, c.u ** 1.6);
      if (c.frame === 3) { b = along(floor, b, Math.min(1, c.u * 1.4)); b.y -= 30 * Math.sin(Math.PI * Math.min(1, c.u * 1.4)); }
      out.push(<g key="ball"><circle cx={b.x} cy={b.y} r={11} fill={SHOE} stroke="#7a1733" strokeWidth={1.5} />
        <path d={`M${b.x - 10} ${b.y}q10 -5 20 0`} stroke="#7a1733" strokeWidth={1.2} fill="none" /></g>);
    }
    if (has('water')) {
      // la surface passe devant le corps : ce qui est immergé paraît sous l'eau
      const y = ref.hip.y - 5, shift = (ms / 25) % 40;
      let d = `M-300 ${y}`;
      for (let x = -300; x < 400; x += 20) d += `q10 ${(x / 20) % 2 ? 3 : -3} 20 0`;
      out.push(<g key="water-fg">
        <rect x={-300} y={y} width={700} height={GROUND - y + 60} fill="#9cc4e6" opacity={0.42} />
        <path d={d} transform={`translate(${-shift} 0)`} stroke="#5f93c4" strokeWidth={2} fill="none" />
      </g>);
    }
  }
  return <>{out}</>;
}

/** Scène animée seule (aussi utilisée en vignette). */
export function CoachScene({ id, ms, label }: { id: string; ms: number; label: string }) {
  const demo = DEMOS[id];
  const ref = useMemo(() => place(startPose(demo), demo), [demo]);
  const box = useMemo(() => frameBox(demo, ref), [demo, ref]);
  const at = livePose(demo, ms);
  const sk = place(at.pose, demo, ref);
  const c: SceneCtx = { id, demo, sk, ref, ms, frame: at.frame, u: at.u };
  // mise à l'échelle pour que tout le mouvement tienne dans la scène
  const scale = Math.min(1.7, (W - 20) / (box.maxX - box.minX), (FLOOR - 12) / (GROUND - box.minY));
  const cx = (box.minX + box.maxX) / 2;
  const tx = W / 2 - cx * scale, ty = FLOOR - GROUND * scale;
  // l'ombre rétrécit quand le corps s'élève (sauts)
  const lift = Math.max(0, GROUND - Math.max(sk.ankleN.y, sk.ankleF.y, sk.toeN.y, sk.toeF.y));
  const shadowW = 34 * Math.max(0.5, 1 - lift / 90);
  return (
    <svg className="coach-scene" viewBox={`0 0 ${W} ${H}`} shapeRendering="geometricPrecision" role="img" aria-label={label}>
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR} className="coach-floor" />
      <path d={`M0 ${FLOOR}H${W}`} className="coach-floor-line" />
      <g transform={`translate(${tx} ${ty}) scale(${scale})`}>
        {!demo.props?.includes('water') && !demo.props?.includes('bike') && (
          <ellipse cx={(sk.hip.x + sk.ankleN.x) / 2} cy={GROUND + 2} rx={shadowW} ry={4} className="coach-shadow" />
        )}
        <Props c={c} layer="back" />
        <Figure sk={sk} upright={Math.abs(at.pose.r) < 30} slot={(l) => <Props c={c} layer={l} />} />
        <Props c={c} layer="front" />
      </g>
    </svg>
  );
}

const SPEEDS = [{ v: 0.6, label: 'Lent' }, { v: 1, label: 'Normal' }];

/** Fenêtre de démonstration : animation, consignes synchronisées, voix facultative. */
export function CoachDialog({ id, name, cue, prescription, onClose }: {
  id: string; name: string; cue: string; prescription: string; onClose: () => void;
}) {
  const demo = DEMOS[id];
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [ms, setMs] = useState(0);
  const [playing, setPlaying] = useState(!reduce);
  const [speed, setSpeed] = useState(1);
  const [voice, setVoice] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const total = cycleMs(demo);
  const step = stepAt(demo, poseAt(demo, ms).frame);
  const rep = Math.floor(ms / total) + 1;

  // boucle d'animation
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      setMs((m) => m + (now - last) * speed);
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  // voix : lit chaque nouvelle consigne
  useEffect(() => {
    if (!voice || typeof speechSynthesis === 'undefined') return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(demo.steps[step]);
      u.lang = 'fr-FR';
      u.rate = speed < 1 ? 0.9 : 1;
      speechSynthesis.speak(u);
    } catch { /* voix indisponible : on garde le texte */ }
  }, [voice, step, demo, speed]);

  useEffect(() => () => { try { speechSynthesis.cancel(); } catch { /* rien */ } }, []);

  // clavier, focus et défilement de la page
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  // aller au début d'une consigne
  const goTo = (target: number) => {
    const n = demo.steps.length;
    const want = demo.steps[((target % n) + n) % n];
    let t = 0, start = 0;
    for (const f of demo.frames) {
      if (f.say === want) { start = t; break; }
      t += f.ms;
    }
    setMs(Math.floor(ms / total) * total + start + 1);
  };

  return (
    <div className="coach-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="coach" role="dialog" aria-modal="true" aria-labelledby="coach-title">
        <div className="coach-head">
          <div>
            <h2 id="coach-title">{name}</h2>
            <p className="muted">{prescription}</p>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Fermer la démonstration">
            <Icon name="close" />
          </button>
        </div>

        <div className="coach-stage">
          <p className="coach-say" aria-live="polite">{demo.steps[step]}</p>
          <CoachScene id={id} ms={ms} label={`Démonstration animée : ${name}`} />
          <span className="coach-rep">Répétition {rep}</span>
        </div>

        <div className="coach-controls">
          <button type="button" className="icon-btn" onClick={() => goTo(step - 1)} aria-label="Consigne précédente"><Icon name="prev" /></button>
          <button type="button" className="btn coach-play" onClick={() => setPlaying(!playing)}>
            <Icon name={playing ? 'pause' : 'play'} size={18} />{playing ? 'Pause' : 'Lecture'}
          </button>
          <button type="button" className="icon-btn" onClick={() => goTo(step + 1)} aria-label="Consigne suivante"><Icon name="next" /></button>
          <div className="seg" role="group" aria-label="Vitesse">
            {SPEEDS.map((s) => (
              <button key={s.v} type="button" aria-pressed={speed === s.v} onClick={() => setSpeed(s.v)}>{s.label}</button>
            ))}
          </div>
          <button type="button" className="icon-btn" aria-pressed={voice} onClick={() => setVoice(!voice)}
            aria-label={voice ? 'Couper la voix' : 'Écouter les consignes'} title={voice ? 'Couper la voix' : 'Écouter les consignes'}>
            <Icon name={voice ? 'sound' : 'mute'} />
          </button>
        </div>

        <ol className="coach-steps">
          {demo.steps.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined}>
              <button type="button" onClick={() => goTo(i)}>{s}</button>
            </li>
          ))}
        </ol>
        <p className="coach-cue"><b>À retenir :</b> {cue}</p>
        <p className="note">Arrête en cas de douleur, de vertige ou d’essoufflement anormal.</p>
      </div>
    </div>
  );
}
