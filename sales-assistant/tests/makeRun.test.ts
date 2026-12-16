import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startApp, client } from './helpers';

describe('Leads uit de Make-run van 2 december 2026', () => {
  let s: Awaited<ReturnType<typeof startApp>>;
  let c: ReturnType<typeof client>;
  beforeAll(async () => { s = await startApp(); c = client(s.base); await c.login(); });
  afterAll(async () => { await s.close(); });

  it('MR1 20 leads met dezelfde score en hetzelfde label als Make; niets naar Make verstuurd; tweede keer geen dubbelen', async () => {
    const before = s.make!.state.received.length;
    const r = await c.post('/api/import/make-run', {});
    expect(r.status).toBe(200);
    expect(r.body.created).toBe(20);
    expect(s.make!.state.received.length).toBe(before);
    const leads = (await c.get('/api/leads')).body as any[];
    const byName = (n: string) => leads.find((l) => l.company.bedrijfsnaam === n);
    for (const [naam, score, label] of [['Makro España', 95, 'WARM'], ['Bidfood Iberia', 80, 'TWIJFEL'], ['Sobrino de Botín', 49, 'KOUD'], ['METRO Cash & Carry Slovensko', 84, 'WARM'], ['Sportisimo', 0, 'KOUD']] as const) {
      const l = byName(naam);
      expect(l, naam).toBeTruthy();
      expect(l.assessment?.result?.score, naam).toBe(score);
      expect(l.assessment?.result?.label, naam).toBe(label);
      expect(l.assessment?.makeResult?.score, naam).toBe(score);
    }
    expect(leads.every((l) => !/Afwijking/.test(l.assessmentStatusReason))).toBe(true);
    const tg = leads.find((l: any) => l.company.bedrijfsnaam === 'Transgourmet Ibérica');
    expect(tg.crm.algemeenEmail).toBe('sac@transgourmet.es');
    expect(tg.crm.contactpersoon).toBe('');
    expect(tg.company.omschrijving).not.toBe('');
    const again = await c.post('/api/import/make-run', {});
    expect(again.body.created).toBe(0);
    expect(again.body.skipped.length).toBe(20);
  });
});
