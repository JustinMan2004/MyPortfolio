import { useCallback, useMemo, useState } from 'react';
import { Search, Send, Trash2, Download, Plus, RotateCcw, MessagesSquare, ArrowUpDown, Users, Globe } from 'lucide-react';
import { api, ApiError } from '../api';
import { useSession } from '../context';
import { useApi, usePolling, fmtDate } from '../hooks';
import { routeQuery, go } from '../router';
import { Alert, Button, CommercialBadge, EmptyState, Field, LabelBadge, Modal, PageHeader, Spinner, StatusBadge, inputCls, useToast, cx } from '../ui';
import { AiSendDialog } from '../components/AiSendDialog';
import { exportLeadsXlsx } from '../exportLeads';
import type { LeadView } from '../types';
import { ASSESSMENT_STATUS_LABEL, COMMERCIAL_STATUS_LABEL, EMPTY_COMPANY, type AssessmentStatus, type CommercialStatus, type CompanyFields, type ResearchInfo } from '../../shared/types';

type SortKey = 'naam' | 'land' | 'branche' | 'score' | 'label' | 'commercieel' | 'actie';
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
  const [adding, setAdding] = useState(q0.get('nieuw') === '1');
  const [researching, setResearching] = useState(false);
  const { config } = useSession();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const pending = !!data?.some((l) => l.assessmentStatus === 'in_behandeling' || l.research?.status === 'bezig');
  usePolling(pending, useCallback(() => void reload(true), [reload]));

  const landen = useMemo(() => [...new Set((data ?? []).map((l) => l.company.land).filter(Boolean))].sort(), [data]);
  const rows = useMemo(() => {
    const z = zoek.trim().toLowerCase();
    const list = (data ?? []).filter((l) =>
      (!z || [l.company.bedrijfsnaam, l.company.branche, l.company.land, l.company.website, l.company.plaats, l.crm.contactpersoon].join(' ').toLowerCase().includes(z)) &&
      (!fLabel || (fLabel === 'geen' ? !l.finalLabel : l.finalLabel === fLabel)) &&
      (!fStatus || (fStatus === 'open' ? ['nog_niet_beoordeeld', 'klaar_voor_beoordeling', 'controle_nodig', 'verwerking_mislukt'].includes(l.assessmentStatus) : l.assessmentStatus === fStatus)) &&
      (!fCommercial || l.commercialStatus === fCommercial) &&
      (!fLand || l.company.land === fLand));
    const val = (l: LeadView): string | number => {
      switch (sort.key) {
        case 'naam': return l.company.bedrijfsnaam.toLowerCase();
        case 'score': return l.assessment?.result?.score ?? -1;
        case 'label': return (LABEL_ORDER[l.finalLabel ?? ''] ?? 9) * 1000 - (l.assessment?.result?.score ?? 0);
        case 'land': return l.company.land.toLowerCase();
        case 'branche': return l.company.branche.toLowerCase();
        case 'commercieel': return COMMERCIAL_STATUS_LABEL[l.commercialStatus];
        case 'actie': return l.volgendeActie?.dueDate ?? '9999';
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
  const researchSel = async () => {
    setResearching(true);
    try { const r = await api<{ queued: number }>('/research/bulk', { method: 'POST', body: { leadIds: sel.map((x) => x.id) } }); toast(`Opzoeken gestart voor ${r.queued} lead(s). De lijst ververst vanzelf.`); void reload(true); }
    catch (e: any) { toast(e.message, 'error'); } finally { setResearching(false); }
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
          <Button variant="primary" icon={<Plus size={16} aria-hidden />} onClick={() => setAdding(true)}>Bedrijf toevoegen</Button>
        </>} />

      {data!.length === 0 ? (
        <EmptyState icon={<Users size={40} aria-hidden />} title="Nog geen leads" action={<div className="flex flex-wrap justify-center gap-2"><Button variant="primary" icon={<Plus size={16} aria-hidden />} onClick={() => setAdding(true)}>Bedrijf toevoegen</Button><Button onClick={() => go('import')}>Excel/CSV importeren</Button></div>}>Voeg een bedrijf toe op naam of website, of importeer een lijst.</EmptyState>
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
            {config.claudeConfigured && <Button icon={<Globe size={16} aria-hidden />} busy={researching} disabled={!sel.length} onClick={researchSel}>Bedrijfsinformatie opzoeken</Button>}
            <Button icon={<Download size={16} aria-hidden />} disabled={!rows.length} onClick={() => setExportOpen(true)}>Exporteren{sel.length ? ` (${sel.length})` : ''}</Button>
            <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} disabled={!sel.length} onClick={() => setConfirmDelete(true)}>Verwijderen</Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Leads</caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-700">
                <tr>
                  <th className="w-10 px-3 py-2"><input type="checkbox" aria-label="Alles selecteren" checked={allSel} onChange={() => setSelected(allSel ? new Set() : new Set(rows.map((r) => r.id)))} /></th>
                  <th className="px-3 py-2" aria-sort={ariaSort('naam')}>{sortBtn('naam', 'Naam')}</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('land')}>{sortBtn('land', 'Land')}</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('branche')}>{sortBtn('branche', 'Branche')}</th>
                  <th className="px-3 py-2 text-right" aria-sort={ariaSort('score')}>{sortBtn('score', 'Score')}</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('label')}>{sortBtn('label', 'Classificatie')}</th>
                  <th className="px-3 py-2">Contact</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('commercieel')}>{sortBtn('commercieel', 'Commerciële status')}</th>
                  <th className="px-3 py-2" aria-sort={ariaSort('actie')}>{sortBtn('actie', 'Volgende actie')}</th>
                  <th className="px-3 py-2"><span className="sr-only">Acties</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((l) => (
                  <tr key={l.id} className={cx('hover:bg-brand-50/50', selected.has(l.id) && 'bg-brand-50')}>
                    <td className="px-3 py-2"><input type="checkbox" aria-label={`Selecteer ${l.company.bedrijfsnaam}`} checked={selected.has(l.id)} onChange={() => toggle(l.id)} /></td>
                    <td className="px-3 py-2">
                      <a href={`#/leads/${l.id}`} className="font-medium text-brand-800 hover:underline">{l.company.bedrijfsnaam}</a>
                      {l.research?.status === 'bezig' && <div className="text-xs text-brand-700">Informatie opzoeken…</div>}
                      {l.research?.status === 'meerdere' && <div className="text-xs text-amber-800">Meerdere bedrijven gevonden: kies het juiste</div>}
                      {l.research?.status === 'niet_gevonden' && <div className="text-xs text-amber-800">Onvoldoende informatie gevonden</div>}
                    </td>
                    <td className="px-3 py-2">{l.company.land || <span className="text-slate-400">–</span>}</td>
                    <td className="max-w-40 px-3 py-2"><span className="line-clamp-2">{l.company.branche || <span className="text-slate-400">–</span>}</span></td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.assessment?.result?.score ?? '–'}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {l.finalLabel ? <LabelBadge label={l.finalLabel} small /> : l.assessmentStatus === 'nog_niet_beoordeeld' || l.assessmentStatus === 'klaar_voor_beoordeling' ? <span className="text-xs text-slate-600">Nog niet beoordeeld</span> : <StatusBadge status={l.assessmentStatus} />}
                        {l.assessment?.review && l.assessment.review.decision !== 'goedgekeurd' && <span className="text-xs text-slate-600" title="Aangepast door accountmanager">(AI: {l.assessment.result?.label})</span>}
                        {l.assessment?.mode === 'simulatie' && <span className="text-xs text-violet-800">oude simulatie</span>}
                      </div>
                    </td>
                    <td className="max-w-44 px-3 py-2 text-xs">{l.crm.contactpersoon ? <>{l.crm.contactpersoon}{l.crm.functie && <span className="block text-slate-500">{l.crm.functie}</span>}</> : l.crm.algemeenTelefoon || l.crm.algemeenEmail ? <span className="text-slate-600">Algemeen: {l.crm.algemeenTelefoon || l.crm.algemeenEmail}</span> : <span className="text-slate-400">–</span>}{l.laatsteContact && <span className="block text-slate-500">Laatste contact {fmtDate(l.laatsteContact)}</span>}</td>
                    <td className="px-3 py-2"><CommercialBadge status={l.commercialStatus} /></td>
                    <td className="max-w-44 px-3 py-2 text-xs">{l.volgendeActie ? <><span className="line-clamp-2">{l.volgendeActie.title}</span><span className={l.volgendeActie.teLaat ? 'font-semibold text-red-700' : 'text-slate-500'}>{l.volgendeActie.teLaat ? 'Te laat: ' : ''}{fmtDate(l.volgendeActie.dueDate)}</span></> : <span className="text-slate-400">–</span>}</td>
                    <td className="px-3 py-2 text-right">
                      <Button variant="ghost" className="px-2 py-1" icon={<MessagesSquare size={16} aria-hidden />} onClick={() => setDialog({ purpose: 'gespreksvoorbereiding', leads: [l] })} aria-label={`Gesprek voorbereiden: ${l.company.bedrijfsnaam}`}>Voorbereiden</Button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={10} className="px-3 py-8 text-center text-slate-600">Geen leads met deze filters.</td></tr>}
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
      {adding && <AddLead claude={config.claudeConfigured} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); go('leads/' + id); }} />}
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

