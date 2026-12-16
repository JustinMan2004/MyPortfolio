import { useState } from 'react';
import { Download, Trash2, FlaskConical, Plug, Shield, Clock, Lock, Database } from 'lucide-react';
import { api } from '../api';
import { useSession } from '../context';
import { Alert, Button, Card, Field, Modal, PageHeader, inputCls, useToast } from '../ui';
import { ALLOWLIST, NEVER_TO_AI } from '../../shared/privacy';

const FIELD_NL: Record<string, string> = { bedrijfsnaam: 'Bedrijfsnaam', branche: 'Branche', land: 'Land', typeKlant: 'Type klant', omvang: 'Omvang', website: 'Website', opmerking: 'Opmerking (na filtering)', bron: 'Bron', contactpersoon: 'Contactpersoon', functie: 'Functie', email: 'E-mail', telefoon: 'Telefoon', interneNotities: 'Interne notities', notities: 'Notities', contactmomenten: 'Contactmomenten', vervolgacties: 'Vervolgacties' };

export default function SettingsPage() {
  const { config, refreshConfig, setDemoActive, user } = useSession();
  const toast = useToast();
  const [days, setDays] = useState(config.retentionDays);
  const [del, setDel] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState('');

  const saveDays = async () => { try { await api('/settings', { method: 'PATCH', body: { retentionDays: days } }); toast('Bewaartermijn opgeslagen.'); refreshConfig(); } catch (e: any) { toast(e.message, 'error'); } };
  const exportData = async () => {
    const d = await api('/export');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
    a.download = 'mijn-gegevens-sales-assistant.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  const deleteAll = async () => { await api('/my-data', { method: 'DELETE', body: { confirm } }); setDel(false); setDemoActive(false); toast('Al je gegevens zijn verwijderd.'); refreshConfig(); };
  const demo = async (action: 'load' | 'remove') => {
    setBusy(action);
    try {
      if (action === 'load') { await api('/demo/load', { method: 'POST' }); if (config.assessmentMode === 'simulatie') await api('/demo/prepare-scenarios', { method: 'POST' }); setDemoActive(true); toast('Demodata geladen.'); }
      else { await api('/demo', { method: 'DELETE' }); setDemoActive(false); toast('Demodata verwijderd.'); }
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(''); }
  };

  const Row = ({ k, v, ok }: { k: string; v: string; ok?: boolean }) => (
    <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-2 text-sm last:border-0"><span className="text-slate-600">{k}</span><span className={ok === false ? 'font-medium text-amber-800' : 'font-medium'}>{v}</span></div>
  );

  return (
    <>
      <PageHeader title="Instellingen" subtitle={`Ingelogd als ${user.name}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Koppelingen" icon={<Plug size={18} aria-hidden />}>
          <Row k="Leadbeoordeling" v={config.assessmentMode === 'make' ? 'Make.com + Claude' : 'Simulatie (geen AI)'} ok={config.assessmentMode === 'make'} />
          <Row k="Make-webhook ingesteld" v={config.makeConfigured ? 'Ja' : 'Nee'} ok={config.makeConfigured} />
          <Row k="Gespreksvoorbereiding" v={config.preparationMode === 'claude' ? 'Claude' : 'Simulatie (geen AI)'} ok={config.preparationMode === 'claude'} />
          <Row k="Claude-sleutel ingesteld (server)" v={config.claudeConfigured ? 'Ja' : 'Nee'} ok={config.claudeConfigured} />
          <Row k="Productcatalogus" v={config.catalogItems ? `${config.catalogItems} artikelen` : 'Niet geladen: geen productadvies'} ok={config.catalogItems > 0} />
          <Row k="Inloggen" v={config.authMode === 'supabase' ? 'Supabase Auth' : 'Ontwikkelmodus (alleen lokaal)'} ok={config.authMode === 'supabase'} />
          <p className="mt-3 text-xs text-slate-600">Koppelingen worden door de beheerder ingesteld op de server (zie het configuratiedocument). Sleutels zijn nooit zichtbaar in de browser.</p>
        </Card>

        <Card title="Privacy en transparantie" icon={<Shield size={18} aria-hidden />}>
          {(Object.keys(ALLOWLIST) as (keyof typeof ALLOWLIST)[]).map((p) => (
            <div key={p} className="mb-3 text-sm">
              <h3 className="font-semibold capitalize text-brand-900">{p === 'leadbeoordeling' ? 'Leadbeoordeling (Make → Claude)' : 'Gespreksvoorbereiding (Claude)'}</h3>
              <p>Mag mee: {ALLOWLIST[p].map((a) => FIELD_NL[a.field] ?? a.field).join(', ')}{p === 'gespreksvoorbereiding' ? ', plus de uitkomst van de beoordeling' : ''}.</p>
            </div>
          ))}
          <p className="flex items-start gap-1 text-sm"><Lock size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden /><span>Gaat nooit naar AI: {NEVER_TO_AI.map((f) => FIELD_NL[f] ?? f).join(', ')}.</span></p>
          <p className="mt-2 text-xs text-slate-600">E-mailadressen, telefoonnummers, IBAN's en namen met aanspreekvorm in bedrijfsvelden worden herkend. Zo'n lead gaat pas na jouw controle mee, met de gegevens vervangen. Vóór elke verzending zie je precies wat er verstuurd wordt.</p>
        </Card>

        <Card title="Bewaartermijn" icon={<Clock size={18} aria-hidden />}>
          <Field id="days" label="Gespreksvoorbereidingen en verstuurde AI-invoer bewaren (dagen)" hint="Daarna worden voorbereidingen verwijderd en wordt de bewaarde AI-invoer gewist. Leads en CRM-gegevens blijven tot je ze zelf verwijdert.">
            <input id="days" type="number" min={7} max={730} className={inputCls} value={days} onChange={(e) => setDays(Number(e.target.value))} />
          </Field>
          <Button className="mt-3" variant="primary" onClick={saveDays}>Opslaan</Button>
        </Card>

        <Card title="Mijn gegevens" icon={<Database size={18} aria-hidden />}>
          <p className="mb-3 text-sm">Download al je gegevens (inzage en overdraagbaarheid) of verwijder ze definitief.</p>
          <div className="flex flex-wrap gap-2">
            <Button icon={<Download size={16} aria-hidden />} onClick={exportData}>Alles exporteren (JSON)</Button>
            <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={() => setDel(true)}>Alles verwijderen</Button>
          </div>
        </Card>

        {config.demoMode && (
          <Card title="Demonstratiemodus" icon={<FlaskConical size={18} aria-hidden />}>
            <p className="mb-3 text-sm">Laadt 22 fictieve bedrijven met acht demonstratiescenario's. Bestaande demodata wordt eerst vervangen; je eigen leads blijven staan.</p>
            <div className="flex flex-wrap gap-2">
              <Button icon={<FlaskConical size={16} aria-hidden />} busy={busy === 'load'} onClick={() => demo('load')}>Demodata laden</Button>
              <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} busy={busy === 'remove'} onClick={() => demo('remove')}>Demodata verwijderen</Button>
            </div>
          </Card>
        )}
      </div>
      {del && (
        <Modal title="Alle gegevens verwijderen" onClose={() => setDel(false)} footer={<><Button onClick={() => setDel(false)}>Annuleren</Button><Button variant="danger" disabled={confirm !== 'VERWIJDEREN'} onClick={deleteAll}>Definitief verwijderen</Button></>}>
          <Alert tone="warn">Alle leads, beoordelingen, voorbereidingen, notities en vervolgacties van jouw account worden verwijderd. Dit kan niet ongedaan worden gemaakt.</Alert>
          <Field id="conf" label="Typ VERWIJDEREN om te bevestigen"><input id="conf" className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        </Modal>
      )}
    </>
  );
}
