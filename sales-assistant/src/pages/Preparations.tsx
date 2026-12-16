import { useState } from 'react';
import { ArrowLeft, Copy, Download, MessagesSquare, Pencil, Printer, Save, Trash2, Plus, X } from 'lucide-react';
import { api } from '../api';
import { useApi, fmtDateTime } from '../hooks';
import { go } from '../router';
import { Alert, Button, Card, EmptyState, PageHeader, Spinner, inputCls, useToast } from '../ui';
import type { Preparation, PrepContent } from '../../shared/types';

type PrepWithName = Preparation & { bedrijfsnaam: string };

export default function Preparations({ id }: { id?: string }) {
  return id ? <PrepView key={id} id={id} /> : <PrepList />;
}

function PrepList() {
  const { data, loading, error } = useApi<PrepWithName[]>('/preparations');
  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  return (
    <>
      <PageHeader title="Gespreksvoorbereiding" subtitle="Bewaarde voorbereidingen. Een nieuwe maak je vanuit het leadoverzicht (knop Voorbereiden) of de leadpagina." />
      {!data!.length ? (
        <EmptyState icon={<MessagesSquare size={40} aria-hidden />} title="Nog geen voorbereidingen" action={<Button variant="primary" onClick={() => go('leads')}>Naar leads</Button>}>Kies een lead en klik op Voorbereiden.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th className="px-3 py-2">Bedrijf</th><th className="px-3 py-2">Gemaakt</th><th className="px-3 py-2">Laatst gewijzigd</th><th className="px-3 py-2">Soort</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data!.map((p) => (
                <tr key={p.id} className="hover:bg-brand-50/50">
                  <td className="px-3 py-2"><a className="font-medium text-brand-800 hover:underline" href={`#/voorbereiding/${p.id}`}>{p.bedrijfsnaam || '(lead verwijderd)'}</a></td>
                  <td className="px-3 py-2">{fmtDateTime(p.createdAt)}</td>
                  <td className="px-3 py-2">{fmtDateTime(p.updatedAt)}{p.editedContent && ' (bewerkt)'}</td>
                  <td className="px-3 py-2">{p.mode === 'simulatie' ? <span className="text-xs text-violet-800">Oude simulatie (geen AI)</span> : 'Claude'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const fill = (c: PrepContent): PrepContent => ({ ...c, samenvatting: c.samenvatting ?? '', waaromInteressant: c.waaromInteressant ?? '', analyseBeoordeling: c.analyseBeoordeling ?? '', klantbehoeften: arr(c.klantbehoeften), productgroepen: arr(c.productgroepen), kansen: arr(c.kansen), verdiepend: arr(c.verdiepend), vervolgstappen: arr(c.vervolgstappen) });

function toText(name: string, c: PrepContent): string {
  const L = [`Gespreksvoorbereiding – ${name}`, ''];
  const block = (t: string, v: string) => { if (v) L.push(t, v, ''); };
  const list = (t: string, v: string[]) => { if (v.length) { L.push(t); v.forEach((x) => L.push('- ' + x)); L.push(''); } };
  block('BEDRIJFSSAMENVATTING', c.samenvatting); block('WAAROM INTERESSANT (OF NIET)', c.waaromInteressant); block('ANALYSE LEADBEOORDELING', c.analyseBeoordeling);
  list('MOGELIJKE KLANTBEHOEFTEN', c.klantbehoeften); list('RELEVANTE PRODUCTGROEPEN JAN ZANDBERGEN', c.productgroepen); list('KANSEN', c.kansen);
  L.push('DOEL', c.doel || 'Onbekend', '', 'OPENINGSVRAGEN');
  c.openingsvragen.forEach((q, i) => L.push(`${i + 1}. ${q.vraag}${q.waarom ? ` (waarom: ${q.waarom})` : ''}`));
  if (!c.openingsvragen.length) L.push('Onbekend');
  L.push(''); list('VERDIEPENDE VRAGEN', c.verdiepend);
  L.push('NOG NAVRAGEN'); c.navragen.forEach((q) => L.push(`[ ] ${q}`)); if (!c.navragen.length) L.push('Niets belangrijks');
  L.push('', 'VERWACHTE BEZWAREN'); c.bezwaren.forEach((b) => L.push(`- "${b.bezwaar}" – ${b.antwoord}`)); if (!c.bezwaren.length) L.push('Onbekend');
  L.push(''); list('VOORGESTELDE VERVOLGSTAPPEN', c.vervolgstappen);
  L.push('PRODUCTADVIES'); c.producten.forEach((p) => L.push(`- ${p.naam} (art. ${p.artikelnummer}): ${p.reden}${p.vraag ? ' Vraag: ' + p.vraag : ''}`)); if (!c.producten.length) L.push('Geen');
  L.push('', 'AI-inschattingen: altijd zelf controleren. Geen prijzen, levertijden of certificeringen toezeggen.');
  return L.join('\n');
}

function PrepView({ id }: { id: string }) {
  const toast = useToast();
  const { data, loading, error, setData } = useApi<PrepWithName[]>('/preparations');
  const [edit, setEdit] = useState<PrepContent | null>(null);
  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const p = data!.find((x) => x.id === id);
  if (!p) return <Alert tone="error">Voorbereiding niet gevonden (mogelijk verwijderd of bewaartermijn verstreken).</Alert>;
  const c = fill(p.editedContent ?? p.content);
  const sim = p.mode === 'simulatie';

  const save = async () => {
    const clean = { ...edit!, klantbehoeften: edit!.klantbehoeften.map((x) => x.trim()).filter(Boolean), kansen: edit!.kansen.map((x) => x.trim()).filter(Boolean), verdiepend: edit!.verdiepend.map((x) => x.trim()).filter(Boolean), vervolgstappen: edit!.vervolgstappen.map((x) => x.trim()).filter(Boolean) };
    const u = await api<Preparation>('/preparations/' + id, { method: 'PATCH', body: { content: clean } });
    setData(data!.map((x) => (x.id === id ? { ...x, ...u } : x))); setEdit(null); toast('Voorbereiding opgeslagen.');
  };
  const remove = async () => { await api('/preparations/' + id, { method: 'DELETE' }); toast('Voorbereiding verwijderd.'); go('leads/' + p.leadId); };
  const copy = async () => { await navigator.clipboard.writeText(toText(p.bedrijfsnaam, c)); toast('Gekopieerd naar het klembord.'); };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([toText(p.bedrijfsnaam, c)], { type: 'text/plain;charset=utf-8' }));
    a.download = `gespreksvoorbereiding-${p.bedrijfsnaam.replace(/[^\w-]+/g, '-').toLowerCase()}.txt`; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5">
      <a href={`#/leads/${p.leadId}`} className="no-print inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft size={16} aria-hidden />Terug naar de lead</a>
      <PageHeader title={`Gespreksvoorbereiding: ${p.bedrijfsnaam}`} subtitle={<span className="flex flex-wrap items-center gap-2">Gemaakt {fmtDateTime(p.createdAt)}{p.editedContent && ` · bewerkt ${fmtDateTime(p.updatedAt)}`}{p.model && ` · ${p.model}`}</span>}
        actions={<span className="no-print flex flex-wrap gap-2">
          {!edit && <Button icon={<Pencil size={16} aria-hidden />} onClick={() => setEdit(structuredClone(c))}>Bewerken</Button>}
          <Button icon={<Copy size={16} aria-hidden />} onClick={copy}>Kopiëren</Button>
          <Button icon={<Download size={16} aria-hidden />} onClick={download}>Downloaden</Button>
          <Button icon={<Printer size={16} aria-hidden />} onClick={() => window.print()}>Afdrukken / PDF</Button>
          <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={remove} aria-label="Verwijderen" />
        </span>} />
      <Alert tone={sim ? 'info' : 'warn'} title={sim ? 'Simulatie' : 'AI-inschatting'}>{sim ? 'Deze voorbereiding komt uit een oude versie en is gemaakt met vaste sjabloonteksten, zonder AI. Maak een nieuwe voorbereiding met Claude.' : 'Gemaakt door Claude op basis van uitsluitend de getoonde bedrijfsgegevens en beoordeling. Controleer alles zelf; doe geen toezeggingen over prijs, levertijd of certificering.'}</Alert>

      {edit ? <Editor value={edit} onChange={setEdit} onCancel={() => setEdit(null)} onSave={save} /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {(c.samenvatting || c.waaromInteressant) && <Card tone="ai" title="Bedrijfssamenvatting en waarom (niet) interessant" className="lg:col-span-2">
            {c.samenvatting && <p className="text-sm">{c.samenvatting}</p>}
            {c.waaromInteressant && <p className="mt-2 text-sm"><strong>Waarom interessant (of niet): </strong>{c.waaromInteressant}</p>}
          </Card>}
          {c.analyseBeoordeling && <Card tone="rules" title="Analyse van de leadbeoordeling"><p className="text-sm">{c.analyseBeoordeling}</p></Card>}
          {(c.klantbehoeften.length > 0 || c.productgroepen.length > 0) && <Card tone="ai" title="Klantbehoeften en productgroepen">
            {c.klantbehoeften.length > 0 && <><h3 className="text-xs font-medium text-slate-500">Mogelijke klantbehoeften</h3><ul className="mb-2 list-inside list-disc text-sm">{c.klantbehoeften.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
            {c.productgroepen.length > 0 && <><h3 className="text-xs font-medium text-slate-500">Relevante productgroepen Jan Zandbergen</h3><ul className="list-inside list-disc text-sm">{c.productgroepen.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
          </Card>}
          {c.kansen.length > 0 && <Card tone="ai" title="Kansen"><ul className="list-inside list-disc text-sm">{c.kansen.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>}
          <Card tone="ai" title="Doel van het gesprek"><p className="text-sm">{c.doel || <em className="text-slate-500">Onbekend</em>}</p></Card>
          <Card tone="source" title="Nog navragen (uit ontbrekende informatie)"><p className="mb-2 text-xs text-slate-600">Afgeleid uit de beoordeling, niet door AI bedacht.</p>
            {c.navragen.length ? <ul className="space-y-1 text-sm">{c.navragen.map((q) => <li key={q}>☐ {q}</li>)}</ul> : <p className="text-sm text-slate-600">Er ontbreekt geen belangrijke informatie volgens de beoordeling.</p>}</Card>
          <Card tone="ai" title="Openingsvragen">
            {c.openingsvragen.length ? <ol className="list-inside list-decimal space-y-2 text-sm">{c.openingsvragen.map((q, i) => <li key={i}>{q.vraag}{q.waarom && <p className="ml-5 text-xs text-slate-600">Waarom: {q.waarom}</p>}</li>)}</ol> : <p className="text-sm italic text-slate-500">Onbekend</p>}
          </Card>
          {c.verdiepend.length > 0 && <Card tone="ai" title="Verdiepende vragen"><ol className="list-inside list-decimal space-y-1 text-sm">{c.verdiepend.map((x, i) => <li key={i}>{x}</li>)}</ol></Card>}
          <Card tone="ai" title="Verwachte bezwaren en mogelijke reactie">
            {c.bezwaren.length ? <dl className="space-y-2 text-sm">{c.bezwaren.map((b, i) => <div key={i}><dt className="font-medium">“{b.bezwaar}”</dt><dd className="text-slate-700">{b.antwoord}</dd></div>)}</dl> : <p className="text-sm italic text-slate-500">Onbekend</p>}
          </Card>
          {c.vervolgstappen.length > 0 && <Card tone="ai" title="Voorgestelde vervolgstappen"><ul className="list-inside list-disc text-sm">{c.vervolgstappen.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>}
          <Card tone="ai" title="Productadvies (alleen uit de catalogus)" className="lg:col-span-2">
            {c.producten.length ? <ul className="space-y-2 text-sm">{c.producten.map((x) => <li key={x.artikelnummer}><strong>{x.naam}</strong> <span className="text-slate-500">art. {x.artikelnummer}</span><p>{x.reden}</p>{x.vraag && <p className="text-xs text-slate-600">Vraag aan de klant: {x.vraag}</p>}</li>)}</ul>
              : <p className="text-sm text-slate-600">Geen productadvies. Dit gebeurt bij een knock-out, of als er geen productcatalogus is geladen: de app verzint geen producten.</p>}
            {c.genegeerd > 0 && <p className="mt-2 text-xs text-slate-600">{c.genegeerd} voorstel(len) genegeerd omdat het artikelnummer niet in de catalogus staat.</p>}
          </Card>
        </div>
      )}
      <details className="no-print text-sm"><summary className="cursor-pointer text-brand-700">Welke gegevens zijn gebruikt?</summary>
        {Object.keys(p.sentPayload).length ? <dl className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(p.sentPayload).map(([k, v]) => <div key={k}><dt className="inline text-slate-500">{k.replace(/_/g, ' ')}: </dt><dd className="inline">{v}</dd></div>)}</dl> : <p>Niet meer beschikbaar.</p>}
        <p className="mt-2 text-xs text-slate-600">CRM-gegevens (contactpersoon, e-mail, telefoon, notities) zijn niet gebruikt.</p>
      </details>
    </div>
  );
}

function Editor({ value: c, onChange, onCancel, onSave }: { value: PrepContent; onChange: (c: PrepContent) => void; onCancel: () => void; onSave: () => void }) {
  const set = (patch: Partial<PrepContent>) => onChange({ ...c, ...patch });
  return (
    <Card title="Bewerken">
      <div className="space-y-4">
        <div><label htmlFor="ed-sam" className="text-sm font-medium">Bedrijfssamenvatting</label><textarea id="ed-sam" rows={3} className={inputCls} value={c.samenvatting} onChange={(e) => set({ samenvatting: e.target.value })} /></div>
        <div><label htmlFor="ed-waarom" className="text-sm font-medium">Waarom interessant (of niet)</label><textarea id="ed-waarom" rows={2} className={inputCls} value={c.waaromInteressant} onChange={(e) => set({ waaromInteressant: e.target.value })} /></div>
        {(['klantbehoeften', 'kansen', 'verdiepend', 'vervolgstappen'] as const).map((k) => (
          <div key={k}><label htmlFor={'ed-' + k} className="text-sm font-medium">{{ klantbehoeften: 'Klantbehoeften', kansen: 'Kansen', verdiepend: 'Verdiepende vragen', vervolgstappen: 'Vervolgstappen' }[k]} (één per regel)</label>
            <textarea id={'ed-' + k} rows={3} className={inputCls} value={c[k].join('\n')} onChange={(e) => set({ [k]: e.target.value.split('\n') } as Partial<PrepContent>)} /></div>
        ))}
        <div><label htmlFor="ed-doel" className="text-sm font-medium">Doel</label><textarea id="ed-doel" rows={2} className={inputCls} value={c.doel} onChange={(e) => set({ doel: e.target.value })} /></div>
        <fieldset className="space-y-2"><legend className="text-sm font-medium">Openingsvragen</legend>
          {c.openingsvragen.map((q, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label={`Vraag ${i + 1}`} className={inputCls} value={q.vraag} onChange={(e) => set({ openingsvragen: c.openingsvragen.map((x, j) => (j === i ? { ...x, vraag: e.target.value } : x)) })} />
              <input aria-label={`Waarom vraag ${i + 1}`} className={inputCls} value={q.waarom} placeholder="Waarom" onChange={(e) => set({ openingsvragen: c.openingsvragen.map((x, j) => (j === i ? { ...x, waarom: e.target.value } : x)) })} />
              <Button variant="ghost" aria-label="Verwijderen" icon={<X size={16} aria-hidden />} onClick={() => set({ openingsvragen: c.openingsvragen.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <Button variant="ghost" icon={<Plus size={14} aria-hidden />} onClick={() => set({ openingsvragen: [...c.openingsvragen, { vraag: '', waarom: '' }] })}>Vraag toevoegen</Button>
        </fieldset>
        <fieldset className="space-y-2"><legend className="text-sm font-medium">Bezwaren</legend>
          {c.bezwaren.map((b, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label={`Bezwaar ${i + 1}`} className={inputCls} value={b.bezwaar} onChange={(e) => set({ bezwaren: c.bezwaren.map((x, j) => (j === i ? { ...x, bezwaar: e.target.value } : x)) })} />
              <input aria-label={`Antwoord ${i + 1}`} className={inputCls} value={b.antwoord} onChange={(e) => set({ bezwaren: c.bezwaren.map((x, j) => (j === i ? { ...x, antwoord: e.target.value } : x)) })} />
              <Button variant="ghost" aria-label="Verwijderen" icon={<X size={16} aria-hidden />} onClick={() => set({ bezwaren: c.bezwaren.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <Button variant="ghost" icon={<Plus size={14} aria-hidden />} onClick={() => set({ bezwaren: [...c.bezwaren, { bezwaar: '', antwoord: '' }] })}>Bezwaar toevoegen</Button>
        </fieldset>
        <p className="text-xs text-slate-600">Productadvies kan niet handmatig worden aangevuld: alleen artikelen uit de catalogus zijn toegestaan.</p>
        <div className="flex gap-2"><Button onClick={onCancel}>Annuleren</Button><Button variant="primary" icon={<Save size={16} aria-hidden />} onClick={onSave}>Opslaan</Button></div>
      </div>
    </Card>
  );
}
