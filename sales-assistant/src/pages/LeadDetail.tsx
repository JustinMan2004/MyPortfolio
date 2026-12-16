import { useCallback, useState } from 'react';
import { ArrowLeft, Bot, Calculator, CheckCircle2, ClipboardList, FileText, Lock, MessagesSquare, Pencil, Send, ShieldCheck, Trash2, UserCheck, XCircle, History, Plus, Phone, StickyNote, ListTodo, Database, Search, Globe, LayoutGrid } from 'lucide-react';
import { api } from '../api';
import { useApi, usePolling, fmtDate, fmtDateTime, todayIso } from '../hooks';
import { go, routeQuery } from '../router';
import { useSession } from '../context';
import { Alert, Button, Card, Field, LabelBadge, Modal, Spinner, StatusBadge, inputCls, useToast, cx } from '../ui';
import { AiSendDialog } from '../components/AiSendDialog';
import type { LeadView } from '../types';
import type { Activity, Assessment, AiLabel, CommercialStatus, FollowUp, Preparation, CompanyFields, CrmFields } from '../../shared/types';
import { COMMERCIAL_STATUS_LABEL } from '../../shared/types';
import { scoreBreakdown, MAX_SCORE, LABELREGELS } from '../../shared/scoring';

interface Detail { lead: LeadView; assessments: Assessment[]; preparations: Preparation[]; activities: Activity[]; followUps: FollowUp[] }

const COMPANY_LABELS: [keyof CompanyFields, string][] = [
  ['website', 'Website'], ['land', 'Land'], ['plaats', 'Plaats'], ['adres', 'Adres (bedrijf)'], ['branche', 'Branche'], ['typeKlant', 'Type klant'], ['omvang', 'Omvang'],
  ['omschrijving', 'Bedrijfsomschrijving'], ['assortiment', 'Assortiment'], ['verkoopkanalen', 'Verkoopkanalen'], ['opmerking', 'Opmerking'], ['bron', 'Bron'],
];
const LONG_FIELDS = ['omschrijving', 'assortiment', 'verkoopkanalen', 'opmerking', 'interneNotities', 'adres'];
const CONTACT_LABELS: [keyof CrmFields, string][] = [['contactpersoon', 'Contactpersoon'], ['functie', 'Functie'], ['email', 'Zakelijk e-mailadres'], ['telefoon', 'Zakelijk telefoonnummer'], ['algemeenTelefoon', 'Algemeen telefoonnummer'], ['algemeenEmail', 'Algemeen e-mailadres'], ['interneNotities', 'Interne notities']];
const ACT_ICON: Record<string, React.ReactNode> = { notitie: <StickyNote size={14} aria-hidden />, contactmoment: <Phone size={14} aria-hidden />, vervolgactie: <ListTodo size={14} aria-hidden />, beoordeling: <Bot size={14} aria-hidden />, controle: <UserCheck size={14} aria-hidden />, voorbereiding: <MessagesSquare size={14} aria-hidden />, privacy: <ShieldCheck size={14} aria-hidden />, status: <History size={14} aria-hidden />, import: <Database size={14} aria-hidden />, onderzoek: <Search size={14} aria-hidden /> };

const TABS = [
  ['overzicht', 'Overzicht'], ['beoordeling', 'Leadbeoordeling'], ['voorbereiding', 'Gespreksvoorbereiding'],
  ['contact', 'Contactgegevens'], ['notities', 'Notities en geschiedenis'], ['acties', 'Vervolgacties'],
] as const;
type Tab = (typeof TABS)[number][0];

