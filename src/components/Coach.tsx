import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEMOS, GROUND, L, cycleMs, fullPose, place, poseAt, stepAt, type Demo, type Pt, type Skeleton } from '../engine/moves';
import { Icon } from './ui';

// Couleurs du personnage
const SKIN = '#8a5a3b';
const SKIN_FAR = '#6b4329';
const TOP = '#1b1f4b';
const SHORTS = '#e9b44c';
const SHORTS_FAR = '#c9952f';
const SHOE = '#a51f45';
const HAIR = '#1d1414';
const PROP = '#c7c9da';
const PROP_DARK = '#8f92ad';

const W = 360, H = 230, FLOOR = 196;

const along = (a: Pt, b: Pt, u: number): Pt => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
const line = (a: Pt, b: Pt) => `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;

/** Cadre qui contient tout le mouvement, calculé une fois par démo. */
function frameBox(demo: Demo, ref: Skeleton) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity;
  const total = cycleMs(demo);
  for (let ms = 0; ms < total; ms += 60) {
    const sk = place(poseAt(demo, ms).pose, demo, ref);
    for (const p of Object.values(sk)) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y);
    }
  }
  minY = Math.min(minY - L.head - 4, ref.wristN.y - 12);
  return { minX: minX - 30, maxX: maxX + 30, minY: minY - 10 };
}

function Limb({ a, b, c, upper, lower, w }: { a: Pt; b: Pt; c: Pt; upper: string; lower: string; w: number }) {
  return (
    <>
      <path d={line(a, b)} stroke={upper} strokeWidth={w} strokeLinecap="round" />
      <path d={line(b, c)} stroke={lower} strokeWidth={w - 1.5} strokeLinecap="round" />
    </>
  );
}

function Leg({ hip, knee, ankle, toe, far }: { hip: Pt; knee: Pt; ankle: Pt; toe: Pt; far?: boolean }) {
  const shortsEnd = along(hip, knee, 0.55);
  return (
    <g>
      <path d={line(hip, knee)} stroke={far ? SKIN_FAR : SKIN} strokeWidth={14} strokeLinecap="round" />
      <path d={line(knee, ankle)} stroke={far ? SKIN_FAR : SKIN} strokeWidth={12} strokeLinecap="round" />
      <path d={line(hip, shortsEnd)} stroke={far ? SHORTS_FAR : SHORTS} strokeWidth={17} strokeLinecap="round" />
      <path d={line(ankle, toe)} stroke={SHOE} strokeWidth={9} strokeLinecap="round" opacity={far ? 0.8 : 1} />
    </g>
  );
}

function Figure({ sk }: { sk: Skeleton }) {
  const tilt = Math.atan2(sk.head.x - sk.neck.x, -(sk.head.y - sk.neck.y)) * (180 / Math.PI);
  return (
    <g strokeLinejoin="round" fill="none">
      {/* côté éloigné, derrière le corps */}
      <Limb a={sk.shoulder} b={sk.elbowF} c={sk.wristF} upper={TOP} lower={SKIN_FAR} w={11} />
      <Leg hip={sk.hip} knee={sk.kneeF} ankle={sk.ankleF} toe={sk.toeF} far />
      {/* buste, avec la courbure du dos */}
      <path d={`M${sk.hip.x} ${sk.hip.y}Q${sk.spineCtrl.x} ${sk.spineCtrl.y} ${sk.shoulder.x} ${sk.shoulder.y}`}
        stroke={TOP} strokeWidth={23} strokeLinecap="round" />
      <path d={line(sk.shoulder, sk.neck)} stroke={SKIN} strokeWidth={9} strokeLinecap="round" />
      <g transform={`translate(${sk.head.x} ${sk.head.y}) rotate(${tilt})`}>
        <circle r={L.head} fill={SKIN} />
        <path d="M-12 -2a12 12 0 0 1 21 -9a13 13 0 0 1 -3 4c-6 -3 -12 -1 -18 5z" fill={HAIR} />
        <path d="M-12.5 -4.5 11.5 -7" stroke={SHOE} strokeWidth={3.2} strokeLinecap="round" />
        <circle cx={6.5} cy={-0.5} r={1.5} fill={HAIR} />
        <path d="M5 5.2q2.6 1.4 5 -0.6" stroke={HAIR} strokeWidth={1.2} strokeLinecap="round" />
      </g>
      {/* côté proche, devant */}
      <Leg hip={sk.hip} knee={sk.kneeN} ankle={sk.ankleN} toe={sk.toeN} />
      <Limb a={sk.shoulder} b={sk.elbowN} c={sk.wristN} upper={TOP} lower={SKIN} w={12} />
      <circle cx={sk.wristN.x} cy={sk.wristN.y} r={4.6} fill={SKIN} />
    </g>
  );
}

/** Accessoires : derrière (mobilier) ou devant (ce que l'on tient). */
function Props({ id, demo, sk, ref, ms, front }: { id: string; demo: Demo; sk: Skeleton; ref: Skeleton; ms: number; front: boolean }) {
  const has = (p: string) => demo.props?.includes(p as never);
  const out: ReactNode[] = [];
  if (!front) {
    if (has('chair')) {
      const x = id === 'balance' ? ref.ankleN.x - 70 : ref.ankleN.x - 68;
      out.push(<g key="chair" stroke={PROP_DARK} strokeWidth={4} strokeLinecap="round">
        <path d={`M${x} ${GROUND - 40}h44M${x + 4} ${GROUND - 40}V${GROUND}M${x + 40} ${GROUND - 40}V${GROUND}M${x + 2} ${GROUND - 40}V${GROUND - 92}`} />
      </g>);
    }
    if (has('wall')) {
      const x = ref.wristN.x + 6;
      out.push(<rect key="wall" x={x} y={ref.head.y - 70} width={24} height={GROUND - ref.head.y + 70} fill={PROP} />);
    }
    if (has('box')) {
      const [x, w, h] = id === 'step-up' ? [ref.ankleN.x - 22, 64, GROUND - ref.toeN.y - 2] : [ref.ankleN.x + 40, 62, 40];
      out.push(<rect key="box" x={x} y={GROUND - h} width={w} height={h} rx={3} fill={PROP} stroke={PROP_DARK} strokeWidth={1.5} />);
    }
    if (has('bench')) {
      const x0 = Math.min(ref.shoulder.x, ref.hip.x) - 16, x1 = Math.max(ref.shoulder.x, ref.hip.x) + 10, top = ref.hip.y + 11;
      out.push(<g key="bench" fill={PROP_DARK}>
        <rect x={x0} y={top} width={x1 - x0} height={7} rx={3} />
        <rect x={x0 + 10} y={top + 7} width={5} height={GROUND - top - 7} />
        <rect x={x1 - 15} y={top + 7} width={5} height={GROUND - top - 7} />
      </g>);
    }
    if (has('bar')) {
      out.push(<g key="bar" stroke={PROP_DARK} strokeWidth={4} strokeLinecap="round">
        <path d={`M${ref.wristN.x - 60} ${ref.wristN.y}H${ref.wristN.x + 60}`} />
        <path d={`M${ref.wristN.x - 56} ${ref.wristN.y}V${ref.wristN.y - 40}M${ref.wristN.x + 56} ${ref.wristN.y}V${ref.wristN.y - 40}`} strokeWidth={3} />
      </g>);
    }
    if (has('band')) {
      const ax = ref.wristN.x + 70, ay = ref.wristN.y;
      out.push(<g key="band">
        <path d={`M${ax + 4} ${ay - 70}V${GROUND}`} stroke={PROP_DARK} strokeWidth={5} strokeLinecap="round" />
        <path d={line({ x: ax, y: ay }, sk.wristN)} stroke={SHOE} strokeWidth={2.5} strokeLinecap="round" />
      </g>);
    }
    if (has('bike')) {
      const h = ref.hip, r = 26, back = { x: h.x - 44, y: GROUND - r }, frontW = { x: h.x + 62, y: GROUND - r };
      const crank = { x: h.x + 14, y: GROUND - 32 };
      out.push(<g key="bike" fill="none" stroke={PROP_DARK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <circle cx={back.x} cy={back.y} r={r} /><circle cx={frontW.x} cy={frontW.y} r={r} />
        <path d={`M${back.x} ${back.y}L${crank.x} ${crank.y}L${h.x - 4} ${h.y + 8}L${back.x} ${back.y}M${crank.x} ${crank.y}L${h.x + 52} ${h.y - 18}L${frontW.x} ${frontW.y}M${h.x - 14} ${h.y + 8}h20M${h.x + 46} ${h.y - 22}h14`} />
      </g>);
    }
    if (has('water')) {
      const y = ref.hip.y - 4, shift = (ms / 30) % 40;
      let d = `M-200 ${y}`;
      for (let x = -200; x < 260; x += 20) d += `q10 ${(x / 20) % 2 ? 4 : -4} 20 0`;
      out.push(<g key="water">
        <rect x={-200} y={y} width={460} height={GROUND - y + 40} fill="#cfe3f3" opacity={0.75} />
        <path d={d} transform={`translate(${-shift} 0)`} stroke="#7fa9cf" strokeWidth={2} fill="none" />
      </g>);
    }
    if (has('track')) {
      const shift = (ms / 4) % 40;
      out.push(<g key="track" stroke={PROP_DARK} strokeWidth={2} strokeLinecap="round" opacity={0.6}>
        {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${-220 + i * 40 - shift} ${GROUND + 8}h16`} />)}
      </g>);
    }
  } else {
    const dumbbell = (p: Pt, k: string) => (
      <g key={k} transform={`translate(${p.x} ${p.y})`}>
        <rect x={-10} y={-2} width={20} height={4} rx={2} fill={PROP_DARK} />
        <rect x={-13} y={-6} width={6} height={12} rx={2} fill="#3f4262" />
        <rect x={7} y={-6} width={6} height={12} rx={2} fill="#3f4262" />
      </g>
    );
    if (has('dumbbells')) {
      if (id === 'goblet-squat') out.push(dumbbell(along(sk.wristN, sk.shoulder, 0.15), 'g'));
      else { out.push(dumbbell(sk.wristF, 'df')); out.push(dumbbell(sk.wristN, 'dn')); }
    }
    if (has('barbell')) {
      const p = id === 'back-squat' ? along(sk.shoulder, sk.neck, -0.3) : sk.wristN;
      out.push(<g key="bb"><circle cx={p.x} cy={p.y} r={17} fill="#3f4262" /><circle cx={p.x} cy={p.y} r={4} fill={PROP} /></g>);
    }
    if (has('ball')) {
      const p = along(sk.wristN, sk.wristF, 0.5);
      out.push(<circle key="ball" cx={p.x + 4} cy={p.y - 6} r={11} fill={SHOE} stroke="#7a1733" strokeWidth={1.5} />);
    }
  }
  return <>{out}</>;
}

