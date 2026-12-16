import { useCallback, useState } from 'react';
import { ArrowLeft, Bot, Calculator, CheckCircle2, ClipboardList, FileText, Lock, MessagesSquare, Pencil, Send, ShieldCheck, Trash2, UserCheck, XCircle, History, Plus, Phone, StickyNote, ListTodo, Database } from 'lucide-react';
import { api } from '../api';
import { useApi, usePolling, fmtDate, fmtDateTime, todayIso } from '../hooks';
import { go } from '../router';
import { Alert, Button, Card, Field, LabelBadge, Modal, ModeBadge, Spinner, StatusBadge, inputCls, useToast, cx } from '../ui';
import { AiSendDialog } from '../components/AiSendDialog';
import type { LeadView } from '../types';
import type { Activity, Assessment, AiLabel, CommercialStatus, FollowUp, Preparation, CompanyFields, CrmFields } from '../../shared/types';
import { COMMERCIAL_STATUS_LABEL } from '../../shared/types';

interface Detail { lead: LeadView; assessments: Assessment[]; preparations: Preparation[]; activities: Activity[]; followUps: FollowUp[] }

const COMPANY_LABELS: [keyof CompanyFields, string][] = [['branche', 'Branche'], ['land', 'Land'], ['typeKlant', 'Type klant'], ['omvang', 'Omvang'], ['website', 'Website'], ['opmerking', 'Opmerking'], ['bron', 'Bron']];
const CRM_LABELS: [keyof CrmFields, string][] = [['contactpersoon', 'Contactpersoon'], ['functie', 'Functie'], ['email', 'E-mail'], ['telefoon', 'Telefoon'], ['interneNotities', 'Interne notities']];
const SUBS: [keyof NonNullable<Assessment['result']>['subscores'], string, number][] = [['sectorfit', 'Sectorfit', 25], ['typeAfnemer', 'Type afnemer', 20], ['schaal', 'Schaal', 20], ['assortiment', 'Assortiment kip/convenience', 15], ['land', 'Land/bereikbaarheid', 10], ['inkoop', 'Inkoopbehoefte', 10]];
const ACT_ICON: Record<string, React.ReactNode> = { notitie: <StickyNote size={14} aria-hidden />, contactmoment: <Phone size={14} aria-hidden />, vervolgactie: <ListTodo size={14} aria-hidden />, beoordeling: <Bot size={14} aria-hidden />, controle: <UserCheck size={14} aria-hidden />, voorbereiding: <MessagesSquare size={14} aria-hidden />, privacy: <ShieldCheck size={14} aria-hidden />, status: <History size={14} aria-hidden />, import: <Database size={14} aria-hidden /> };

const leeg = (v?: string | number | null) => v === undefined || v === null || String(v).trim() === '' || /^onbekend\.?$/i.test(String(v).trim());
const Val = ({ v }: { v?: string | number | null }) => (leeg(v) ? <span className="italic text-slate-500">Onbekend</span> : <span className="break-words">{String(v)}</span>);

