import { useCallback, useMemo, useState } from 'react';
import { Search, Send, Trash2, Download, Plus, RotateCcw, MessagesSquare, ArrowUpDown, Users } from 'lucide-react';
import { api } from '../api';
import { useApi, usePolling, fmtDate } from '../hooks';
import { routeQuery, go } from '../router';
import { Alert, Button, CommercialBadge, EmptyState, Field, LabelBadge, Modal, ModeBadge, PageHeader, Spinner, StatusBadge, inputCls, useToast, cx } from '../ui';
import { AiSendDialog } from '../components/AiSendDialog';
import { exportLeadsXlsx } from '../exportLeads';
import type { LeadView } from '../types';
import { ASSESSMENT_STATUS_LABEL, COMMERCIAL_STATUS_LABEL, type AssessmentStatus, type CommercialStatus } from '../../shared/types';

type SortKey = 'naam' | 'score' | 'label' | 'status' | 'datum';
const LABEL_ORDER: Record<string, number> = { WARM: 0, TWIJFEL: 1, KOUD: 2 };

export default function Leads() {
  const toast = useToast();
  const q0 = routeQuery();
  const { data, loading, error, reload } = useApi<LeadView[]>('/leads');
  const [zoek, setZoek] = useState('');
  const [fLabel, setFLabel] = useState(q0.get('label') ?? '');
  const [fStatus, setFStatus] = useState(q0.get('status') ?? '');
  const [fCommercial, setFCommercial] = useState('');
  const [fLand, setFLand] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'label', dir: 1 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<null | { purpose: 'leadbeoordeling' | 'gespreksvoorbereiding'; leads: LeadView[] }>(null);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const pending = !!data?.some((l) => l.assessmentStatus === 'in_behandeling');
  usePolling(pending, useCallback(() => void reload(true), [reload]));

  const landen = useMemo(() => [...new Set((data ?? []).map((l) => l.company.land).filter(Boolean))].sort(), [data]);
  const rows = useMemo(() => {
    const z = zoek.trim().toLowerCase();
    const list = (data ?? []).filter((l) =>
      (!z || [l.company.bedrijfsnaam, l.company.branche, l.company.land, l.company.website].join(' ').toLowerCase().includes(z)) &&
      (!fLabel || (fLabel === 'geen' ? !l.finalLabel : l.finalLabel === fLabel)) &&
      (!fStatus || (fStatus === 'open' ? ['nog_niet_beoordeeld', 'klaar_voor_beoordeling', 'controle_nodig', 'verwerking_mislukt'].includes(l.assessmentStatus) : l.assessmentStatus === fStatus)) &&
      (!fCommercial || l.commercialStatus === fCommercial) &&
      (!fLand || l.company.land === fLand));
    const val = (l: LeadView): string | number => {
      switch (sort.key) {
        case 'naam': return l.company.bedrijfsnaam.toLowerCase();
        case 'score': return l.assessment?.result?.score ?? -1;
        case 'label': return (LABEL_ORDER[l.finalLabel ?? ''] ?? 9) * 1000 - (l.assessment?.result?.score ?? 0);
        case 'status': return ASSESSMENT_STATUS_LABEL[l.assessmentStatus];
        case 'datum': return l.createdAt;
      }
    };
    return [...list].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir);
  }, [data, zoek, fLabel, fStatus, fCommercial, fLand, sort]);

  const sel = rows.filter((r) => selected.has(r.id));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allSel = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const failed = (data ?? []).filter((l) => l.assessmentStatus === 'verwerking_mislukt').length;

  const sortBtn = (key: SortKey, label: string) => (
    <button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : 1 }))} className="inline-flex items-center gap-1 font-semibold" aria-label={`Sorteer op ${label}`}>
      {label}<ArrowUpDown size={12} aria-hidden className={sort.key === key ? 'text-brand-700' : 'text-slate-400'} />
    </button>
  );
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined);

  const del = async () => {
    await api('/leads/bulk-delete', { method: 'POST', body: { ids: sel.map((s) => s.id) } });
    toast(`${sel.length} lead(s) verwijderd.`); setSelected(new Set()); setConfirmDelete(false); void reload();
  };
  const retryFailed = async () => {
    try { const r = await api<{ queued: number }>('/assessments/retry-failed', { method: 'POST' }); toast(`${r.queued} mislukte lead(s) opnieuw verstuurd.`); void reload(); }
    catch (e: any) { toast(e.message, 'error'); }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;

  return (
    <>
      <PageHeader title="Leads" subtitle={`${data!.length} leads${pending ? ' · beoordeling loopt…' : ''}`}
        actions={<>
          {failed > 0 && <Button icon={<RotateCcw size={16} aria-hidden />} onClick={retryFailed}>Mislukte opnieuw ({failed})</Button>}
          <Button icon={<Plus size={16} aria-hidden />} onClick={() => setAdding(true)}>Lead toevoegen</Button>
        </>} />

      {data!.length === 0 ? (
        <EmptyState icon={<Users size={40} aria-hidden />} title="Nog geen leads" action={<Button variant="primary" onClick={() => go('import')}>Leads importeren</Button>}>Importeer leads of voeg er handmatig een toe.</EmptyState>
      ) : (
        <>
          <div className="mb-3 grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-1">
              <label htmlFor="zoek" className="sr-only">Zoeken</label>
              <Search size={16} className="absolute left-2.5 top-2.5 text-slate-400" aria-hidden />
              <input id="zoek" type="search" placeholder="Zoek bedrijf, branche, land…" value={zoek} onChange={(e) => setZoek(e.target.value)} className={cx(inputCls, 'pl-8')} />
            </div>
            <select aria-label="Filter op label" value={fLabel} onChange={(e) => setFLabel(e.target.value)} className={inputCls}>
              <option value="">Alle labels</option><option value="WARM">WARM (hoog)</option><option value="TWIJFEL">TWIJFEL (gemiddeld)</option><option value="KOUD">KOUD (laag)</option><option value="geen">Zonder label</option>
            </select>
            <select aria-label="Filter op beoordelingsstatus" value={fStatus} onChange={(e) => setFStatus(e.target.value)} className={inputCls}>
              <option value="">Alle beoordelingsstatussen</option><option value="open">Nog te beoordelen (alle)</option>
              {(Object.keys(ASSESSMENT_STATUS_LABEL) as AssessmentStatus[]).map((s) => <option key={s} value={s}>{ASSESSMENT_STATUS_LABEL[s]}</option>)}
            </select>
            <select aria-label="Filter op commerciële status" value={fCommercial} onChange={(e) => setFCommercial(e.target.value)} className={inputCls}>
              <option value="">Alle commerciële statussen</option>
              {(Object.keys(COMMERCIAL_STATUS_LABEL) as CommercialStatus[]).map((s) => <option key={s} value={s}>{COMMERCIAL_STATUS_LABEL[s]}</option>)}
            </select>
            <select aria-label="Filter op land" value={fLand} onChange={(e) => setFLand(e.target.value)} className={inputCls}>
              <option value="">Alle landen</option>{landen.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2" aria-live="polite">
            <span className="text-sm text-slate-700">{sel.length} geselecteerd</span>
            <Button variant="primary" icon={<Send size={16} aria-hidden />} disabled={!sel.length} onClick={() => setDialog({ purpose: 'leadbeoordeling', leads: sel })}>Laten beoordelen</Button>
            <Button icon={<Download size={16} aria-hidden />} disabled={!rows.length} onClick={() => setExportOpen(true)}>Exporteren{sel.length ? ` (${sel.length})` : ''}</Button>
            <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} disabled={!sel.length} onClick={() => setConfirmDelete(true)}>Verwijderen</Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Leads</caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-700">
                <tr>
                  <th className="w-10 px-3 py-2"><input type="checkbox" aria-label="Alles selecteren" checked={allSel} onChange={() => setSelected(allSel ? new Set() : new Set(rows.map((r) => r.id)))} /></th>
                  <th className="px-3 py-2" aria-sort={ariaSort('naam')}>{sortBtn('naam', 'Bedrijf')}</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('label')}>{sortBtn('label', 'Label')}</th>
                  <th className="px-3 py-2 text-right" aria-sort={ariaSort('score')}>{sortBtn('score', 'Score')}</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('status')}>{sortBtn('status', 'Beoordeling')}</th>
                  <th className="px-3 py-2">Commercieel</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('datum')}>{sortBtn('datum', 'Toegevoegd')}</th>
                  <th className="px-3 py-2"><span className="sr-only">Acties</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((l) => (
                  <tr key={l.id} className={cx('hover:bg-brand-50/50', selected.has(l.id) && 'bg-brand-50')}>
                    <td className="px-3 py-2"><input type="checkbox" aria-label={`Selecteer ${l.company.bedrijfsnaam}`} checked={selected.has(l.id)} onChange={() => toggle(l.id)} /></td>
                    <td className="px-3 py-2">
                      <a href={`#/leads/${l.id}`} className="font-medium text-brand-800 hover:underline">{l.company.bedrijfsnaam}</a>
                      <div className="text-xs text-slate-600">{[l.company.land, l.company.branche].filter(Boolean).join(' · ') || 'Onvoldoende informatie beschikbaar.'}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <LabelBadge label={l.finalLabel} small />
                        {l.assessment?.review && l.assessment.review.decision !== 'goedgekeurd' && <span className="text-xs text-slate-600" title="Aangepast door accountmanager">(AI: {l.assessment.result?.label})</span>}
                        {l.assessment && l.assessment.mode === 'simulatie' && <ModeBadge mode="simulatie" />}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.assessment?.result?.score ?? '–'}</td>
                    <td className="px-3 py-2"><StatusBadge status={l.assessmentStatus} />{l.assessmentStatusReason && <div className="max-w-56 truncate text-xs text-slate-500" title={l.assessmentStatusReason}>{l.assessmentStatusReason}</div>}</td>
                    <td className="px-3 py-2"><CommercialBadge status={l.commercialStatus} /></td>
                    <td className="px-3 py-2 text-slate-600">{fmtDate(l.createdAt)}</td>
                    <td className="px-3 py-2 text-right">
                      <Button variant="ghost" className="px-2 py-1" icon={<MessagesSquare size={16} aria-hidden />} onClick={() => setDialog({ purpose: 'gespreksvoorbereiding', leads: [l] })} aria-label={`Gesprek voorbereiden: ${l.company.bedrijfsnaam}`}>Voorbereiden</Button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-600">Geen leads met deze filters.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {dialog && <AiSendDialog purpose={dialog.purpose} leads={dialog.leads} onClose={() => setDialog(null)} onDone={(r) => {
        setDialog(null);
        if (dialog.purpose === 'gespreksvoorbereiding' && r?.id) go('voorbereiding/' + r.id);
        else { setSelected(new Set()); void reload(); }
      }} />}
      {adding && <AddLead onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); go('leads/' + id); }} />}
      {confirmDelete && (
        <Modal title="Leads verwijderen" onClose={() => setConfirmDelete(false)} footer={<><Button onClick={() => setConfirmDelete(false)}>Annuleren</Button><Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={del}>Definitief verwijderen</Button></>}>
          <p className="text-sm">Je verwijdert {sel.length} lead(s), inclusief beoordelingen, voorbereidingen, notities en vervolgacties. Dit kan niet ongedaan worden gemaakt.</p>
        </Modal>
      )}
      {exportOpen && <ExportDialog leads={sel.length ? sel : rows} onClose={() => setExportOpen(false)} />}
    </>
  );
}

