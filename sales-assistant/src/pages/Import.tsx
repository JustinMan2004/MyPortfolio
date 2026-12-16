import { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, Download, ArrowRight, ArrowLeft, CheckCircle2, Lock, Send, AlertTriangle, Globe } from 'lucide-react';
import { api } from '../api';
import { go } from '../router';
import { useSession } from '../context';
import { usePolling } from '../hooks';
import type { LeadView } from '../types';
import { Alert, Button, Card, PageHeader, Spinner, useToast, cx, inputCls } from '../ui';
import { IMPORT_FIELDS, MAX_FILE_BYTES, MAX_ROWS, TEMPLATE_HEADERS, autoMap, parseCsv, type ImportField, type ValidatedRow, type RowStatus } from '../../shared/importing';

type Step = 1 | 2 | 3 | 4;
interface Parsed { name: string; headers: string[]; rows: unknown[][] }
interface Validation { rows: ValidatedRow[]; summary: Record<RowStatus, number>; unmapped: string[] }

const TEMPLATE_EXAMPLE = ['VB-1', 'Voorbeeld Groothandel B.V.', 'Foodservice-groothandel', 'Nederland', 'Groothandel', '5 vestigingen, 800 klanten', 'voorbeeld-groothandel.example', 'Levert vlees en kip aan horeca.', 'Beurs (fictief)', 'Fictieve contactpersoon', 'inkoop@voorbeeld-groothandel.example', '+31 20 000 0000', 'Interne notitie (gaat niet naar AI)'];

async function downloadTemplate(kind: 'xlsx' | 'csv') {
  if (kind === 'csv') {
    const esc = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    const csv = '﻿' + [TEMPLATE_HEADERS, TEMPLATE_EXAMPLE].map((r) => r.map(esc).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'sjabloon-leads.csv'; a.click(); URL.revokeObjectURL(a.href);
    return;
  }
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, TEMPLATE_EXAMPLE]), 'Leads');
  XLSX.writeFile(wb, 'sjabloon-leads.xlsx');
}

/** Leest het bestand in de browser. Formules worden niet uitgevoerd; alleen opgeslagen waarden worden gelezen. */
async function readFile(file: File): Promise<Parsed> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`Het bestand is te groot (${(file.size / 1048576).toFixed(1)} MB). Maximaal ${MAX_FILE_BYTES / 1048576} MB.`);
  if (file.size === 0) throw new Error('Het bestand is leeg.');
  const ext = file.name.toLowerCase().split('.').pop();
  let table: unknown[][];
  if (ext === 'csv' || ext === 'txt') {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buf);
    table = parseCsv(text);
  } else if (ext === 'xlsx' || ext === 'xls') {
    const XLSX = await import('xlsx');
    let wb;
    try { wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellFormula: false, cellHTML: false, cellDates: true, sheetRows: MAX_ROWS + 5 }); }
    catch { throw new Error('Het bestand kon niet worden gelezen. Het is mogelijk beschadigd of geen geldig Excel-bestand.'); }
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws) throw new Error('Het Excel-bestand bevat geen werkblad.');
    table = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }) as unknown[][];
  } else throw new Error('Kies een .xlsx- of .csv-bestand.');
  const start = table.findIndex((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim()));
  if (start < 0) throw new Error('Het bestand bevat geen gegevens.');
  const seen = new Map<string, number>();
  const headers = (table[start] as unknown[]).map((h, i) => {
    let name = String(h ?? '').trim() || `Kolom ${i + 1}`;
    const n = seen.get(name) ?? 0; seen.set(name, n + 1);
    if (n) name = `${name} (${n + 1})`;
    return name;
  });
  const rows = table.slice(start + 1).map((r) => headers.map((_, i) => (Array.isArray(r) ? r[i] ?? '' : '')));
  if (!rows.length) throw new Error('Het bestand bevat alleen een kopregel.');
  return { name: file.name, headers, rows: rows.slice(0, MAX_ROWS) };
}

