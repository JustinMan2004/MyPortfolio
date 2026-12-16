import { describe, it, expect } from 'vitest';
import { buildAiPayload, scanText, redactText, ALLOWLIST, NEVER_TO_AI } from '../shared/privacy';
import { EMPTY_COMPANY, type CompanyFields } from '../shared/types';

const company = (o: Partial<CompanyFields> = {}): CompanyFields => ({ ...EMPTY_COMPANY, bedrijfsnaam: 'Voorbeeld B.V.', branche: 'Groothandel', land: 'Nederland', typeKlant: 'Groothandel', omvang: '5 vestigingen', website: 'voorbeeld.example', opmerking: '', bron: 'Beurs', ...o });

describe('privacyfilter', () => {
  it('P1 allowlist bevat geen CRM-velden', () => {
    for (const purpose of Object.keys(ALLOWLIST) as (keyof typeof ALLOWLIST)[]) {
      const fields = ALLOWLIST[purpose].map((a) => a.field as string);
      for (const f of NEVER_TO_AI) expect(fields).not.toContain(f);
    }
  });
  it('P2 payload bevat alleen allowlist-sleutels, ook als er extra velden zijn', () => {
    const c = { ...company(), email: 'x@y.nl', contactpersoon: 'Jan' } as any;
    const p = buildAiPayload('leadbeoordeling', c, false);
    expect(Object.keys(p.payload).sort()).toEqual(['bedrijfsnaam', 'branche', 'bron', 'land', 'omvang', 'opmerking', 'type_klant', 'website']);
    expect(JSON.stringify(p.payload)).not.toContain('x@y.nl');
  });
  it('P3 e-mail, telefoon, IBAN en naam in vrije tekst worden gevonden', () => {
    const t = 'Contactpersoon: Anna de Vries, 06-12345678, anna@voorbeeld.example, NL91ABNA0417164300';
    const types = scanText(t).map((f) => f.type);
    expect(types).toEqual(expect.arrayContaining(['e-mailadres', 'telefoonnummer', 'iban', 'persoonsaanduiding']));
  });
  it('P4 bij vondsten is verzenden niet toegestaan zonder bevestiging', () => {
    const p = buildAiPayload('leadbeoordeling', company({ opmerking: 'Bel dhr. Jansen' }), false);
    expect(p.allowed).toBe(false);
  });
  it('P5 ook na bevestiging worden de gevonden gegevens vervangen', () => {
    const p = buildAiPayload('leadbeoordeling', company({ opmerking: 'mail info@voorbeeld.example of bel +31 20 123 4567' }), true);
    expect(p.allowed).toBe(true);
    expect(p.payload.opmerking).not.toMatch(/@|4567/);
    expect(p.redactions).toBe(2);
  });
  it('P6 aantallen en jaartallen worden niet als telefoonnummer gezien', () => {
    expect(scanText('1.603 winkels sinds 1998, 2.400 klanten')).toEqual([]);
  });
  it('P7 LinkedIn-profiel als website wordt gemarkeerd', () => {
    expect(scanText('linkedin.com/in/iemand-voorbeeld')[0].type).toBe('persoonlijk profiel');
  });
  it('P8 redactie laat gewone tekst intact', () => {
    expect(redactText('Groothandel met 5 vestigingen').text).toBe('Groothandel met 5 vestigingen');
  });
  it('P9 lege velden worden "Onbekend" en lange tekst wordt ingekort', () => {
    const p = buildAiPayload('leadbeoordeling', company({ opmerking: 'a'.repeat(5000), branche: '' }), false);
    expect(p.payload.opmerking.length).toBe(2500);
    expect(p.payload.branche).toBe('Onbekend');
  });
});
