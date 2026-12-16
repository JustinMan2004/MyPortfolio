import { useEffect, useState } from 'react';
import { Lock, Send, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { Alert, Button, Modal, Spinner, useToast } from '../ui';
import type { LeadView } from '../types';

const KEY_LABEL: Record<string, string> = { bedrijfsnaam: 'Bedrijfsnaam', branche: 'Branche', land: 'Land', type_klant: 'Type klant', omvang: 'Omvang', website: 'Website', opmerking: 'Opmerking (incl. omschrijving en assortiment)', bron: 'Bron', bedrijfsomschrijving: 'Bedrijfsomschrijving', productassortiment: 'Productassortiment', verkoopkanalen: 'Verkoopkanalen' };

interface Preview { payload: Record<string, string>; findings: { field: string; type: string; preview: string }[]; allowed: boolean; neverSent: string[]; destination: string; configured: boolean; context: Record<string, string> | null }

/** Toont vooraf welke gegevens naar AI gaan (transparantie) en start daarna de actie. */
export function AiSendDialog({ leads, purpose, onClose, onDone }: { leads: LeadView[]; purpose: 'leadbeoordeling' | 'gespreksvoorbereiding'; onClose: () => void; onDone: (result: any) => void }) {
  const toast = useToast();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [force, setForce] = useState(false);
  const first = leads[0];
  const blocked = leads.filter((l) => l.privacyFindings.length && !l.privacyConfirmedAt);

  useEffect(() => {
    if (!first) return;
    api<Preview>(`/leads/${first.id}/ai-preview?purpose=${purpose}`).then(setPreview).catch((e) => setError(e.message));
  }, [first, purpose]);

  const confirmPrivacy = async () => {
    for (const l of blocked) await api(`/leads/${l.id}/privacy-confirm`, { method: 'POST' });
    toast('Gecontroleerd: gevonden gegevens worden vóór verzending verwijderd.');
    onDone({ refreshed: true });
  };

  const go = async () => {
    setBusy(true); setError('');
    try {
      if (purpose === 'leadbeoordeling') {
        const r = await api<{ queued: number; skipped: { bedrijfsnaam: string; reden: string }[] }>('/assessments', { method: 'POST', body: { leadIds: leads.map((l) => l.id), force } });
        toast(`${r.queued} lead(s) verstuurd voor beoordeling${r.skipped.length ? `, ${r.skipped.length} overgeslagen` : ''}.`);
        onDone(r);
      } else {
        const p = await api(`/leads/${first.id}/preparations`, { method: 'POST' });
        onDone(p);
      }
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const title = purpose === 'leadbeoordeling' ? `Leads laten beoordelen (${leads.length})` : 'Gesprek voorbereiden';

  return (
    <Modal title={title} onClose={onClose} wide footer={<>
      <Button onClick={onClose}>Annuleren</Button>
      {blocked.length > 0 && <Button variant="secondary" icon={<ShieldCheck size={16} aria-hidden />} onClick={confirmPrivacy}>Gecontroleerd: verwijderde versie gebruiken</Button>}
      <Button variant="primary" icon={<Send size={16} aria-hidden />} busy={busy} onClick={go} disabled={!preview || !preview.configured || (purpose === 'gespreksvoorbereiding' && blocked.length > 0)}>
        {purpose === 'leadbeoordeling' ? 'Versturen voor beoordeling' : 'Voorbereiding maken'}
      </Button>
    </>}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>Bestemming:</span><strong>{preview?.destination ?? '…'}</strong>
      </div>
      {preview && !preview.configured && (
        <Alert tone="warn" title={purpose === 'leadbeoordeling' ? 'Beoordeling nog niet uitgevoerd' : 'Gespreksvoorbereiding nog niet beschikbaar'}>
          {purpose === 'leadbeoordeling'
            ? 'De koppeling met de leadbeoordelaar in Make.com is nog niet ingesteld. Er wordt niets beoordeeld en er wordt geen vervangende score getoond.'
            : 'De Claude-koppeling is nog niet ingesteld. Er wordt geen voorbereiding gemaakt.'} Zie Instellingen → Koppelingen.
        </Alert>
      )}
      {preview?.configured && <p className="text-xs text-slate-600">{purpose === 'leadbeoordeling' ? 'Make roept Claude aan voor de classificatie en rekent de score met de vaste regels; de app rekent dezelfde regels na. Dit kost Make-operaties en Claude-tokens.' : `Claude maakt de voorbereiding op basis van het klantprofiel en de leadbeoordeling. ${preview.destination.includes('Make') ? 'Dit loopt via Make en kost Make-tegoed.' : 'Dit kost Claude-tokens.'}`}</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {blocked.length > 0 && (
        <Alert tone="privacy" title={`Mogelijke persoonsgegevens gevonden bij ${blocked.length} lead(s)`}>
          <p>Deze leads worden niet verstuurd tot je ze controleert: {blocked.map((b) => b.company.bedrijfsnaam).join(', ')}.</p>
          <p className="mt-1">Pas de gegevens aan op de leadpagina, of bevestig dat de hieronder getoonde versie (met verwijderde gegevens) gebruikt mag worden.</p>
        </Alert>
      )}
      {!preview ? <Spinner /> : (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-brand-900">Dit wordt verstuurd{leads.length > 1 ? ` (voorbeeld: ${first.company.bedrijfsnaam})` : ''}</h3>
            <dl className="divide-y divide-slate-100 rounded border border-slate-200 text-sm">
              {Object.entries(preview.payload).map(([k, v]) => (
                <div key={k} className="grid grid-cols-3 gap-2 px-3 py-1.5"><dt className="text-slate-600">{KEY_LABEL[k] ?? k}</dt><dd className="col-span-2 break-words">{v}</dd></div>
              ))}
              {preview.context && Object.entries(preview.context).filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="grid grid-cols-3 gap-2 px-3 py-1.5"><dt className="text-slate-600">Beoordeling: {k.replace(/_/g, ' ')}</dt><dd className="col-span-2 break-words">{v}</dd></div>
              ))}
            </dl>
            {preview.findings.length > 0 && <p className="mt-2 text-xs text-amber-800">Gevonden en vervangen door een markering: {preview.findings.map((f) => `${f.type} in ${f.field}`).join(', ')}.</p>}
          </div>
          <div>
            <h3 className="mb-2 flex items-center gap-1 text-sm font-semibold text-brand-900"><Lock size={14} aria-hidden />Dit wordt nooit verstuurd</h3>
            <ul className="list-inside list-disc space-y-0.5 text-sm text-slate-700">{preview.neverSent.map((n) => <li key={n}>{n}</li>)}</ul>
            {purpose === 'leadbeoordeling' && (
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} className="mt-1" />
                <span>Ook opnieuw beoordelen als de gegevens niet zijn gewijzigd. <span className="text-slate-600">(Standaard uit: dat voorkomt dubbele AI-kosten.)</span></span>
              </label>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