/** Scène animée seule (aussi utilisée en vignette). */
export function CoachScene({ id, ms, label }: { id: string; ms: number; label: string }) {
  const demo = DEMOS[id];
  const ref = useMemo(() => place(fullPose(demo.frames[0].pose), demo), [demo]);
  const box = useMemo(() => frameBox(demo, ref), [demo, ref]);
  const sk = place(poseAt(demo, ms).pose, demo, ref);
  // mise à l'échelle pour que tout le mouvement tienne dans la scène
  const scale = Math.min(1.25, (W - 20) / (box.maxX - box.minX), (FLOOR - 12) / (GROUND - box.minY));
  const cx = (box.minX + box.maxX) / 2;
  const tx = W / 2 - cx * scale, ty = FLOOR - GROUND * scale;
  return (
    <svg className="coach-scene" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR} className="coach-floor" />
      <path d={`M0 ${FLOOR}H${W}`} className="coach-floor-line" />
      <g transform={`translate(${tx} ${ty}) scale(${scale})`}>
        <ellipse cx={sk.hip.x} cy={GROUND + 2} rx={34} ry={4} className="coach-shadow" />
        <Props id={id} demo={demo} sk={sk} ref={ref} ms={ms} front={false} />
        <Figure sk={sk} />
        <Props id={id} demo={demo} sk={sk} ref={ref} ms={ms} front />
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
