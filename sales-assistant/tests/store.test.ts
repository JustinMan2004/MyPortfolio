import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../server/store';
import { loadConfig } from '../server/config';

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'jzsa-'));
const lead = { id: 'l1', ownerId: 'u1', company: { bedrijfsnaam: 'Geheim Voorbeeld B.V.' }, crm: { email: 'fictief@voorbeeld.example' } } as any;

describe('opslag', () => {
  it('S1 persistent: gegevens blijven na herstart bewaard', () => {
    const d = dir();
    const a = new Store(d); a.insert('leads', lead); a.flush();
    expect(new Store(d).list('leads', 'u1').length).toBe(1);
  });
  it('S2 versleuteld opgeslagen: bestand bevat geen leesbare gegevens; zelfde sleutel kan lezen', () => {
    const d = dir();
    const a = new Store(d, 'test-sleutel-voor-versleuteling'); a.insert('leads', lead); a.flush();
    const raw = fs.readFileSync(path.join(d, 'sales-assistant.json'), 'utf8');
    expect(raw).not.toContain('Geheim Voorbeeld');
    expect(raw).not.toContain('fictief@voorbeeld.example');
    expect(JSON.parse(raw).enc).toBe('aes-256-gcm');
    expect(new Store(d, 'test-sleutel-voor-versleuteling').list<any>('leads', 'u1')[0].company.bedrijfsnaam).toBe('Geheim Voorbeeld B.V.');
  });
  it('S3 verkeerde of ontbrekende sleutel: geen toegang', () => {
    const d = dir();
    const a = new Store(d, 'test-sleutel-voor-versleuteling'); a.insert('leads', lead); a.flush();
    expect(() => new Store(d, 'andere-sleutel-123456')).toThrow(/ontsleuteld/);
    expect(() => new Store(d)).toThrow(/DATA_ENCRYPTION_KEY/);
  });
  it('S4 productie vereist versleutelingssleutel', () => {
    const old = process.env.SESSION_SECRET; process.env.SESSION_SECRET = 'x';
    expect(() => loadConfig({ production: true, authMode: 'supabase', supabaseUrl: 'https://x.example', supabaseAnonKey: 'x', dataEncryptionKey: '' })).toThrow(/DATA_ENCRYPTION_KEY/);
    process.env.SESSION_SECRET = old;
  });
});