function ExportDialog({ leads, onClose }: { leads: LeadView[]; onClose: () => void }) {
  const [crm, setCrm] = useState(false);
  return (
    <Modal title={`Exporteren (${leads.length} leads)`} onClose={onClose} footer={<><Button onClick={onClose}>Annuleren</Button><Button variant="primary" icon={<Download size={16} aria-hidden />} onClick={async () => { await exportLeadsXlsx(leads, crm); onClose(); }}>Excel downloaden</Button></>}>
      <p className="text-sm">De export bevat bedrijfsgegevens, beoordeling en statussen.</p>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={crm} onChange={(e) => setCrm(e.target.checked)} />
        <span>Ook CRM-gegevens meenemen (contactpersoon, e-mail, telefoon, interne notities). <span className="text-slate-600">Dit zijn mogelijk persoonsgegevens: bewaar het bestand veilig en deel het niet onnodig.</span></span></label>
    </Modal>
  );
}

export function AddLead({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const [f, setF] = useState({ bedrijfsnaam: '', branche: '', land: '', typeKlant: '', omvang: '', website: '', opmerking: '', bron: '' });
  const [error, setError] = useState('');
  const save = async () => {
    try { const l = await api<LeadView>('/leads', { method: 'POST', body: { company: f } }); onSaved(l.id); }
    catch (e: any) { setError(e.message); }
  };
  const fields: [keyof typeof f, string][] = [['bedrijfsnaam', 'Bedrijfsnaam *'], ['branche', 'Branche'], ['land', 'Land'], ['typeKlant', 'Type klant'], ['omvang', 'Omvang (aantal locaties of klanten)'], ['website', 'Website'], ['bron', 'Bron']];
  return (
    <Modal title="Lead toevoegen" onClose={onClose} footer={<><Button onClick={onClose}>Annuleren</Button><Button variant="primary" onClick={save} disabled={!f.bedrijfsnaam.trim()}>Opslaan</Button></>}>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([k, l]) => <Field key={k} id={'n-' + k} label={l}><input id={'n-' + k} className={inputCls} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
      </div>
      <Field id="n-opm" label="Opmerking" hint="Alleen bedrijfsinformatie. Geen namen of contactgegevens van personen: die horen in de CRM-velden op de leadpagina."><textarea id="n-opm" rows={3} className={inputCls} value={f.opmerking} onChange={(e) => setF({ ...f, opmerking: e.target.value })} /></Field>
    </Modal>
  );
}
