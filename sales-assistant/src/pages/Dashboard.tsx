import { useCallback } from 'react';
import { Upload, Users, ListTodo, Send, Plus, Star, AlertTriangle, CalendarClock, TrendingUp, HelpCircle, Snowflake, Inbox, Gauge } from 'lucide-react';
import { api } from '../api';
import { useApi, usePolling, fmtDate, fmtDateTime, todayIso } from '../hooks';
import { useSession } from '../context';
import { Alert, Button, Card, EmptyState, LabelBadge, PageHeader, Spinner, StatusBadge, useToast } from '../ui';
import { go } from '../router';
import type { LeadView } from '../types';

interface Dash {
  totaal: number; beoordeeld: number; onbeoordeeld: number; interessantst: LeadView[]; warm: number; twijfel: number; koud: number; teBeoordelen: number; controleNodig: number; mislukt: number; inBehandeling: number;
  openVervolgacties: number; vandaag: { id: string; leadId: string; title: string; dueDate: string; bedrijfsnaam: string }[];
  recentToegevoegd: LeadView[]; recentBeoordeeld: LeadView[]; overeenstemming: { gecontroleerd: number; overeen: number }; demo: boolean;
}

function Tile({ label, value, icon, href, hint }: { label: string; value: number; icon: React.ReactNode; href: string; hint?: string }) {
  return (
    <a href={href} className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm hover:border-brand-600">
      <div className="rounded-md bg-brand-50 p-2 text-brand-700">{icon}</div>
      <div>
        <p className="text-2xl font-semibold text-brand-900">{value}</p>
        <p className="text-sm text-slate-700">{label}</p>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>
    </a>
  );
}