const STATUS_STYLE: Record<RowStatus, string> = { geldig: 'text-accent-700', waarschuwing: 'text-amber-800', fout: 'text-red-700', leeg: 'text-slate-500', dubbel: 'text-violet-800' };

export default function ImportPage() {
  const toast = useToast();
  const [step, setStep] = useState<Step>(1);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [mapping, setMapping] = useState<Record<string, ImportField>>({});
  const [validation, setValidation] = useState<Validation | null>(null);
  const [includeDup, setIncludeDup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { config } = useSession();
  const [progress, setProgress] = useState<{ bezig: number; klaar: number; aandacht: number } | null>(null);
  const [result, setResult] = useState<{ created: number; createdIds: string[]; skipped: { rowNumber: number; reden: string }[] } | null>(null);
  const [filter, setFilter] = useState<RowStatus | ''>('');

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError(''); setBusy(true);
    try {
      const p = await readFile(f);
      setTruncated(p.rows.length >= MAX_ROWS);
      setParsed(p); setMapping(autoMap(p.headers)); setStep(2);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const validate = async () => {
    setBusy(true); setError('');
    try { setValidation(await api<Validation>('/import/validate', { method: 'POST', body: { headers: parsed!.headers, rows: parsed!.rows, mapping } })); setStep(3); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const commit = async () => {
    setBusy(true); setError('');
    try { setResult(await api('/import/commit', { method: 'POST', body: { headers: parsed!.headers, rows: parsed!.rows, mapping, includeDuplicates: includeDup } })); setStep(4); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const assessNow = async () => {
    try {
      const r = await api<{ queued: number; skipped: unknown[] }>('/assessments', { method: 'POST', body: { leadIds: result!.createdIds } });
      toast(`${r.queued} lead(s) verstuurd voor beoordeling${r.skipped.length ? `, ${r.skipped.length} wachten op controle` : ''}.`);
      go('leads');
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const researchNow = async () => {
    try {
      const r = await api<{ queued: number }>('/research/bulk', { method: 'POST', body: { leadIds: result!.createdIds } });
      toast(`Opzoeken gestart voor ${r.queued} lead(s).`); setProgress({ bezig: r.queued, klaar: 0, aandacht: 0 });
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const pollProgress = useCallback(async () => {
    if (!result) return;
    const ids = new Set(result.createdIds);
    const leads = (await api<LeadView[]>('/leads')).filter((l) => ids.has(l.id));
    setProgress({
      bezig: leads.filter((l) => l.research?.status === 'bezig').length,
      klaar: leads.filter((l) => l.research?.status === 'gevonden').length,
      aandacht: leads.filter((l) => l.research && ['meerdere', 'niet_gevonden', 'mislukt'].includes(l.research.status)).length,
    });
  }, [result]);
  usePolling(!!progress && progress.bezig > 0, pollProgress);

  const mapped = Object.values(mapping);
  const hasName = mapped.includes('bedrijfsnaam');
  const crmMapped = IMPORT_FIELDS.filter((f) => f.group === 'crm' && mapped.includes(f.field));
  const s = validation?.summary;
  const toImport = s ? s.geldig + s.waarschuwing + (includeDup ? s.dubbel : 0) : 0;

  return (
    <>
      <PageHeader title="Leads importeren" subtitle="Excel (.xlsx) of CSV. Je ziet eerst een controle en een voorbeeld; er wordt niets naar AI gestuurd tijdens het importeren." />
      <ol className="mb-5 flex flex-wrap gap-2 text-sm" aria-label="Stappen">
        {['Bestand kiezen', 'Kolommen koppelen', 'Controleren', 'Resultaat'].map((t, i) => (
          <li key={t} aria-current={step === i + 1 ? 'step' : undefined} className={cx('rounded-full border px-3 py-1', step === i + 1 ? 'border-brand-800 bg-brand-800 text-white' : step > i + 1 ? 'border-accent-600 text-accent-700' : 'border-slate-300 text-slate-600')}>{i + 1}. {t}</li>
        ))}
      </ol>
      {error && <div className="mb-4"><Alert tone="error" title="Er ging iets mis">{error}</Alert></div>}

      {step === 1 && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2" title="Bestand kiezen" icon={<Upload size={18} aria-hidden />}>
            <label htmlFor="file" className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-brand-100 bg-brand-50/50 p-10 text-center hover:border-brand-600"
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void onFile(e.dataTransfer.files[0]); }}>
              <FileSpreadsheet size={36} className="text-brand-700" aria-hidden />
              <span className="font-medium text-brand-900">Sleep een bestand hierheen of klik om te kiezen</span>
              <span className="text-sm text-slate-600">.xlsx of .csv · maximaal {MAX_FILE_BYTES / 1048576} MB en {MAX_ROWS} regels</span>
            </label>
            <input id="file" type="file" accept=".xlsx,.xls,.csv,text/csv" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
            {busy && <Spinner label="Bestand lezen…" />}
          </Card>
          <MakeRunCard />
          <Card title="Voorbeeldsjabloon">
            <p className="mb-3 text-sm text-slate-700">Gebruik het sjabloon met de juiste kolommen. De kolommen contactpersoon, e-mail, telefoon en notities komen alleen in het CRM.</p>
            <div className="flex flex-wrap gap-2">
              <Button icon={<Download size={16} aria-hidden />} onClick={() => downloadTemplate('xlsx')}>Excel-sjabloon</Button>
              <Button icon={<Download size={16} aria-hidden />} onClick={() => downloadTemplate('csv')}>CSV-sjabloon</Button>
            </div>
          </Card>
        </div>
      )}

      {step === 2 && parsed && (
        <Card title={`Kolommen koppelen – ${parsed.name}`}>
          <p className="mb-3 text-sm text-slate-700">{parsed.rows.length} regels gevonden. Controleer per kolom waar de gegevens naartoe gaan. Onbekende kolommen worden standaard genegeerd.</p>
          {truncated && <div className="mb-3"><Alert tone="warn">Alleen de eerste {MAX_ROWS} regels worden ingelezen.</Alert></div>}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500"><tr><th className="py-2 pr-3">Kolom in bestand</th><th className="py-2 pr-3">Voorbeeldwaarde</th><th className="py-2">Koppelen aan</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {parsed.headers.map((h, i) => {
                  const f = IMPORT_FIELDS.find((x) => x.field === mapping[h]);
                  return (
                    <tr key={h}>
                      <td className="py-2 pr-3 font-medium">{h}</td>
                      <td className="max-w-xs truncate py-2 pr-3 text-slate-600">{String(parsed.rows.find((r) => String(r[i] ?? '').trim())?.[i] ?? '')}</td>
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <select aria-label={`Koppeling voor ${h}`} value={mapping[h]} onChange={(e) => setMapping({ ...mapping, [h]: e.target.value as ImportField })} className={cx(inputCls, 'max-w-xs')}>
                            <option value="negeren">Negeren</option>
                            <optgroup label="Bedrijfsgegevens (kunnen na filtering naar AI)">{IMPORT_FIELDS.filter((x) => x.group !== 'crm').map((x) => <option key={x.field} value={x.field} disabled={x.field !== mapping[h] && mapped.includes(x.field)}>{x.label}</option>)}</optgroup>
                            <optgroup label="CRM (gaat nooit naar AI)">{IMPORT_FIELDS.filter((x) => x.group === 'crm').map((x) => <option key={x.field} value={x.field} disabled={x.field !== mapping[h] && mapped.includes(x.field)}>{x.label}</option>)}</optgroup>
                          </select>
                          {f?.group === 'crm' && <span className="inline-flex items-center gap-1 text-xs text-amber-800"><Lock size={12} aria-hidden />CRM</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!hasName && <div className="mt-3"><Alert tone="warn">Koppel minimaal één kolom aan Bedrijfsnaam.</Alert></div>}
          <div className="mt-4 flex justify-between gap-2">
            <Button icon={<ArrowLeft size={16} aria-hidden />} onClick={() => setStep(1)}>Ander bestand</Button>
            <Button variant="primary" icon={<ArrowRight size={16} aria-hidden />} disabled={!hasName} busy={busy} onClick={validate}>Controleren</Button>
          </div>
        </Card>
      )}

      {step === 3 && validation && s && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-5">
            {(['geldig', 'waarschuwing', 'dubbel', 'fout', 'leeg'] as RowStatus[]).map((k) => (
              <button type="button" key={k} onClick={() => setFilter(filter === k ? '' : k)} aria-pressed={filter === k} className={cx('rounded-lg border bg-white p-3 text-left', filter === k ? 'border-brand-700 ring-2 ring-brand-100' : 'border-slate-200')}>
                <p className={cx('text-2xl font-semibold', STATUS_STYLE[k])}>{s[k]}</p><p className="text-sm capitalize text-slate-700">{k === 'dubbel' ? 'dubbel' : k}</p>
              </button>
            ))}
          </div>
          <Card title="Wat gaat er straks naar AI?" icon={<Lock size={18} aria-hidden />}>
            <ul className="list-inside list-disc space-y-1 text-sm text-slate-700">
              <li>Importeren stuurt <strong>niets</strong> naar AI. Beoordelen doe je daarna zelf, per selectie.</li>
              <li>Heb je alleen namen (en land)? Na de import kun je openbare bedrijfsinformatie laten opzoeken; daarbij gaan alleen bedrijfsnaam, website en land naar Claude.</li>
              <li>Bij beoordelen gaan alleen bedrijfsgegevens mee: bedrijfsnaam, branche, land, type klant, omvang, website, opmerking (met omschrijving en assortiment) en bron.</li>
              <li>{crmMapped.length ? `CRM-kolommen (${crmMapped.map((c) => c.label.replace(' (CRM)', '')).join(', ')}) worden opgeslagen in het CRM en gaan nooit naar AI.` : 'Er zijn geen CRM-kolommen gekoppeld.'}</li>
              <li>Regels met mogelijke persoonsgegevens in bedrijfsvelden krijgen de status Controle nodig en gaan pas na jouw controle mee.</li>
              {validation.unmapped.length > 0 && <li>Genegeerde kolommen: {validation.unmapped.join(', ')}.</li>}
            </ul>
          </Card>
          <Card title="Voorbeeld en controle per regel">
            <div className="max-h-[28rem] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white text-left text-xs text-slate-500"><tr><th className="py-2 pr-2">Regel</th><th className="py-2 pr-2">Status</th><th className="py-2 pr-2">Bedrijfsnaam</th><th className="py-2 pr-2">Land</th><th className="py-2">Meldingen</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {validation.rows.filter((r) => !filter || r.status === filter).map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="py-1.5 pr-2 tabular-nums text-slate-500">{r.rowNumber}</td>
                      <td className={cx('py-1.5 pr-2 font-medium', STATUS_STYLE[r.status])}>{r.status}</td>
                      <td className="py-1.5 pr-2">{r.values.bedrijfsnaam || <span className="italic text-slate-400">leeg</span>}</td>
                      <td className="py-1.5 pr-2">{r.values.land}</td>
                      <td className="py-1.5 text-xs">
                        {r.errors.map((e) => <p key={e} className="text-red-700">{e}</p>)}
                        {r.duplicateOf && <p className="text-violet-800">Mogelijk dubbel met "{r.duplicateOf}".</p>}
                        {r.warnings.map((w) => <p key={w} className="text-amber-800">{w}</p>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          {s.dubbel > 0 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeDup} onChange={(e) => setIncludeDup(e.target.checked)} />Mogelijke dubbelen toch importeren ({s.dubbel})</label>}
          {s.fout > 0 && <Alert tone="warn">{s.fout} regel(s) met fouten worden overgeslagen. De geldige regels worden wel geïmporteerd.</Alert>}
          <div className="flex justify-between gap-2">
            <Button icon={<ArrowLeft size={16} aria-hidden />} onClick={() => setStep(2)}>Koppeling aanpassen</Button>
            <Button variant="primary" icon={<CheckCircle2 size={16} aria-hidden />} disabled={toImport === 0} busy={busy} onClick={commit}>{toImport} lead(s) importeren</Button>
          </div>
        </div>
      )}

      {step === 4 && result && (
        <Card title="Import afgerond" icon={<CheckCircle2 size={18} className="text-accent-700" aria-hidden />}>
          <p className="text-sm"><strong>{result.created}</strong> lead(s) geïmporteerd, <strong>{result.skipped.length}</strong> overgeslagen.</p>
          {result.skipped.length > 0 && (
            <details className="mt-2 text-sm"><summary className="cursor-pointer text-brand-700"><AlertTriangle size={14} className="mr-1 inline" aria-hidden />Overgeslagen regels bekijken</summary>
              <ul className="mt-2 list-inside list-disc">{result.skipped.map((x) => <li key={x.rowNumber}>Regel {x.rowNumber}: {x.reden}</li>)}</ul>
            </details>
          )}
          {progress && (
            <div className="mt-3 rounded border border-slate-200 p-3 text-sm" aria-live="polite">
              <p className="font-medium">Bedrijfsinformatie opzoeken</p>
              <div className="mt-1 h-2 w-full overflow-hidden rounded bg-slate-100"><div className="h-2 bg-brand-600" style={{ width: `${Math.round(((progress.klaar + progress.aandacht) / Math.max(1, progress.klaar + progress.aandacht + progress.bezig)) * 100)}%` }} /></div>
              <p className="mt-1 text-slate-700">{progress.klaar} gevonden · {progress.aandacht} vragen aandacht (meerdere bedrijven of onvoldoende informatie) · {progress.bezig} bezig</p>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => go('leads')}>Naar leadoverzicht</Button>
            {result.created > 0 && config.claudeConfigured && <Button icon={<Globe size={16} aria-hidden />} disabled={!!progress && progress.bezig > 0} onClick={researchNow}>Bedrijfsinformatie opzoeken</Button>}
            {result.created > 0 && config.makeConfigured && <Button variant="primary" icon={<Send size={16} aria-hidden />} disabled={!!progress && progress.bezig > 0} onClick={assessNow}>Geïmporteerde leads laten beoordelen</Button>}
            {result.created > 0 && !config.makeConfigured && <span className="self-center text-xs text-slate-600">Beoordelen kan zodra de Make-koppeling is ingesteld.</span>}
            <Button variant="ghost" onClick={() => { setStep(1); setParsed(null); setValidation(null); setResult(null); setProgress(null); }}>Nog een bestand</Button>
          </div>
        </Card>
      )}
    </>
  );
}

/** Laadt de 20 leads uit de Make-run van 2 december 2026, met de beoordeling die Make toen gaf. */
function MakeRunCard() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await api<{ created: number; skipped: unknown[] }>('/import/make-run', { method: 'POST' });
      toast(`${r.created} lead(s) met beoordeling ingeladen` + (r.skipped.length ? `, ${r.skipped.length} stonden er al.` : '.'));
      go('leads');
    } catch (e: any) { toast(e?.message ?? 'Inladen mislukt.', 'error'); } finally { setBusy(false); }
  };
  return (
    <Card title="Leads uit de leadbeoordelaar (Make)" icon={<Send size={18} aria-hidden />}>
      <p className="mb-3 text-sm text-slate-700">De 20 leads die de leadbeoordelaar in Make op 2 december 2026 heeft beoordeeld, met bedrijfsgegevens, score, label en onderbouwing. Er gaat niets naar AI.</p>
      <Button variant="primary" icon={<Download size={16} aria-hidden />} onClick={() => void run()} disabled={busy}>{busy ? 'Bezig…' : '20 leads inladen'}</Button>
    </Card>
  );
}
