import { useState } from 'react';
import { ListTodo, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useApi, fmtDate, todayIso } from '../hooks';
import { Alert, Button, EmptyState, PageHeader, Spinner, cx } from '../ui';
import type { FollowUp } from '../../shared/types';

type F = FollowUp & { bedrijfsnaam: string };

export default function FollowUps() {
  const { data, loading, error, reload } = useApi<F[]>('/followups');
  const [show, setShow] = useState<'open' | 'afgerond' | 'alle'>('open');
  const today = todayIso();
  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const list = data!.filter((f) => show === 'alle' || (show === 'open' ? !f.done : f.done));
  const toggle = async (f: F) => { await api('/followups/' + f.id, { method: 'PATCH', body: { done: !f.done } }); void reload(true); };
  const move = async (f: F, d: string) => { await api('/followups/' + f.id, { method: 'PATCH', body: { dueDate: d } }); void reload(true); };
  const del = async (f: F) => { await api('/followups/' + f.id, { method: 'DELETE' }); void reload(true); };
  return (
    <>
      <PageHeader title="Vervolgacties" subtitle="Nieuwe vervolgacties plan je op de pagina van een lead."
        actions={<div role="group" aria-label="Filter" className="flex gap-1">{(['open', 'afgerond', 'alle'] as const).map((s) => <Button key={s} variant={show === s ? 'primary' : 'secondary'} aria-pressed={show === s} onClick={() => setShow(s)}>{s[0].toUpperCase() + s.slice(1)}</Button>)}</div>} />
      {!list.length ? <EmptyState icon={<ListTodo size={40} aria-hidden />} title={show === 'open' ? 'Geen open vervolgacties' : 'Niets gevonden'} /> : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {list.map((f) => {
            const late = !f.done && f.dueDate < today;
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <input type="checkbox" checked={f.done} onChange={() => toggle(f)} aria-label={`Afgerond: ${f.title}`} />
                <div className="min-w-0 flex-1">
                  <p className={cx(f.done && 'text-slate-500 line-through')}>{f.title}</p>
                  <a className="text-xs text-brand-700 hover:underline" href={`#/leads/${f.leadId}`}>{f.bedrijfsnaam}</a>
                </div>
                <span className={cx('text-xs', late ? 'font-semibold text-red-700' : f.dueDate === today ? 'font-semibold text-brand-800' : 'text-slate-600')}>{late ? 'Te laat · ' : f.dueDate === today ? 'Vandaag · ' : ''}{fmtDate(f.dueDate)}</span>
                {!f.done && <><label htmlFor={'d-' + f.id} className="sr-only">Nieuwe datum</label><input id={'d-' + f.id} type="date" className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" value={f.dueDate} onChange={(e) => e.target.value && move(f, e.target.value)} /></>}
                <Button variant="ghost" aria-label={`Verwijder ${f.title}`} icon={<Trash2 size={16} aria-hidden />} onClick={() => del(f)} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
