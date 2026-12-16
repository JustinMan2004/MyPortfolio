import { describe, it, expect } from 'vitest';
import { autoMap, validateRows, parseCsv, detectDelimiter, normalizeWebsite, cellToText, safeCell } from '../shared/importing';

const headers = ['Bedrijfsnaam', 'Land', 'Website', 'Opmerking', 'E-mail', 'Onbekende kolom'];

describe('import', () => {
  it('herkent kolommen automatisch en negeert onbekende', () => {
    const m = autoMap(headers);
    expect(m).toMatchObject({ Bedrijfsnaam: 'bedrijfsnaam', Land: 'land', Website: 'website', Opmerking: 'opmerking', 'E-mail': 'email', 'Onbekende kolom': 'negeren' });
  });
  it('valideert lege regels, ontbrekende naam, ongeldige website, dubbelen en persoonsgegevens', () => {
    const rows = [
      ['Alfa Foods B.V.', 'Nederland', 'https://www.alfa.example/', 'Groothandel', '', 'x'],
      ['', '', '', '', '', ''],
      ['', 'België', '', 'Geen naam', '', ''],
      ['Beta', 'Duitsland', 'geen website!', '', '', ''],
      ['ALFA FOODS BV', 'Nederland', '', '', '', ''],
      ['Gamma', 'Spanje', '', 'Contactpersoon: Piet Voorbeeld', 'piet@gamma.example', ''],
      ['=HYPERLINK("http://kwaad.example")', 'Nederland', '', '', '', ''],
    ];
    const v = validateRows(rows, headers, autoMap(headers), [{ id: '1', bedrijfsnaam: 'Bestaand', land: 'Nederland', website: '' }]);
    const st = v.rows.map((r) => r.status);
    expect(st).toEqual(['waarschuwing', 'leeg', 'fout', 'waarschuwing', 'dubbel', 'waarschuwing', 'waarschuwing']);
    expect(v.rows[0].values.website).toBe('alfa.example');
    expect(v.rows[3].values.website).toBe('');
    expect(v.rows[5].warnings.join(' ')).toMatch(/persoonsgegevens/);
    expect(v.rows[6].values.bedrijfsnaam).not.toMatch(/^=/);
    expect(v.unmapped).toEqual(['Onbekende kolom']);
  });
  it('herkent dubbelen ten opzichte van bestaande leads (zelfde domein)', () => {
    const v = validateRows([['Andere naam', 'Nederland', 'bestaand.example', '', '', '']], headers, autoMap(headers), [{ id: '1', bedrijfsnaam: 'Bestaand', land: 'Nederland', website: 'https://bestaand.example' }]);
    expect(v.rows[0].status).toBe('dubbel');
  });
  it('CSV: scheidingsteken, aanhalingstekens, BOM en regeleinden', () => {
    const text = '﻿bedrijfsnaam;opmerking\r\n"Delta; B.V.";"Regel 1\nRegel 2 met ""quote"""\r\nEpsilon;\r\n';
    expect(detectDelimiter(text)).toBe(';');
    const rows = parseCsv(text);
    expect(rows[1]).toEqual(['Delta; B.V.', 'Regel 1\nRegel 2 met "quote"']);
    expect(rows[2]).toEqual(['Epsilon', '']);
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
  });
  it('websites normaliseren', () => {
    expect(normalizeWebsite('HTTPS://WWW.Voorbeeld.example/pad/')).toBe('voorbeeld.example/pad');
    expect(normalizeWebsite('niet een site')).toBeNull();
  });
  it('celwaarden: getallen, datums en formules', () => {
    expect(cellToText(42).text).toBe('42');
    expect(cellToText(new Date('2026-01-02')).text).toBe('2026-01-02');
    expect(cellToText('=1+1')).toEqual({ text: '1+1', formula: true });
    expect(cellToText('-5 vestigingen').formula).toBe(false);
    expect(safeCell('=SUM(A1)')).toBe("'=SUM(A1)");
  });
  it('maximaal 1000 rijen', () => {
    const rows = Array.from({ length: 1200 }, (_, i) => ['Bedrijf ' + i, 'Nederland', '', '', '', '']);
    expect(validateRows(rows, headers, autoMap(headers)).rows.length).toBe(1000);
  });
});