export default function LeadDetail({ id }: { id: string }) {
  const toast = useToast();
  const { data, loading, error, reload } = useApi<Detail>('/leads/' + id);
  const [dialog, setDialog] = useState<null | 'leadbeoordeling' | 'gespreksvoorbereiding'>(null);
  const [editCompany, setEditCompany] = useState(false);
  const [editCrm, setEditCrm] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  usePolling(data?.lead.assessmentStatus === 'in_behandeling', useCallback(() => void reload(true), [reload]));

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const { lead, assessments, preparations, activities, followUps } = data!;
  const a = lead.assessment;
  const cl = a?.classification;
  const r = a?.result;

  const setCommercial = async (s: CommercialStatus) => { await api('/leads/' + id, { method: 'PATCH', body: { commercialStatus: s } }); toast('Status opgeslagen.'); void reload(true); };
  const del = async () => { await api('/leads/' + id, { method: 'DELETE' }); toast('Lead verwijderd.'); go('leads'); };

  return (
    <div className="space-y-5">
      <a href="#/leads" className="no-print inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft size={16} aria-hidden />Terug naar leads</a>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-brand-900">{lead.company.bedrijfsnaam}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <LabelBadge label={lead.finalLabel} />{r && <span className="tabular-nums">Score {r.score}/100</span>}
            <StatusBadge status={lead.assessmentStatus} />
            {a && <ModeBadge mode={a.mode} />}
            {lead.isDemo && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-800">Fictief (demo)</span>}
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
          <p className="mt-1">Deze lead wordt niet naar AI gestuurd tot je dit controleert. Haal de gegevens weg (bewerk de bedrijfsgegevens; zet contactgegevens in de CRM-velden) of bevestig via "Laten beoordelen" dat de versie met verwijderde gegevens gebruikt mag worden.</p>
        </Alert>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          {/* 1. Aangeleverde informatie */}
          <Card tone="source" title="Aangeleverde informatie" icon={<FileText size={18} aria-hidden />} actions={<Button variant="ghost" icon={<Pencil size={14} aria-hidden />} onClick={() => setEditCompany(true)}>Bewerken</Button>}>
            <p className="mb-2 text-xs text-slate-600">Zoals ingevoerd of geïmporteerd. Websites zijn bij import op geldig formaat gecontroleerd; de inhoud is niet geverifieerd.</p>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {COMPANY_LABELS.map(([k, l]) => <div key={k} className={k === 'opmerking' ? 'sm:col-span-2' : ''}><dt className="text-xs font-medium text-slate-500">{l}</dt><dd><Val v={lead.company[k]} /></dd></div>)}
            </dl>
          </Card>

          {/* 2. AI-inschatting */}
          <Card tone="ai" title="AI-inschatting (classificatie)" icon={<Bot size={18} aria-hidden />} actions={a && <ModeBadge mode={a.mode} />}>
            {lead.assessmentStatus === 'in_behandeling' && <Spinner label="Beoordeling loopt… dit scherm ververst vanzelf." />}
            {!cl ? (
              a?.status === 'mislukt' ? <Alert tone="error" title="Verwerking mislukt">{a.error} Je kunt de lead opnieuw laten beoordelen.</Alert>
                : lead.assessmentStatus !== 'in_behandeling' && <p className="text-sm text-slate-600">{a ? 'Onvoldoende informatie beschikbaar.' : 'Nog niet beoordeeld.'}</p>
            ) : (
              <>
                <p className="mb-2 text-xs text-slate-600">{a!.mode === 'simulatie' ? 'Simulatie: nagebootste classificatie zonder AI.' : 'Door Claude (via Make) afgeleid uit de verstuurde bedrijfsgegevens.'} Claude classificeert alleen; de score komt uit de vaste regels hieronder.</p>
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                  <div><dt className="text-xs font-medium text-slate-500">Bedrijfstype</dt><dd><Val v={cl.bedrijfstype.replace(/_/g, ' ')} /></dd></div>
                  <div><dt className="text-xs font-medium text-slate-500">Aantal locaties</dt><dd><Val v={cl.aantal_locaties} /></dd></div>
                  <div><dt className="text-xs font-medium text-slate-500">Aantal klanten</dt><dd><Val v={cl.aantal_klanten} /></dd></div>
                  <div><dt className="text-xs font-medium text-slate-500">Vlees of kip genoemd</dt><dd>{cl.vlees_of_kip_genoemd}</dd></div>
                  <div><dt className="text-xs font-medium text-slate-500">Inkoopaanwijzing</dt><dd>{cl.inkoopaanwijzing}{cl.inkoopaanwijzing_tekst && <span className="text-slate-600"> – {cl.inkoopaanwijzing_tekst}</span>}</dd></div>
                  <div><dt className="text-xs font-medium text-slate-500">Zekerheid</dt><dd><Val v={cl.zekerheid} /></dd></div>
                  <div className="sm:col-span-3"><dt className="text-xs font-medium text-slate-500">Onderbouwing</dt><dd><Val v={cl.onderbouwing} /></dd></div>
                  <div className="sm:col-span-2"><dt className="text-xs font-medium text-slate-500">Ontbrekende informatie</dt><dd><Val v={cl.ontbrekende_informatie} /></dd></div>
                  <div><dt className="text-xs font-medium text-slate-500">Bronnen</dt><dd><Val v={cl.bronnen} /></dd></div>
                </dl>
                <details className="mt-3 text-sm"><summary className="cursor-pointer text-brand-700">Welke gegevens zijn verstuurd?</summary>
                  {Object.keys(a!.sentPayload).length ? <dl className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(a!.sentPayload).map(([k, v]) => <div key={k}><dt className="inline text-slate-500">{k.replace('_', ' ')}: </dt><dd className="inline">{v}</dd></div>)}</dl> : <p className="mt-2 text-slate-600">Niet meer beschikbaar (bewaartermijn verstreken).</p>}
                </details>
              </>
            )}
          </Card>

          {/* 3. Vaste scoringsregels */}
          <Card tone="rules" title="Vaste scoringsregels" icon={<Calculator size={18} aria-hidden />}>
            {!r ? <p className="text-sm text-slate-600">Nog geen uitkomst.</p> : (
              <>
                <table className="w-full text-sm">
                  <caption className="sr-only">Deelscores</caption>
                  <thead className="text-xs text-slate-500"><tr><th className="py-1 text-left font-medium">Onderdeel</th><th className="py-1 text-right font-medium">Punten</th><th className="py-1 text-right font-medium">Maximum</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {SUBS.map(([k, l, max]) => <tr key={k}><td className="py-1">{l}</td><td className="py-1 text-right tabular-nums">{r.subscores[k] === null ? <span className="italic text-amber-800">Onbekend</span> : r.subscores[k]}</td><td className="py-1 text-right tabular-nums text-slate-500">{max}</td></tr>)}
                    <tr className="font-semibold"><td className="py-1">Totaal</td><td className="py-1 text-right tabular-nums">{r.score}</td><td className="py-1 text-right tabular-nums text-slate-500">100</td></tr>
                  </tbody>
                </table>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm"><span>Uitkomst regels:</span><LabelBadge label={r.label} /><span className="rounded border border-slate-300 px-1.5 text-xs">{r.status}</span>{r.knockOut && <span className="rounded bg-red-50 px-1.5 text-xs text-red-800">Knock-out{r.knockOutReden ? ': ' + r.knockOutReden : ''}</span>}</div>
                <p className="mt-2 text-sm text-slate-700">{r.toelichting}</p>
                <p className="mt-2 text-sm"><strong>Aanbeveling:</strong> {r.aanbeveling}</p>
                {a!.makeResult && <p className="mt-2 text-xs text-slate-600">Ter controle, berekend in Make: {a!.makeResult.label} {a!.makeResult.score} ({a!.makeResult.status}).</p>}
                <p className="mt-2 text-xs text-slate-500">Regelversie {r.rulesVersion} · beoordeeld {fmtDateTime(a!.completedAt)}</p>
              </>
            )}
          </Card>

          {/* 4. Menselijke beoordeling */}
          {a && r && <Review assessment={a} onSaved={() => reload(true)} />}

          {/* Gespreksvoorbereidingen */}
          <Card title="Gespreksvoorbereidingen" icon={<MessagesSquare size={18} aria-hidden />} actions={<Button variant="ghost" icon={<Plus size={14} aria-hidden />} onClick={() => setDialog('gespreksvoorbereiding')}>Nieuwe</Button>}>
            {preparations.length === 0 ? <p className="text-sm text-slate-600">Nog geen gesprek voorbereid.</p> : (
              <ul className="divide-y divide-slate-100 text-sm">
                {preparations.map((p) => <li key={p.id} className="flex items-center justify-between py-2"><a className="text-brand-800 hover:underline" href={`#/voorbereiding/${p.id}`}>Voorbereiding van {fmtDateTime(p.createdAt)}</a><span className="flex items-center gap-2">{p.editedContent && <span className="text-xs text-slate-500">bewerkt</span>}<ModeBadge mode={p.mode} /></span></li>)}
              </ul>
            )}
          </Card>

          {assessments.length > 1 && (
            <Card title="Eerdere beoordelingen" icon={<History size={18} aria-hidden />}>
              <ul className="divide-y divide-slate-100 text-sm">
                {assessments.slice(1).map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{fmtDateTime(x.createdAt)}</span><span className="flex items-center gap-2">{x.result ? <><LabelBadge label={x.result.label} small /><span className="tabular-nums">{x.result.score}</span></> : <span className="text-red-700">{x.status === 'mislukt' ? 'Mislukt' : 'In behandeling'}</span>}{x.review && <span className="text-xs text-slate-600">gecontroleerd: {x.review.decision}</span>}<ModeBadge mode={x.mode} /></span></li>)}
              </ul>
            </Card>
          )}
        </div>

        {/* CRM-kolom */}
        <div className="space-y-5">
          <Card tone="crm" title="Contact (CRM)" icon={<Lock size={18} aria-hidden />} actions={<Button variant="ghost" icon={<Pencil size={14} aria-hidden />} onClick={() => setEditCrm(true)}>Bewerken</Button>}>
            <p className="mb-2 flex items-center gap-1 text-xs text-amber-800"><Lock size={12} aria-hidden />Gaat nooit naar AI, Make of Claude.</p>
            <dl className="space-y-2 text-sm">{CRM_LABELS.map(([k, l]) => <div key={k}><dt className="text-xs font-medium text-slate-500">{l}</dt><dd className="whitespace-pre-wrap break-words">{lead.crm[k] || <span className="text-slate-400">–</span>}</dd></div>)}</dl>
          </Card>
          <FollowUpBox leadId={id} items={followUps} onChange={() => reload(true)} />
          <Timeline leadId={id} items={activities} onChange={() => reload(true)} />
        </div>
      </div>

      {dialog && <AiSendDialog purpose={dialog} leads={[lead]} onClose={() => setDialog(null)} onDone={(res) => { setDialog(null); if (dialog === 'gespreksvoorbereiding' && res?.id) go('voorbereiding/' + res.id); else void reload(); }} />}
      {editCompany && <EditFields title="Bedrijfsgegevens bewerken" fields={[['bedrijfsnaam', 'Bedrijfsnaam'], ...COMPANY_LABELS]} values={lead.company} note="Na wijzigen kun je de lead opnieuw laten beoordelen. Zet geen namen of contactgegevens van personen in deze velden." onClose={() => setEditCompany(false)} onSave={async (v) => { await api('/leads/' + id, { method: 'PATCH', body: { company: v } }); setEditCompany(false); toast('Opgeslagen.'); void reload(true); }} />}
      {editCrm && <EditFields title="CRM-gegevens bewerken" fields={CRM_LABELS} values={lead.crm} note="Deze gegevens blijven in de app en gaan nooit naar AI." onClose={() => setEditCrm(false)} onSave={async (v) => { await api('/leads/' + id, { method: 'PATCH', body: { crm: v } }); setEditCrm(false); toast('Opgeslagen.'); void reload(true); }} />}
      {confirmDel && <Modal title="Lead verwijderen" onClose={() => setConfirmDel(false)} footer={<><Button onClick={() => setConfirmDel(false)}>Annuleren</Button><Button variant="danger" onClick={del}>Definitief verwijderen</Button></>}><p className="text-sm">Alle gegevens van deze lead worden verwijderd, inclusief beoordelingen, voorbereidingen, notities en vervolgacties.</p></Modal>}
    </div>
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
        const long = ['opmerking', 'interneNotities'].includes(String(k));
        return <Field key={String(k)} id={id} label={l}>{long ? <textarea id={id} rows={3} className={inputCls} value={String(v[k] ?? '')} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <input id={id} className={inputCls} value={String(v[k] ?? '')} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>;
      })}
    </Modal>
  );
}
