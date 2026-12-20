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
      Yaram accompagne le bien-être : l’application ne pose pas de diagnostic, ne traite aucune maladie et ne
      remplace pas un médecin. Valeurs indicatives (prototype).
    </p>
  );
}
