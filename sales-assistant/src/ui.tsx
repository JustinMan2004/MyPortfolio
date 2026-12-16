import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, CircleDashed, Clock, HelpCircle, Loader2, Snowflake, TrendingUp, X, XCircle, FlaskConical, ShieldAlert, Info } from 'lucide-react';
import type { AiLabel, AssessmentStatus, CommercialStatus } from '../shared/types';
import { ASSESSMENT_STATUS_LABEL, COMMERCIAL_STATUS_LABEL } from '../shared/types';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
export function Button({ variant = 'secondary', icon, children, className, busy, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; icon?: ReactNode; busy?: boolean }) {
  const v: Record<BtnVariant, string> = {
    primary: 'bg-brand-800 text-white hover:bg-brand-700 border-brand-800',
    accent: 'bg-accent-700 text-white hover:bg-accent-600 border-accent-700',
    secondary: 'bg-white text-brand-900 hover:bg-brand-50 border-slate-300',
    ghost: 'bg-transparent text-brand-800 hover:bg-brand-50 border-transparent',
    danger: 'bg-white text-red-700 hover:bg-red-50 border-red-300',
  };
  return (
    <button type="button" {...p} disabled={p.disabled || busy}
      className={cx('inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed', v[variant], className)}>
      {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function Card({ title, icon, actions, children, className, tone = 'default', id }: { title?: ReactNode; icon?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; tone?: 'default' | 'ai' | 'rules' | 'human' | 'crm' | 'source'; id?: string }) {
  const tones = {
    default: 'border-slate-200',
    source: 'border-slate-300 border-l-4 border-l-slate-500',
    ai: 'border-brand-100 border-l-4 border-l-brand-600 bg-brand-50/40',
    rules: 'border-slate-200 border-l-4 border-l-brand-900',
    human: 'border-accent-100 border-l-4 border-l-accent-700 bg-accent-50/40',
    crm: 'border-slate-200 border-l-4 border-l-amber-600',
  };
  return (
    <section id={id} className={cx('rounded-lg border bg-white p-4 shadow-sm', tones[tone], className)} aria-label={typeof title === 'string' ? title : undefined}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="flex items-center gap-2 text-base font-semibold text-brand-900">{icon}{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const LABEL_STYLE: Record<AiLabel, { cls: string; icon: ReactNode; prio: string }> = {
  WARM: { cls: 'bg-accent-100 text-accent-800 border-accent-600', icon: <TrendingUp size={14} aria-hidden />, prio: 'hoge prioriteit' },
  TWIJFEL: { cls: 'bg-amber-100 text-amber-900 border-amber-500', icon: <HelpCircle size={14} aria-hidden />, prio: 'gemiddelde prioriteit' },
  KOUD: { cls: 'bg-slate-100 text-slate-700 border-slate-400', icon: <Snowflake size={14} aria-hidden />, prio: 'lage prioriteit' },
};

export function LabelBadge({ label, small }: { label: AiLabel | null | undefined; small?: boolean }) {
  if (!label) return <span className="text-sm text-slate-500">–</span>;
  const s = LABEL_STYLE[label];
  return (
    <span className={cx('inline-flex items-center gap-1 rounded border font-semibold', small ? 'px-1.5 py-0 text-xs' : 'px-2 py-0.5 text-xs', s.cls)} title={`${label}: ${s.prio}`}>
      {s.icon}{label}<span className="sr-only"> ({s.prio})</span>
    </span>
  );
}

const STATUS_ICON: Record<AssessmentStatus, ReactNode> = {
  nog_niet_beoordeeld: <CircleDashed size={14} aria-hidden />,
  klaar_voor_beoordeling: <Clock size={14} aria-hidden />,
  in_behandeling: <Loader2 size={14} className="animate-spin" aria-hidden />,
  beoordeeld: <CheckCircle2 size={14} aria-hidden />,
  controle_nodig: <AlertTriangle size={14} aria-hidden />,
  verwerking_mislukt: <XCircle size={14} aria-hidden />,
};
const STATUS_CLS: Record<AssessmentStatus, string> = {
  nog_niet_beoordeeld: 'text-slate-600',
  klaar_voor_beoordeling: 'text-brand-700',
  in_behandeling: 'text-brand-700',
  beoordeeld: 'text-accent-700',
  controle_nodig: 'text-amber-800',
  verwerking_mislukt: 'text-red-700',
};
export function StatusBadge({ status }: { status: AssessmentStatus }) {
  return <span className={cx('inline-flex items-center gap-1 text-xs font-medium', STATUS_CLS[status])}>{STATUS_ICON[status]}{ASSESSMENT_STATUS_LABEL[status]}</span>;
}

export function CommercialBadge({ status }: { status: CommercialStatus }) {
  return <span className="inline-flex rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-700">{COMMERCIAL_STATUS_LABEL[status]}</span>;
}

export function ModeBadge({ mode }: { mode: string }) {
  if (mode === 'simulatie') return <span className="inline-flex items-center gap-1 rounded border border-violet-400 bg-violet-50 px-1.5 py-0.5 text-xs font-semibold text-violet-800" title="Gesimuleerd: geen echte AI of Make gebruikt"><FlaskConical size={12} aria-hidden />Simulatie</span>;
  return <span className="inline-flex items-center gap-1 rounded border border-brand-600 bg-brand-50 px-1.5 py-0.5 text-xs font-semibold text-brand-800">{mode === 'make' ? 'Make + Claude' : 'Claude'}</span>;
}

export function Alert({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'error' | 'success' | 'privacy'; title?: string; children?: ReactNode }) {
  const t = {
    info: ['border-brand-100 bg-brand-50 text-brand-900', <Info size={18} aria-hidden key="i" />],
    warn: ['border-amber-300 bg-amber-50 text-amber-900', <AlertTriangle size={18} aria-hidden key="w" />],
    error: ['border-red-300 bg-red-50 text-red-800', <XCircle size={18} aria-hidden key="e" />],
    success: ['border-accent-100 bg-accent-50 text-accent-800', <CheckCircle2 size={18} aria-hidden key="s" />],
    privacy: ['border-amber-400 bg-amber-50 text-amber-900', <ShieldAlert size={18} aria-hidden key="p" />],
  }[tone] as [string, ReactNode];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-md border p-3 text-sm', t[0])}>
      <div className="mt-0.5 shrink-0">{t[1]}</div>
      <div>{title && <p className="font-semibold">{title}</p>}{children}</div>
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-10" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cx('w-full rounded-lg bg-white shadow-xl outline-none', wide ? 'max-w-4xl' : 'max-w-xl')}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-lg font-semibold text-brand-900">{title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Sluiten"><X size={20} /></button>
        </div>
        <div className="space-y-4 px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, children, id }: { label: string; hint?: ReactNode; children: ReactNode; id: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-600">{hint}</p>}
    </div>
  );
}

export const inputCls = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-600';

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
      <div className="text-brand-700">{icon}</div>
      <h2 className="text-lg font-semibold text-brand-900">{title}</h2>
      {children && <div className="max-w-md text-sm text-slate-600">{children}</div>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-brand-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ label = 'Laden…' }: { label?: string }) {
  return <div className="flex items-center gap-2 p-6 text-sm text-slate-600" role="status"><Loader2 size={18} className="animate-spin" aria-hidden />{label}</div>;
}

// ---------- meldingen ----------
const ToastCtx = createContext<(msg: string, tone?: 'success' | 'error') => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; tone: 'success' | 'error' }[]>([]);
  const push = (msg: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print fixed bottom-4 right-4 z-[60] space-y-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('flex items-center gap-2 rounded-md px-4 py-3 text-sm text-white shadow-lg', t.tone === 'error' ? 'bg-red-700' : 'bg-brand-900')}>
            {t.tone === 'error' ? <XCircle size={16} aria-hidden /> : <CheckCircle2 size={16} aria-hidden />}{t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