const leeg = (v?: string | number | null) => v === undefined || v === null || String(v).trim() === '' || /^onbekend\.?$/i.test(String(v).trim());
const Val = ({ v }: { v?: string | number | null }) => (leeg(v) ? <span className="italic text-slate-500">Onbekend</span> : <span className="whitespace-pre-wrap break-words">{String(v)}</span>);
const safeUrl = (u: string) => { try { const x = new URL(/^https?:\/\//i.test(u) ? u : 'https://' + u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } };

export default function LeadDetail({ id }: { id: string }) {
  const toast = useToast();
  const { config } = useSession();
  const { data, loading, error, reload } = useApi<Detail>('/leads/' + id);
  const [tab, setTab] = useState<Tab>(() => (TABS.some(([k]) => k === routeQuery().get('tab')) ? routeQuery().get('tab') as Tab : 'overzicht'));
  const [dialog, setDialog] = useState<null | 'leadbeoordeling' | 'gespreksvoorbereiding'>(null);
  const [editCompany, setEditCompany] = useState(false);
  const [editCrm, setEditCrm] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [researching, setResearching] = useState(false);
  const busy = data?.lead.assessmentStatus === 'in_behandeling' || data?.lead.research?.status === 'bezig';
  usePolling(!!busy, useCallback(() => void reload(true), [reload]));

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const { lead, assessments, preparations, activities, followUps } = data!;
  const a = lead.assessment;
  const r = a?.result;

  const setCommercial = async (s: CommercialStatus) => { await api('/leads/' + id, { method: 'PATCH', body: { commercialStatus: s } }); toast('Status opgeslagen.'); void reload(true); };
  const del = async () => { await api('/leads/' + id, { method: 'DELETE' }); toast('Lead verwijderd.'); go('leads'); };
  const research = async (kandidaat?: { naam: string; website: string; land: string }) => {
    setResearching(true);
    try { await api(`/leads/${id}/research`, { method: 'POST', body: kandidaat ? { kandidaat } : {} }); toast('Bedrijfsinformatie opgezocht.'); }
    catch (e: any) { toast(e.message, 'error'); }
    finally { setResearching(false); void reload(true); }
  };
  const openTab = (t: Tab) => { setTab(t); history.replaceState(null, '', `#/leads/${id}?tab=${t}`); };
  const openFollow = followUps.filter((f) => !f.done).length;

  return (
    <div className="space-y-5">
      <a href="#/leads" className="no-print inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft size={16} aria-hidden />Terug naar leads</a>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-brand-900">{lead.company.bedrijfsnaam}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            {r ? <><LabelBadge label={lead.finalLabel} /><span className="tabular-nums">Score {r.score}/{MAX_SCORE}</span></> : <span className="rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-700">Beoordeling nog niet uitgevoerd</span>}
            <StatusBadge status={lead.assessmentStatus} />
            {lead.company.land && <span className="text-slate-600">{lead.company.land}{lead.company.branche ? ' · ' + lead.company.branche : ''}</span>}
            {lead.isDemo && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-800">Oude fictieve demolead</span>}
          </div>
          {lead.assessmentStatusReason && <p className="mt-1 text-sm text-slate-600">{lead.assessmentStatusReason}</p>}
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <label htmlFor="cstatus" className="sr-only">Commerciële status</label>
          <select id="cstatus" value={lead.commercialStatus} onChange={(e) => setCommercial(e.target.value as CommercialStatus)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
            {(Object.keys(COMMERCIAL_STATUS_LABEL) as CommercialStatus[]).map((s) => <option key={s} value={s}>{COMMERCIAL_STATUS_LABEL[s]}</option>)}
          </select>
          <Button variant="primary" icon={<Send size={16} aria-hidden />} disabled={lead.assessmentStatus === 'in_behandeling'} onClick={() => setDialog('leadbeoordeling')}>{a ? 'Opnieuw beoordelen' : 'Laten beoordelen'}</Button>
          <Button variant="accent" icon={<MessagesSquare size={16} aria-hidden />} onClick={() => setDialog('gespreksvoorbereiding')}>Gesprek voorbereiden</Button>
          <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={() => setConfirmDel(true)} aria-label="Lead verwijderen" />
        </div>
      </div>

      {lead.privacyFindings.length > 0 && !lead.privacyConfirmedAt && (
        <Alert tone="privacy" title="Mogelijke persoonsgegevens in de bedrijfsgegevens">
          <p>Gevonden: {lead.privacyFindings.map((f) => `${f.type} in "${f.field}" (${f.preview})`).join('; ')}.</p>
          <p className="mt-1">Deze lead wordt niet naar AI gestuurd tot je dit controleert. Haal de gegevens weg (bewerk de bedrijfsgegevens; zet contactgegevens bij Contactgegevens) of bevestig via "Laten beoordelen" dat de versie met verwijderde gegevens gebruikt mag worden.</p>
        </Alert>
      )}

      <div role="tablist" aria-label="Klantprofiel" className="no-print flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" id={'tab-' + k} aria-selected={tab === k} aria-controls={'panel-' + k} onClick={() => openTab(k)}
            className={cx('-mb-px rounded-t-md border px-3 py-2 text-sm', tab === k ? 'border-slate-200 border-b-white bg-white font-semibold text-brand-900' : 'border-transparent text-slate-600 hover:text-brand-800')}>
            {l}{k === 'acties' && openFollow > 0 ? ` (${openFollow})` : ''}{k === 'voorbereiding' && preparations.length > 0 ? ` (${preparations.length})` : ''}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={'panel-' + tab} aria-labelledby={'tab-' + tab} className="space-y-5">
        {tab === 'overzicht' && (
          <>
            <ResearchBox lead={lead} configured={config.claudeConfigured} busy={researching} onResearch={research} />
            <Card tone="source" title="Bedrijfsprofiel (feiten)" icon={<FileText size={18} aria-hidden />} actions={<Button variant="ghost" icon={<Pencil size={14} aria-hidden />} onClick={() => setEditCompany(true)}>Bewerken</Button>}>
              <p className="mb-2 text-xs text-slate-600">Openbare of zelf ingevoerde bedrijfsgegevens. Opgezochte gegevens komen uit de bronnen hieronder en zijn niet door Jan Zandbergen gecontroleerd.</p>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {COMPANY_LABELS.map(([k, l]) => (
                  <div key={k} className={LONG_FIELDS.includes(k) ? 'sm:col-span-2' : ''}>
                    <dt className="text-xs font-medium text-slate-500">{l}</dt>
                    <dd>{k === 'website' && safeUrl(lead.company.website) ? <a className="text-brand-700 underline" href={safeUrl(lead.company.website)!} target="_blank" rel="noopener noreferrer">{lead.company.website}</a> : <Val v={lead.company[k]} />}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card title="Commercieel" icon={<LayoutGrid size={18} aria-hidden />}>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                <div><dt className="text-xs font-medium text-slate-500">Score</dt><dd>{r ? `${r.score}/${MAX_SCORE}` : 'Beoordeling nog niet uitgevoerd'}</dd></div>
                <div><dt className="text-xs font-medium text-slate-500">Classificatie</dt><dd>{lead.finalLabel ? <LabelBadge label={lead.finalLabel} small /> : '–'}{a?.review?.decision === 'aangepast' && <span className="ml-1 text-xs text-slate-600">(handmatig aangepast)</span>}</dd></div>
                <div><dt className="text-xs font-medium text-slate-500">Beoordeeld op</dt><dd>{a?.completedAt ? fmtDateTime(a.completedAt) : '–'}</dd></div>
                <div><dt className="text-xs font-medium text-slate-500">Commerciële status</dt><dd>{COMMERCIAL_STATUS_LABEL[lead.commercialStatus]}</dd></div>
                <div><dt className="text-xs font-medium text-slate-500">Laatste contact</dt><dd>{(() => { const c = activities.find((x) => x.type === 'contactmoment'); return c ? fmtDate(c.at) : '–'; })()}</dd></div>
                <div><dt className="text-xs font-medium text-slate-500">Volgende actie</dt><dd>{(() => { const f = followUps.filter((x) => !x.done).sort((x, y) => x.dueDate.localeCompare(y.dueDate))[0]; return f ? `${f.title} (${fmtDate(f.dueDate)})` : '–'; })()}</dd></div>
                <div className="sm:col-span-3"><dt className="text-xs font-medium text-slate-500">Onderbouwing</dt><dd><Val v={a?.classification?.onderbouwing} /></dd></div>
                <div><dt className="text-xs font-medium text-slate-500">Verantwoordelijk accountmanager</dt><dd>Jij (eigenaar van dit profiel)</dd></div>
              </dl>
              <div className="no-print mt-3 flex flex-wrap gap-2 text-sm">
                <Button variant="ghost" onClick={() => openTab('beoordeling')}>Opbouw van de leadscore bekijken</Button>
                <Button variant="ghost" onClick={() => openTab('voorbereiding')}>Gespreksvoorbereiding</Button>
              </div>
            </Card>
          </>
        )}

        {tab === 'beoordeling' && (
          <>
            {lead.assessmentStatus === 'in_behandeling' && <Spinner label="Beoordeling loopt in Make… dit scherm ververst vanzelf." />}
            {!a && lead.assessmentStatus !== 'in_behandeling' && (
              <Alert tone="info" title="Beoordeling nog niet uitgevoerd.">
                {config.makeConfigured ? 'Klik op "Laten beoordelen" om deze lead via de leadbeoordelaar in Make.com te laten beoordelen.' : 'De koppeling met de leadbeoordelaar in Make.com is nog niet ingesteld (zie Instellingen → Koppelingen). Er wordt geen vervangende score getoond.'}
              </Alert>
            )}
            {a?.status === 'mislukt' && <Alert tone="error" title="Verwerking mislukt">{a.error} Er is geen score toegekend. Je kunt de lead opnieuw laten beoordelen.</Alert>}
            {a && r && <ScoreOpbouw lead={lead} a={a} />}
            {a && r && <Review assessment={a} onSaved={() => reload(true)} />}
            {a?.classification && <ClassificationCard a={a} />}
            {assessments.length > 1 && (
              <Card title="Eerdere beoordelingen" icon={<History size={18} aria-hidden />}>
                <ul className="divide-y divide-slate-100 text-sm">
                  {assessments.slice(1).map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{fmtDateTime(x.createdAt)}</span><span className="flex items-center gap-2">{x.result ? <><LabelBadge label={x.result.label} small /><span className="tabular-nums">{x.result.score}</span></> : <span className="text-red-700">{x.status === 'mislukt' ? 'Mislukt' : 'In behandeling'}</span>}{x.review && <span className="text-xs text-slate-600">gecontroleerd: {x.review.decision}</span>}{x.mode === 'simulatie' && <span className="text-xs text-violet-800">oude simulatie</span>}</span></li>)}
                </ul>
              </Card>
            )}
          </>
        )}

        {tab === 'voorbereiding' && (
          <Card title="Gespreksvoorbereidingen" icon={<MessagesSquare size={18} aria-hidden />} actions={<Button variant="accent" icon={<Plus size={14} aria-hidden />} onClick={() => setDialog('gespreksvoorbereiding')}>Nieuwe voorbereiding</Button>}>
            {!config.claudeConfigured && <div className="mb-3"><Alert tone="warn">De Claude-koppeling is nog niet ingesteld; er kan nog geen voorbereiding worden gemaakt.</Alert></div>}
            {!a && <p className="mb-2 text-sm text-slate-600">Tip: laat de lead eerst beoordelen. De voorbereiding gebruikt dan automatisch de score, classificatie en onderbouwing.</p>}
            {preparations.length === 0 ? <p className="text-sm text-slate-600">Nog geen gesprek voorbereid.</p> : (
              <ul className="divide-y divide-slate-100 text-sm">
                {preparations.map((p) => <li key={p.id} className="flex items-center justify-between py-2"><a className="text-brand-800 hover:underline" href={`#/voorbereiding/${p.id}`}>Voorbereiding van {fmtDateTime(p.createdAt)}</a><span className="flex items-center gap-2">{p.editedContent && <span className="text-xs text-slate-500">bewerkt</span>}{p.mode === 'simulatie' ? <span className="text-xs text-violet-800">oude simulatie</span> : <span className="text-xs text-slate-500">Claude</span>}</span></li>)}
              </ul>
            )}
          </Card>
        )}

        {tab === 'contact' && (
          <Card tone="crm" title="Contactgegevens (CRM)" icon={<Lock size={18} aria-hidden />} actions={<Button variant="ghost" icon={<Pencil size={14} aria-hidden />} onClick={() => setEditCrm(true)}>Bewerken</Button>}>
            <p className="mb-2 flex items-center gap-1 text-xs text-amber-800"><Lock size={12} aria-hidden />Gaat nooit naar AI, Make of Claude. Gebruik bij voorkeur algemene bedrijfscontactgegevens.</p>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {CONTACT_LABELS.map(([k, l]) => {
                const v = lead.crm[k];
                const voorbeeld = lead.herkomst['crm.' + k] === 'voorbeeld';
                const link = !voorbeeld && v && (k === 'email' || k === 'algemeenEmail') ? 'mailto:' + v : !voorbeeld && v && (k === 'telefoon' || k === 'algemeenTelefoon') ? 'tel:' + v.replace(/[^\d+]/g, '') : null;
                return <div key={k} className={k === 'interneNotities' ? 'sm:col-span-2' : ''}><dt className="text-xs font-medium text-slate-500">{l}</dt><dd className="whitespace-pre-wrap break-words">{!v ? <span className="text-slate-400">–</span> : link ? <a className="text-brand-700 underline" href={link}>{v}</a> : v}</dd></div>;
              })}
            </dl>
          </Card>
        )}

        {tab === 'notities' && <Timeline leadId={id} items={activities} onChange={() => reload(true)} />}
        {tab === 'acties' && <FollowUpBox leadId={id} items={followUps} onChange={() => reload(true)} />}
      </div>

      {dialog && <AiSendDialog purpose={dialog} leads={[lead]} onClose={() => setDialog(null)} onDone={(res) => { setDialog(null); if (dialog === 'gespreksvoorbereiding' && res?.id) go('voorbereiding/' + res.id); else { openTab('beoordeling'); void reload(); } }} />}
      {editCompany && <EditFields title="Bedrijfsgegevens bewerken" fields={[['bedrijfsnaam', 'Bedrijfsnaam'], ...COMPANY_LABELS]} values={lead.company} note="Na wijzigen kun je de lead opnieuw laten beoordelen. Zet geen namen of contactgegevens van personen in deze velden." onClose={() => setEditCompany(false)} onSave={async (v) => { await api('/leads/' + id, { method: 'PATCH', body: { company: v } }); setEditCompany(false); toast('Opgeslagen.'); void reload(true); }} />}
      {editCrm && <EditFields title="Contactgegevens bewerken" fields={CONTACT_LABELS} values={lead.crm} note="Deze gegevens blijven in de app en gaan nooit naar AI. Gebruik geen gegevens van echte personen zonder grondslag." onClose={() => setEditCrm(false)} onSave={async (v) => { await api('/leads/' + id, { method: 'PATCH', body: { crm: v } }); setEditCrm(false); toast('Opgeslagen.'); void reload(true); }} />}
      {confirmDel && <Modal title="Lead verwijderen" onClose={() => setConfirmDel(false)} footer={<><Button onClick={() => setConfirmDel(false)}>Annuleren</Button><Button variant="danger" onClick={del}>Definitief verwijderen</Button></>}><p className="text-sm">Alle gegevens van deze lead worden verwijderd, inclusief beoordelingen, voorbereidingen, notities en vervolgacties.</p></Modal>}
    </div>
  );
}

function ResearchBox({ lead, configured, busy, onResearch }: { lead: LeadView; configured: boolean; busy: boolean; onResearch: (k?: { naam: string; website: string; land: string }) => void }) {
  const rs = lead.research;
  const running = busy || rs?.status === 'bezig';
  return (
    <Card tone="source" title="Openbare bedrijfsinformatie" icon={<Globe size={18} aria-hidden />}
      actions={configured && <Button variant="ghost" icon={<Search size={14} aria-hidden />} disabled={running} onClick={() => onResearch()}>{rs ? 'Opnieuw opzoeken' : 'Opzoeken'}</Button>}>
      {running && <Spinner label="Openbare informatie wordt opgezocht (Claude met webzoekfunctie)…" />}
      {!configured && !rs && <p className="text-sm text-slate-600">Automatisch opzoeken is pas mogelijk als de Claude-koppeling is ingesteld. Je kunt de gegevens ook zelf invullen via Bewerken.</p>}
      {configured && !rs && !running && <p className="text-sm text-slate-600">Zoek openbare informatie op (website, branche, omvang, assortiment). Alleen bedrijfsnaam, website en land worden verstuurd; lege velden worden aangevuld, niets wordt overschreven.</p>}
      {rs && !running && (
        <div className="space-y-2 text-sm">
          {rs.status === 'mislukt' && <Alert tone="error">Opzoeken mislukt: {rs.error}</Alert>}
          {rs.status === 'niet_gevonden' && <Alert tone="warn" title="Onvoldoende informatie voor een betrouwbare beoordeling">{rs.toelichting || 'Er is geen betrouwbare openbare informatie over dit bedrijf gevonden.'} Vul de gegevens zelf aan of voeg de website toe.</Alert>}
          {rs.status === 'meerdere' && (
            <Alert tone="warn" title="Meerdere bedrijven gevonden: welk bedrijf bedoel je?">
              <ul className="mt-2 space-y-2">
                {rs.kandidaten.map((k, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-white p-2"><span><strong>{k.naam}</strong> {k.website && <span className="text-slate-600">({k.website})</span>} – {[k.plaats, k.land].filter(Boolean).join(', ')}<br /><span className="text-xs text-slate-600">{k.omschrijving}</span></span><Button onClick={() => onResearch({ naam: k.naam, website: k.website, land: k.land })}>Dit bedrijf</Button></li>)}
              </ul>
            </Alert>
          )}
          {rs.status === 'gevonden' && <p>Gevonden{rs.zekerheid ? ` (zekerheid identiteit: ${rs.zekerheid})` : ''}. {rs.toelichting}</p>}
          {rs.ontbrekend.length > 0 && <p><span className="text-slate-600">Ontbreekt nog:</span> {rs.ontbrekend.join(', ')}</p>}
          {rs.bronnen.length > 0 && <details><summary className="cursor-pointer text-brand-700">Bronnen ({rs.bronnen.length})</summary><ul className="mt-1 list-disc pl-5">{rs.bronnen.map((b, i) => { const u = safeUrl(b); return <li key={i} className="break-all">{u ? <a className="underline" href={u} target="_blank" rel="noopener noreferrer">{b}</a> : b}</li>; })}</ul></details>}
          <p className="text-xs text-slate-500">Opgezocht {fmtDateTime(rs.at)}{rs.model ? ` met ${rs.model}` : ''}. Controleer belangrijke gegevens altijd zelf.</p>
        </div>
      )}
    </Card>
  );
}

function ScoreOpbouw({ lead, a }: { lead: LeadView; a: Assessment }) {
  const r = a.result!;
  const cl = a.classification;
  const rows = scoreBreakdown(cl, lead.company.land, r);
  const mk = a.makeResult;
  const mkSub = mk?.subscores;
  const keyOf = ['sectorfit', 'typeAfnemer', 'schaal', 'assortiment', 'land', 'inkoop'] as const;
  return (
    <Card tone="rules" title="Opbouw van de leadscore" icon={<Calculator size={18} aria-hidden />}>
      <p className="mb-3 text-xs text-slate-600">
        <span className="mr-2 inline-block rounded bg-violet-50 px-1.5 text-violet-900">AI-classificatie</span>door Claude in het Make-scenario (Claude scoort zelf niet) ·
        <span className="mx-2 inline-block rounded bg-sky-50 px-1.5 text-sky-900">Vaste rekenregel</span>oorspronkelijke regels van de leadbeoordelaar (versie {r.rulesVersion})
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Opbouw van de leadscore per criterium</caption>
          <thead className="text-left text-xs text-slate-500">
            <tr><th className="py-1 pr-3 font-medium">Beoordelingscriterium</th><th className="py-1 pr-3 font-medium">Vastgestelde classificatie</th><th className="py-1 pr-3 font-medium">Toegepaste rekenregel</th><th className="py-1 pr-3 text-right font-medium">Toegekende punten</th><th className="py-1 font-medium">Onderbouwing</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {rows.map((row, i) => {
              const m = mkSub ? mkSub[keyOf[i]] : undefined;
              const diff = m !== undefined && m !== row.punten;
              return (
                <tr key={row.criterium}>
                  <td className="py-2 pr-3 font-medium">{row.criterium}</td>
                  <td className="py-2 pr-3"><span className="rounded bg-violet-50 px-1 text-violet-900">{row.classificatie}</span></td>
                  <td className="py-2 pr-3 text-xs text-sky-900">{row.rekenregel}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{row.punten === null ? <span className="italic text-amber-800">Onbekend (0)</span> : row.punten}<span className="text-slate-400"> / {row.max}</span>{diff && <span className="block text-xs text-red-700">Make: {m ?? 'onbekend'}</span>}</td>
                  <td className="py-2 text-xs text-slate-700">{row.onderbouwing || <span className="text-slate-400">–</span>}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-300 font-semibold"><td className="py-2" colSpan={3}>Totaalscore{r.knockOut ? ' (knock-out: score wordt 0)' : ''}</td><td className="py-2 pr-3 text-right tabular-nums">{r.score}<span className="text-slate-400"> / {MAX_SCORE}</span></td><td /></tr>
          </tfoot>
        </table>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-xs font-medium text-slate-500">Label volgens de regels</dt><dd className="flex items-center gap-2"><LabelBadge label={r.label} /><span className="rounded border border-slate-300 px-1.5 text-xs">{r.status}</span></dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Uitsluitingen (knock-out)</dt><dd>{r.knockOut ? `Ja${r.knockOutReden ? ': ' + r.knockOutReden : ''}` : 'Geen'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs font-medium text-slate-500">Toelichting regels</dt><dd>{r.toelichting}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs font-medium text-slate-500">Aanbeveling</dt><dd>{r.aanbeveling}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs font-medium text-slate-500">Ontbrekende informatie</dt><dd><Val v={cl?.ontbrekende_informatie} /></dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Bronnen</dt><dd><Val v={cl?.bronnen} /></dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Datum beoordeling</dt><dd>{fmtDateTime(a.completedAt)}</dd></div>
      </dl>
      {mk && <p className={cx('mt-3 text-xs', mk.label === r.label && mk.score === r.score ? 'text-slate-600' : 'font-semibold text-red-700')}>Controle: Make berekende {mk.label} {mk.score} ({mk.status}); de app rekende met dezelfde regels {r.label} {r.score}.{mk.label === r.label && mk.score === r.score ? ' Dit komt overeen.' : ' Dit wijkt af: lead staat op controle.'}</p>}
      <details className="mt-3 text-xs text-slate-600"><summary className="cursor-pointer text-brand-700">Labelregels</summary><ul className="mt-1 list-disc pl-5">{LABELREGELS.map((l) => <li key={l}>{l}</li>)}</ul></details>
    </Card>
  );
}

function ClassificationCard({ a }: { a: Assessment }) {
  const cl = a.classification!;
  return (
    <Card tone="ai" title="AI-classificatie (details)" icon={<Bot size={18} aria-hidden />}>
      <p className="mb-2 text-xs text-slate-600">Door Claude in het Make-scenario afgeleid uit uitsluitend de verstuurde bedrijfsgegevens. Claude classificeert alleen; de punten komen uit de vaste regels.</p>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <div><dt className="text-xs font-medium text-slate-500">Bedrijfstype</dt><dd><Val v={cl.bedrijfstype.replace(/_/g, ' ')} /></dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Aantal locaties</dt><dd><Val v={cl.aantal_locaties} /></dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Aantal klanten</dt><dd><Val v={cl.aantal_klanten} /></dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Vlees of kip genoemd</dt><dd>{cl.vlees_of_kip_genoemd}</dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Inkoopaanwijzing</dt><dd>{cl.inkoopaanwijzing}{cl.inkoopaanwijzing_tekst && <span className="text-slate-600"> – {cl.inkoopaanwijzing_tekst}</span>}</dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Zekerheid</dt><dd><Val v={cl.zekerheid} /></dd></div>
        <div className="sm:col-span-3"><dt className="text-xs font-medium text-slate-500">Onderbouwing</dt><dd><Val v={cl.onderbouwing} /></dd></div>
      </dl>
      <details className="mt-3 text-sm"><summary className="cursor-pointer text-brand-700">Welke gegevens zijn verstuurd?</summary>
        {Object.keys(a.sentPayload).length ? <dl className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(a.sentPayload).map(([k, v]) => <div key={k} className="sm:col-span-2"><dt className="inline text-slate-500">{k.replace('_', ' ')}: </dt><dd className="inline whitespace-pre-wrap">{v}</dd></div>)}</dl> : <p className="mt-2 text-slate-600">Niet meer beschikbaar (bewaartermijn verstreken).</p>}
      </details>
    </Card>
  );
}

function Review({ assessment: a, onSaved }: { assessment: Assessment; onSaved: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<null | 'aangepast' | 'afgewezen'>(null);
  const [label, setLabel] = useState<AiLabel>(a.result!.label === 'WARM' ? 'TWIJFEL' : 'WARM');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const save = async (decision: 'goedgekeurd' | 'aangepast' | 'afgewezen') => {
    setErr('');
    try {
      await api(`/assessments/${a.id}/review`, { method: 'POST', body: { decision, finalLabel: decision === 'aangepast' ? label : null, reason } });
      toast('Beoordeling vastgelegd.'); setMode(null); setReason(''); onSaved();
    } catch (e: any) { setErr(e.message); }
  };
  const rv = a.review;
  return (
    <Card tone="human" title="Menselijke beoordeling" icon={<UserCheck size={18} aria-hidden />}>
      {rv && (
        <div className="mb-3 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            {rv.decision === 'goedgekeurd' && <><CheckCircle2 size={16} className="text-accent-700" aria-hidden /><strong>Goedgekeurd</strong></>}
            {rv.decision === 'aangepast' && <><Pencil size={16} className="text-amber-700" aria-hidden /><strong>Aangepast naar</strong><LabelBadge label={rv.finalLabel} /></>}
            {rv.decision === 'afgewezen' && <><XCircle size={16} className="text-red-700" aria-hidden /><strong>Afgewezen</strong></>}
            <span className="text-slate-600">door {rv.reviewedBy}, {fmtDateTime(rv.reviewedAt)}</span>
          </p>
          {rv.reason && <p className="mt-1"><span className="text-slate-600">Reden:</span> {rv.reason}</p>}
          <p className="mt-1 text-xs text-slate-600">De oorspronkelijke AI-uitkomst ({a.result!.label}, {a.result!.score}) blijft apart bewaard voor de overeenstemmingsmeting.</p>
        </div>
      )}
      {err && <div className="mb-2"><Alert tone="error">{err}</Alert></div>}
      {!mode ? (
        <div className="no-print flex flex-wrap gap-2">
          <Button variant="accent" icon={<CheckCircle2 size={16} aria-hidden />} onClick={() => save('goedgekeurd')}>{rv ? 'Alsnog goedkeuren' : 'Goedkeuren'}</Button>
          <Button icon={<Pencil size={16} aria-hidden />} onClick={() => setMode('aangepast')}>Aanpassen</Button>
          <Button variant="danger" icon={<XCircle size={16} aria-hidden />} onClick={() => setMode('afgewezen')}>Afwijzen</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {mode === 'aangepast' && (
            <fieldset><legend className="text-sm font-medium">Juiste label volgens jou</legend>
              <div className="mt-1 flex gap-3">{(['WARM', 'TWIJFEL', 'KOUD'] as AiLabel[]).map((l) => <label key={l} className="flex items-center gap-1 text-sm"><input type="radio" name="lbl" checked={label === l} onChange={() => setLabel(l)} />{l}</label>)}</div>
            </fieldset>
          )}
          <Field id="reason" label="Reden (verplicht)" hint={mode === 'afgewezen' ? 'Bijv. verkeerd bedrijf herkend of onbruikbare beoordeling.' : 'Bijv. wat je weet dat de AI niet wist.'}>
            <textarea id="reason" rows={2} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex gap-2"><Button onClick={() => setMode(null)}>Annuleren</Button><Button variant="primary" disabled={reason.trim().length < 3} onClick={() => save(mode)}>Vastleggen</Button></div>
        </div>
      )}
    </Card>
  );
}

function FollowUpBox({ leadId, items, onChange }: { leadId: string; items: FollowUp[]; onChange: () => void }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso());
  const today = todayIso();
  const add = async (e: React.FormEvent) => { e.preventDefault(); await api('/followups', { method: 'POST', body: { leadId, title, dueDate: date } }); setTitle(''); onChange(); };
  const toggle = async (f: FollowUp) => { await api('/followups/' + f.id, { method: 'PATCH', body: { done: !f.done } }); onChange(); };
  return (
    <Card title="Vervolgacties" icon={<ClipboardList size={18} aria-hidden />}>
      <ul className="mb-3 space-y-1 text-sm">
        {items.length === 0 && <li className="text-slate-600">Geen vervolgacties.</li>}
        {items.map((f) => (
          <li key={f.id} className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={f.done} onChange={() => toggle(f)} aria-label={`Afgerond: ${f.title}`} />
            <span className={cx(f.done && 'text-slate-500 line-through')}>{f.title} <span className={cx('text-xs', !f.done && f.dueDate < today ? 'font-semibold text-red-700' : 'text-slate-500')}>({!f.done && f.dueDate < today ? 'te laat, ' : ''}{fmtDate(f.dueDate)})</span></span>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="no-print space-y-2">
        <label htmlFor="fu-title" className="sr-only">Nieuwe vervolgactie</label>
        <input id="fu-title" placeholder="Nieuwe vervolgactie…" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} />
        <div className="flex gap-2"><label htmlFor="fu-date" className="sr-only">Datum</label><input id="fu-date" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} required /><Button type="submit" variant="primary" icon={<Plus size={14} aria-hidden />}>Plannen</Button></div>
      </form>
    </Card>
  );
}

function Timeline({ leadId, items, onChange }: { leadId: string; items: Activity[]; onChange: () => void }) {
  const [text, setText] = useState('');
  const [type, setType] = useState<'notitie' | 'contactmoment'>('notitie');
  const add = async (e: React.FormEvent) => { e.preventDefault(); await api(`/leads/${leadId}/activities`, { method: 'POST', body: { type, text } }); setText(''); onChange(); };
  return (
    <Card title="Tijdlijn" icon={<History size={18} aria-hidden />}>
      <form onSubmit={add} className="no-print mb-3 space-y-2">
        <div className="flex gap-3 text-sm" role="radiogroup" aria-label="Soort">
          <label className="flex items-center gap-1"><input type="radio" checked={type === 'notitie'} onChange={() => setType('notitie')} />Notitie</label>
          <label className="flex items-center gap-1"><input type="radio" checked={type === 'contactmoment'} onChange={() => setType('contactmoment')} />Contactmoment</label>
        </div>
        <label htmlFor="act-text" className="sr-only">Tekst</label>
        <textarea id="act-text" rows={2} className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder={type === 'notitie' ? 'Wat wil je vastleggen?' : 'Wat is er besproken?'} required maxLength={4000} />
        <p className="text-xs text-slate-600">Notities blijven in het CRM en gaan niet naar AI. Noteer liever een functie dan een naam.</p>
        <Button type="submit" variant="primary" icon={<Plus size={14} aria-hidden />}>Toevoegen</Button>
      </form>
      <ol className="space-y-3 border-l-2 border-slate-200 pl-4 text-sm">
        {items.map((x) => (
          <li key={x.id} className="relative">
            <span className="absolute -left-[25px] top-0.5 rounded-full border border-slate-300 bg-white p-0.5 text-slate-600">{ACT_ICON[x.type]}</span>
            <p className="text-xs text-slate-500">{fmtDateTime(x.at)} · {x.type}</p>
            <p className="whitespace-pre-wrap break-words">{x.text}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function EditFields<T extends object>({ title, fields, values, note, onClose, onSave }: { title: string; fields: [keyof T, string][]; values: T; note?: string; onClose: () => void; onSave: (v: T) => Promise<void> }) {
  const [v, setV] = useState<T>({ ...values });
  const [err, setErr] = useState('');
  return (
    <Modal title={title} onClose={onClose} footer={<><Button onClick={onClose}>Annuleren</Button><Button variant="primary" onClick={() => onSave(v).catch((e) => setErr(e.message))}>Opslaan</Button></>}>
      {note && <Alert tone="info">{note}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}
      {fields.map(([k, l]) => {
        const id = 'e-' + String(k);
        const long = LONG_FIELDS.includes(String(k));
        return <Field key={String(k)} id={id} label={l}>{long ? <textarea id={id} rows={3} className={inputCls} value={String(v[k] ?? '')} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <input id={id} className={inputCls} value={String(v[k] ?? '')} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>;
      })}
    </Modal>
  );
}