export default function Dashboard() {
  const { config } = useSession();
  const toast = useToast();
  const { data, loading, error, reload } = useApi<Dash>('/dashboard');
  usePolling(!!data?.inBehandeling, useCallback(() => void reload(true), [reload]));
  const assessReady = async () => {
    const leads = await api<LeadView[]>('/leads');
    const ids = leads.filter((l) => l.assessmentStatus === 'klaar_voor_beoordeling').map((l) => l.id);
    if (!ids.length) { toast('Er staan geen leads klaar voor beoordeling.'); return; }
    go('leads?status=klaar_voor_beoordeling');
  };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const d = data!;
  const today = todayIso();
  const pct = d.overeenstemming.gecontroleerd ? Math.round((d.overeenstemming.overeen / d.overeenstemming.gecontroleerd) * 100) : null;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overzicht van je leads, beoordelingen en vervolgacties."
        actions={<>
          <Button icon={<Upload size={16} aria-hidden />} onClick={() => go('import')}>Leads importeren</Button>
          <Button variant="primary" icon={<Send size={16} aria-hidden />} onClick={assessReady}>Klaarstaande leads beoordelen</Button>
        </>} />

      {d.totaal === 0 ? (
        <EmptyState icon={<Inbox size={40} aria-hidden />} title="Nog geen leads"
          action={<div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" icon={<Upload size={16} aria-hidden />} onClick={() => go('import')}>Leads importeren</Button>
            <Button icon={<Plus size={16} aria-hidden />} onClick={() => go('leads?nieuw=1')}>Bedrijf toevoegen</Button>
          </div>}>
          Voeg een bedrijf toe op naam of website, of importeer een Excel- of CSV-bestand. Er staan geen vooraf ingevulde bedrijven of scores in de app.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {!config.makeConfigured && <Alert tone="info" title="Leadbeoordeling nog niet gekoppeld">De koppeling met de leadbeoordelaar in Make.com is nog niet ingesteld. Leads krijgen pas een score na een echte beoordeling. <a className="underline" href="#/instellingen">Instellingen → Koppelingen</a></Alert>}
          {(d.controleNodig > 0 || d.mislukt > 0) && (
            <Alert tone="warn" title="Aandacht nodig">
              {d.controleNodig > 0 && <span>{d.controleNodig} lead(s) met status Controle nodig. </span>}
              {d.mislukt > 0 && <span>{d.mislukt} lead(s) met status Verwerking mislukt. </span>}
              <a className="underline" href="#/leads">Bekijk in het leadoverzicht</a>
            </Alert>
          )}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Tile label="Leads in totaal" value={d.totaal} icon={<Users size={22} aria-hidden />} href="#/leads" hint={`${d.beoordeeld} beoordeeld · ${d.onbeoordeeld} nog niet beoordeeld`} />
            <Tile label="Hoge prioriteit (WARM)" value={d.warm} icon={<TrendingUp size={22} aria-hidden />} href="#/leads?label=WARM" />
            <Tile label="Gemiddelde prioriteit (TWIJFEL)" value={d.twijfel} icon={<HelpCircle size={22} aria-hidden />} href="#/leads?label=TWIJFEL" />
            <Tile label="Lage prioriteit (KOUD)" value={d.koud} icon={<Snowflake size={22} aria-hidden />} href="#/leads?label=KOUD" />
            <Tile label="Nog te beoordelen" value={d.teBeoordelen} icon={<AlertTriangle size={22} aria-hidden />} href="#/leads?status=open" hint={d.inBehandeling ? `${d.inBehandeling} in behandeling` : undefined} />
            <Tile label="Open vervolgacties" value={d.openVervolgacties} icon={<ListTodo size={22} aria-hidden />} href="#/vervolgacties" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Meest interessante leads" icon={<Star size={18} aria-hidden />}>
              {d.interessantst.length === 0 ? <p className="text-sm text-slate-600">Nog geen beoordeelde leads met label WARM of TWIJFEL.</p> : (
                <ul className="divide-y divide-slate-100">
                  {d.interessantst.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <a className="font-medium text-brand-800 hover:underline" href={`#/leads/${l.id}`}>{l.company.bedrijfsnaam}</a>
                      <span className="flex items-center gap-3"><LabelBadge label={l.finalLabel} small /><span className="w-8 text-right tabular-nums">{l.assessment?.result?.score}</span><a className="text-xs text-brand-700 underline" href={`#/leads/${l.id}?tab=voorbereiding`}>Voorbereiden</a></span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Vandaag en te laat" icon={<CalendarClock size={18} aria-hidden />}>
              {d.vandaag.length === 0 ? <p className="text-sm text-slate-600">Geen vervolgacties voor vandaag.</p> : (
                <ul className="divide-y divide-slate-100">
                  {d.vandaag.map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span><a className="font-medium text-brand-800 underline-offset-2 hover:underline" href={`#/leads/${f.leadId}`}>{f.bedrijfsnaam}</a>: {f.title}</span>
                      <span className={f.dueDate < today ? 'font-semibold text-red-700' : 'text-slate-600'}>{f.dueDate < today ? `Te laat (${fmtDate(f.dueDate)})` : 'Vandaag'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Overeenstemming AI en accountmanager" icon={<Gauge size={18} aria-hidden />}>
              {d.overeenstemming.gecontroleerd === 0 ? <p className="text-sm text-slate-600">Nog geen beoordelingen handmatig gecontroleerd. Keur beoordelingen goed of pas ze aan op de leadpagina; dan wordt hier de overeenstemming bijgehouden.</p> : (
                <div className="text-sm">
                  <p className="text-3xl font-semibold text-brand-900">{pct}%</p>
                  <p>{d.overeenstemming.overeen} van {d.overeenstemming.gecontroleerd} gecontroleerde beoordelingen kwamen overeen met de accountmanager.</p>
                  <p className="mt-2 text-xs text-slate-600">Doel sprint 7: minimaal 85% (17 van 20). Historische nulmeting sprint 6: 80% (16 van 20); dat is geen nieuw resultaat. Dit getal telt alleen jouw eigen controles en is geen validatie door een accountmanager van Jan Zandbergen. {d.demo && 'Let op: er staan nog oude fictieve demoleads in je overzicht.'}</p>
                </div>
              )}
            </Card>
            <Card title="Recent toegevoegd">
              <ul className="divide-y divide-slate-100">
                {d.recentToegevoegd.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <a className="font-medium text-brand-800 hover:underline" href={`#/leads/${l.id}`}>{l.company.bedrijfsnaam}</a>
                    <span className="flex items-center gap-3"><StatusBadge status={l.assessmentStatus} /><span className="text-slate-500">{fmtDate(l.createdAt)}</span></span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Recent beoordeeld">
              {d.recentBeoordeeld.length === 0 ? <p className="text-sm text-slate-600">Nog geen leads beoordeeld.</p> : (
                <ul className="divide-y divide-slate-100">
                  {d.recentBeoordeeld.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <a className="font-medium text-brand-800 hover:underline" href={`#/leads/${l.id}`}>{l.company.bedrijfsnaam}</a>
                      <span className="flex items-center gap-3"><LabelBadge label={l.finalLabel} small /><span className="w-8 text-right tabular-nums">{l.assessment?.result?.score}</span><span className="text-slate-500">{fmtDateTime(l.assessment?.completedAt)}</span></span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