interface ResearchResponse {
  info: ResearchInfo;
  profile: { company: Partial<CompanyFields>; algemeenTelefoon: string; algemeenEmail: string } | null;
  token: string | null;
  duplicate: { id: string; bedrijfsnaam: string } | null;
}

const PROFILE_FIELDS: [keyof CompanyFields, string, boolean?][] = [
  ['bedrijfsnaam', 'Bedrijfsnaam *'], ['website', 'Website'], ['land', 'Land'], ['plaats', 'Plaats'], ['branche', 'Branche'], ['typeKlant', 'Type klant'],
  ['omvang', 'Omvang (aantal locaties of klanten)', true], ['omschrijving', 'Bedrijfsomschrijving', true], ['assortiment', 'Assortiment', true],
  ['verkoopkanalen', 'Verkoopkanalen', true], ['opmerking', 'Opmerking (inkoop/distributie)', true], ['bron', 'Bron', true],
];

/** Bedrijf toevoegen: op naam of website, optioneel met het opzoeken van openbare informatie (Claude met webzoekfunctie). */
export function AddLead({ claude, onClose, onSaved }: { claude: boolean; onClose: () => void; onSaved: (id: string) => void }) {
  const [step, setStep] = useState<'zoek' | 'profiel'>('zoek');
  const [q, setQ] = useState({ naam: '', website: '', land: '', plaats: '' });
  const [f, setF] = useState<CompanyFields>({ ...EMPTY_COMPANY });
  const [algemeen, setAlgemeen] = useState({ algemeenTelefoon: '', algemeenEmail: '' });
  const [res, setRes] = useState<ResearchResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dupId, setDupId] = useState<string | null>(null);

  const zoek = async (override?: { naam: string; website: string; land: string; plaats?: string }) => {
    setBusy(true); setError(''); setDupId(null);
    const body = override ?? q;
    try {
      const r = await api<ResearchResponse>('/research', { method: 'POST', body });
      setRes(r);
      const pc = r.profile?.company ?? {};
      setF({ ...EMPTY_COMPANY, bedrijfsnaam: body.naam, website: body.website, land: body.land, plaats: body.plaats ?? '', ...Object.fromEntries(Object.entries(pc).filter(([, v]) => v)) });
      setAlgemeen({ algemeenTelefoon: r.profile?.algemeenTelefoon ?? '', algemeenEmail: r.profile?.algemeenEmail ?? '' });
      if (r.duplicate) setDupId(r.duplicate.id);
      if (r.info.status !== 'meerdere') setStep('profiel');
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const handmatig = () => { setRes(null); setF({ ...EMPTY_COMPANY, bedrijfsnaam: q.naam, website: q.website, land: q.land, plaats: q.plaats }); setStep('profiel'); };
  const save = async () => {
    setError(''); setDupId(null);
    try {
      const l = await api<LeadView>('/leads', { method: 'POST', body: { company: f, crm: algemeen, researchToken: res?.token ?? undefined } });
      onSaved(l.id);
    } catch (e: any) {
      setError(e.message);
      if (e instanceof ApiError && e.status === 409 && e.data?.existingId) setDupId(e.data.existingId);
    }
  };
  const info = res?.info;
  const weinig = !f.branche && !f.typeKlant && !f.omvang && !f.omschrijving;

  return (
    <Modal title="Bedrijf toevoegen" onClose={onClose} footer={step === 'zoek'
      ? <><Button onClick={onClose}>Annuleren</Button><Button onClick={handmatig} disabled={!q.naam.trim()}>Zelf invullen</Button>{claude && <Button variant="primary" icon={<Search size={16} aria-hidden />} busy={busy} onClick={() => zoek()} disabled={!q.naam.trim() && !q.website.trim()}>Openbare informatie opzoeken</Button>}</>
      : <><Button onClick={() => setStep('zoek')}>Terug</Button><Button variant="primary" onClick={save} disabled={!f.bedrijfsnaam.trim()}>Klantprofiel opslaan</Button></>}>
      {error && <Alert tone="error">{error}{dupId && <> <a className="underline" href={`#/leads/${dupId}`} onClick={onClose}>Open het bestaande klantprofiel</a></>}</Alert>}
      {!error && dupId && <Alert tone="warn" title="Dit bedrijf staat mogelijk al in je leads">Er is maar één klantprofiel per bedrijf. <a className="underline" href={`#/leads/${dupId}`} onClick={onClose}>Open het bestaande klantprofiel</a></Alert>}
      {step === 'zoek' && (
        <>
          <p className="text-sm text-slate-700">Vul de naam of de website van het bedrijf in. {claude ? 'De app zoekt dan openbare bedrijfsinformatie op en laat je die eerst controleren.' : 'Automatisch opzoeken is pas mogelijk als de Claude-koppeling is ingesteld; je kunt het profiel wel zelf invullen.'}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="q-naam" label="Bedrijfsnaam"><input id="q-naam" className={inputCls} value={q.naam} onChange={(e) => setQ({ ...q, naam: e.target.value })} placeholder="bijv. Sligro" /></Field>
            <Field id="q-web" label="Website"><input id="q-web" className={inputCls} value={q.website} onChange={(e) => setQ({ ...q, website: e.target.value })} placeholder="bijv. sligro.nl" /></Field>
            <Field id="q-land" label="Land (helpt bij dezelfde naam in meerdere landen)"><input id="q-land" className={inputCls} value={q.land} onChange={(e) => setQ({ ...q, land: e.target.value })} /></Field>
            <Field id="q-plaats" label="Plaats (optioneel)"><input id="q-plaats" className={inputCls} value={q.plaats} onChange={(e) => setQ({ ...q, plaats: e.target.value })} /></Field>
          </div>
          {claude && <p className="text-xs text-slate-600">Verstuurd naar Claude (Anthropic) met webzoekfunctie: alleen deze bedrijfsnaam, website, land en plaats. Dit kost Claude-tokens en kan tot een minuut duren.</p>}
          {busy && <Spinner label="Openbare informatie opzoeken…" />}
          {info?.status === 'meerdere' && (
            <Alert tone="warn" title="Meerdere bedrijven gevonden: welk bedrijf bedoel je?">
              <ul className="mt-2 space-y-2">
                {info.kandidaten.map((k, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-white p-2 text-sm"><span><strong>{k.naam}</strong> {k.website && <span className="text-slate-600">({k.website})</span>} – {[k.plaats, k.land].filter(Boolean).join(', ')}<br /><span className="text-xs text-slate-600">{k.omschrijving}</span></span><Button onClick={() => { const n = { naam: k.naam, website: k.website, land: k.land, plaats: k.plaats }; setQ(n); void zoek(n); }}>Dit bedrijf</Button></li>)}
              </ul>
            </Alert>
          )}
        </>
      )}
      {step === 'profiel' && (
        <>
          {info?.status === 'gevonden' && <Alert tone="info" title="Opgezochte openbare informatie: controleer dit eerst">{info.toelichting} {info.zekerheid && `(zekerheid identiteit: ${info.zekerheid})`}</Alert>}
          {info?.status === 'niet_gevonden' && <Alert tone="warn" title="Onvoldoende informatie voor een betrouwbare beoordeling">{info.toelichting || 'Er is geen betrouwbare openbare informatie gevonden.'} Vul aan wat je zeker weet, of voeg de website toe en zoek opnieuw.</Alert>}
          {!info && weinig && <Alert tone="info">Hoe meer feitelijke bedrijfsinformatie (branche, type klant, omvang, assortiment), hoe betrouwbaarder de latere beoordeling. Ontbreekt die, dan meldt de beoordeling dat.</Alert>}
          {info && info.ontbrekend.length > 0 && <p className="text-sm"><span className="text-slate-600">Niet gevonden:</span> {info.ontbrekend.join(', ')}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {PROFILE_FIELDS.map(([k, l, long]) => <Field key={k} id={'n-' + k} label={l}>{long ? <textarea id={'n-' + k} rows={2} className={inputCls} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /> : <input id={'n-' + k} className={inputCls} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>)}
            <Field id="n-atel" label="Algemeen telefoonnummer (bedrijf)"><input id="n-atel" className={inputCls} value={algemeen.algemeenTelefoon} onChange={(e) => setAlgemeen({ ...algemeen, algemeenTelefoon: e.target.value })} /></Field>
            <Field id="n-amail" label="Algemeen e-mailadres (bedrijf)"><input id="n-amail" className={inputCls} value={algemeen.algemeenEmail} onChange={(e) => setAlgemeen({ ...algemeen, algemeenEmail: e.target.value })} /></Field>
          </div>
          {info && info.bronnen.length > 0 && <details className="text-sm"><summary className="cursor-pointer text-brand-700">Bronnen ({info.bronnen.length})</summary><ul className="mt-1 list-disc pl-5 text-xs">{info.bronnen.map((b, i) => <li key={i} className="break-all">{b}</li>)}</ul></details>}
          <p className="text-xs text-slate-600">Alleen bedrijfsinformatie. Namen en persoonlijke contactgegevens horen bij Contactgegevens op het klantprofiel; die gaan nooit naar AI.</p>
        </>
      )}
    </Modal>
  );
}
