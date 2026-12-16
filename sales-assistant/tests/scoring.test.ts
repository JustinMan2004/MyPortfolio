import { describe, it, expect } from 'vitest';
import { applyRules, parseAantal, landPunten, normalizeClassification, AANBEVELING } from '../shared/scoring';
import type { Classification } from '../shared/types';

const cl = (o: Partial<Classification>): Classification => ({
  bedrijfstype: 'onbekend', knock_out: 'nee', knock_out_reden: '', aantal_locaties: 'Onbekend', aantal_klanten: 'Onbekend',
  vlees_of_kip_genoemd: 'nee', inkoopaanwijzing: 'nee', inkoopaanwijzing_tekst: '', onderbouwing: '', bronnen: '', zekerheid: 'hoog', ontbrekende_informatie: 'Geen', ...o,
});

describe('vaste scoringsregels (gelijk aan Make-scenario sprint 6)', () => {
  it('groothandel met alles positief = 100, WARM, OK', () => {
    const r = applyRules(cl({ bedrijfstype: 'groothandel', aantal_locaties: 6, aantal_klanten: '2400', vlees_of_kip_genoemd: 'ja', inkoopaanwijzing: 'ja' }), 'Nederland');
    expect(r.score).toBe(100);
    expect(r.label).toBe('WARM');
    expect(r.status).toBe('OK');
    expect(r.subscores).toEqual({ sectorfit: 25, typeAfnemer: 20, schaal: 20, assortiment: 15, land: 10, inkoop: 10 });
    expect(r.aanbeveling).toBe(AANBEVELING.warm);
  });
  it('los restaurant = 49, KOUD', () => {
    const r = applyRules(cl({ bedrijfstype: 'horeca_los', aantal_locaties: '1' }), 'Nederland');
    expect(r.score).toBe(49);
    expect(r.label).toBe('KOUD');
    expect(r.aanbeveling).toBe(AANBEVELING.koud);
  });
  it('nonfood is altijd knock-out: score 0, KOUD, OK', () => {
    const r = applyRules(cl({ bedrijfstype: 'nonfood', aantal_locaties: 50, vlees_of_kip_genoemd: 'ja' }), 'Nederland');
    expect(r).toMatchObject({ score: 0, label: 'KOUD', status: 'OK', knockOut: true, aanbeveling: AANBEVELING.knockOut });
  });
  it('knock_out "ja" van Claude geeft knock-out, ook bij een foodtype', () => {
    expect(applyRules(cl({ bedrijfstype: 'groothandel', knock_out: 'ja' }), 'Nederland').knockOut).toBe(true);
  });
  it('alles onbekend = 10, KOUD, AANVULLEN', () => {
    const r = applyRules(cl({}), 'Duitsland');
    expect(r).toMatchObject({ score: 10, label: 'KOUD', status: 'AANVULLEN', kernOntbrekend: 3 });
  });
  it('horecaketen zonder omvang = 65, TWIJFEL, AANVULLEN', () => {
    const r = applyRules(cl({ bedrijfstype: 'horeca_keten', vlees_of_kip_genoemd: 'ja' }), 'Zwitserland');
    expect(r).toMatchObject({ score: 65, label: 'TWIJFEL', status: 'AANVULLEN', aanbeveling: AANBEVELING.twijfelAanvullen });
  });
  it('75+ maar schaal = 3 punten geeft TWIJFEL', () => {
    const r = applyRules(cl({ bedrijfstype: 'groothandel', aantal_locaties: 1, vlees_of_kip_genoemd: 'ja', inkoopaanwijzing: 'ja' }), 'Nederland');
    expect(r).toMatchObject({ score: 83, label: 'TWIJFEL', status: 'OK', aanbeveling: AANBEVELING.twijfel });
  });
  it('75+ met ontbrekende kerngegevens geeft TWIJFEL + AANVULLEN', () => {
    const r = applyRules(cl({ bedrijfstype: 'groothandel', vlees_of_kip_genoemd: 'ja', inkoopaanwijzing: 'ja' }), 'Nederland');
    expect(r).toMatchObject({ score: 80, label: 'TWIJFEL', status: 'AANVULLEN' });
  });
  it('precies 75 zonder ontbrekende gegevens is WARM', () => {
    const r = applyRules(cl({ bedrijfstype: 'retail_keten', aantal_locaties: 42, vlees_of_kip_genoemd: 'ja' }), 'België');
    expect(r).toMatchObject({ score: 75, label: 'WARM' });
  });
  it('grens 50 is TWIJFEL, 49 is KOUD', () => {
    // voedingsindustrie 15 + 10 + 3 (1 locatie) + 10 + 10 (NL) + 0 = 48 -> KOUD; met 60 klanten: 15+10+8+10+10 = 53 -> TWIJFEL
    expect(applyRules(cl({ bedrijfstype: 'voedingsindustrie', aantal_locaties: 1 }), 'Nederland').label).toBe('KOUD');
    expect(applyRules(cl({ bedrijfstype: 'voedingsindustrie', aantal_locaties: 1, aantal_klanten: 60 }), 'Nederland')).toMatchObject({ score: 53, label: 'TWIJFEL' });
  });
  it('klantengrenzen: 1000 = 14, 1001 = 20', () => {
    expect(applyRules(cl({ bedrijfstype: 'groothandel', aantal_klanten: 1000 }), 'Nederland').subscores.schaal).toBe(14);
    expect(applyRules(cl({ bedrijfstype: 'groothandel', aantal_klanten: 1001 }), 'Nederland').subscores.schaal).toBe(20);
  });
  it('landpunten', () => {
    expect(landPunten('')).toBe(-1);
    expect(landPunten('Nederland')).toBe(10);
    expect(landPunten(' verenigd koninkrijk ')).toBe(5);
    expect(landPunten('Marokko')).toBe(2);
  });
  it('aantallen lezen zoals Make', () => {
    expect(parseAantal('1.603')).toBe(1603);
    expect(parseAantal('Onbekend')).toBe(-1);
    expect(parseAantal('')).toBe(-1);
    expect(() => parseAantal('veel')).toThrow();
  });
  it('classificatie zonder verplichte velden wordt geweigerd', () => {
    expect(() => normalizeClassification({ bedrijfstype: 'groothandel' })).toThrow(/ontbrekende velden/);
    expect(() => normalizeClassification('tekst')).toThrow();
  });
});
