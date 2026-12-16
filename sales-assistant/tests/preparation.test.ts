import { describe, it, expect } from 'vitest';
import { checkPrep, buildPrepPrompt, vragenUitOntbrekend } from '../server/preparation';
import { parseJsonFromText } from '../server/claude';

const catalog = [
  { artikelnummer: '10000001', naam: 'Testartikel kipfilet (fictief)', groep: 'Test', maat: '1 kg' },
  { artikelnummer: '10000002', naam: 'Testartikel kipdij (fictief)', groep: 'Test', maat: '1 kg' },
];

describe('gespreksvoorbereiding: bestaande controles', () => {
  it('G1 alleen artikelnummers uit de catalogus; verzonnen producten worden genegeerd', () => {
    const c = checkPrep({ doel: 'x', producten: [{ artikelnummer: '10000001', reden: 'past' }, { artikelnummer: '99999999', reden: 'verzonnen' }, { artikelnummer: '10000001' }] }, { knock_out: 'nee' }, catalog);
    expect(c.producten.map((p) => p.artikelnummer)).toEqual(['10000001']);
    expect(c.producten[0].naam).toBe('Testartikel kipfilet (fictief)');
    expect(c.genegeerd).toBe(2);
  });
  it('G2 geen productadvies bij knock-out', () => {
    expect(checkPrep({ producten: [{ artikelnummer: '10000001' }] }, { knock_out: 'ja' }, catalog).producten).toEqual([]);
  });
  it('G3 maximaal 3 openingsvragen', () => {
    const c = checkPrep({ openingsvragen: [1, 2, 3, 4, 5].map((i) => ({ vraag: 'v' + i })) }, {}, catalog);
    expect(c.openingsvragen.length).toBe(3);
  });
  it('G4 navraagvragen uit ontbrekende informatie (zoals in het prototype)', () => {
    expect(vragenUitOntbrekend('omvang (aantal locaties of klanten), website')).toEqual([
      'Hoeveel vestigingen of locaties hebben jullie, en hoeveel klanten bedienen jullie ongeveer?',
      'Waar kan ik meer informatie over jullie bedrijf en assortiment vinden?',
    ]);
    expect(vragenUitOntbrekend('Geen')).toEqual([]);
  });
  it('G5 prompt bevat de bestaande regels en geen productlijst zonder catalogus', () => {
    const p = buildPrepPrompt({ bedrijfsnaam: 'X' }, {}, []);
    expect(p).toContain('Verzin niets');
    expect(p).toContain('Geef GEEN artikelen');
    expect(buildPrepPrompt({ bedrijfsnaam: 'X' }, {}, catalog)).toContain('10000001 | Testartikel kipfilet');
  });
  it('G6 JSON uit een antwoord met codeblok halen', () => {
    expect(parseJsonFromText('```json\n{"doel":"a"}\n```')).toEqual({ doel: 'a' });
    expect(() => parseJsonFromText('geen json')).toThrow();
  });
});
