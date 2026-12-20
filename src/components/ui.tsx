import type { ReactNode } from 'react';
import type { TriageStatus } from '../engine/types';
import { STATUS_LABEL } from '../engine/triage';

export function Card({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {title && <h3 className="card-title">{title}</h3>}
      {children}
    </section>
  );
}

export function Stat({ value, label, hint }: { value: ReactNode; label: string; hint?: string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: TriageStatus }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  multi = false,
}: {
  options: { value: T; label: string }[];
  value: T | T[];
  onChange: (v: T | T[]) => void;
  multi?: boolean;
}) {
  const selected = Array.isArray(value) ? value : [value];
  return (
    <div className="chips">
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            type="button"
            key={o.value}
            className={`chip ${on ? 'chip-on' : ''}`}
            aria-pressed={on}
            onClick={() => {
              if (!multi) return onChange(o.value);
              onChange(on ? selected.filter((v) => v !== o.value) : [...selected, o.value]);
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, children, hint, group = false }: { label: string; children: ReactNode; hint?: string; group?: boolean }) {
  // Un groupe de boutons ne doit pas être enveloppé dans un <label> (le clic sur l'intitulé activerait le premier bouton)
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className="field" {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </Tag>
  );
}

export function Disclaimer() {
  return (
    <p className="disclaimer">
      Yaram accompagne le bien-être : l’application ne pose pas de diagnostic, ne traite aucune maladie et ne
      remplace pas un médecin. Valeurs indicatives (prototype).
    </p>
  );
}

const ICONS = {
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  bowl: 'M3.5 11h17a8.5 8.5 0 0 1-17 0ZM9 20h6M8.5 7.5c0-1.5 1.5-1.5 1.5-3M13.5 7.5c0-1.5 1.5-1.5 1.5-3',
  move: 'M13.5 5.5a1.75 1.75 0 1 0 0-.01M9 21l2.5-5.5L14 17v4M7 12.5l3-3.5 4 1.5 2.5 3M11.5 15.5 10 9',
  chart: 'M4 4v16h16M8 15l3.5-4 3 2.5L20 7',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10ZM8 12.5h2.5l1-2 1.5 4 1-2H16',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5v14M16 5v14',
  prev: 'M15 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  sound: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM16 9.5l5 5M21 9.5l-5 5',
  close: 'M6 6l12 12M18 6 6 18',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}
