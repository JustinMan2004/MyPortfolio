/**
 * Eenvoudige opslag in één JSON-bestand (buiten git). Alle functies filteren op ownerId:
 * een gebruiker kan nooit gegevens van een andere gebruiker lezen of wijzigen.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Activity, Assessment, FollowUp, Lead, Preparation } from '../shared/types';

export interface UserSettings { retentionDays: number }

interface Db {
  version: 1;
  leads: Lead[];
  assessments: Assessment[];
  preparations: Preparation[];
  activities: Activity[];
  followUps: FollowUp[];
  settings: Record<string, UserSettings>;
}

type Collection = 'leads' | 'assessments' | 'preparations' | 'activities' | 'followUps';
type Row = { id: string; ownerId: string };

export const newId = () => crypto.randomUUID();
export const now = () => new Date().toISOString();

export class Store {
  private db: Db;
  private file: string | null;
  private timer: NodeJS.Timeout | null = null;

  constructor(dataDir: string | null) {
    this.file = dataDir ? path.join(dataDir, 'sales-assistant.json') : null;
    this.db = { version: 1, leads: [], assessments: [], preparations: [], activities: [], followUps: [], settings: {} };
    if (this.file && fs.existsSync(this.file)) {
      this.db = { ...this.db, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) };
    }
  }

  private persist() {
    if (!this.file) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 50);
  }

  flush() {
    if (!this.file) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.db), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }

  list<T extends Row>(c: Collection, ownerId: string, filter?: (r: T) => boolean): T[] {
    return (this.db[c] as unknown as T[]).filter((r) => r.ownerId === ownerId && (!filter || filter(r)));
  }

  get<T extends Row>(c: Collection, ownerId: string, id: string): T | undefined {
    return (this.db[c] as unknown as T[]).find((r) => r.id === id && r.ownerId === ownerId);
  }

  insert<T extends Row>(c: Collection, row: T): T {
    (this.db[c] as unknown as T[]).push(row);
    this.persist();
    return row;
  }

  update<T extends Row>(c: Collection, ownerId: string, id: string, patch: Partial<T>): T | undefined {
    const r = this.get<T>(c, ownerId, id);
    if (!r) return undefined;
    Object.assign(r, patch);
    this.persist();
    return r;
  }

  remove(c: Collection, ownerId: string, pred: (r: any) => boolean): number {
    const arr = this.db[c] as unknown as Row[];
    const keep = arr.filter((r) => !(r.ownerId === ownerId && pred(r)));
    const n = arr.length - keep.length;
    (this.db as any)[c] = keep;
    if (n) this.persist();
    return n;
  }

  /** Alleen voor de Make-callback: zoekt een beoordeling op via de opaque referentie. */
  findAssessmentByRef(requestId: string, itemRef: string): Assessment | undefined {
    return this.db.assessments.find((a) => a.requestId === requestId && a.itemRef === itemRef);
  }

  /** Alleen voor de achtergrondtaak die verlopen verzoeken afhandelt. */
  allPendingAssessments(): Assessment[] {
    return this.db.assessments.filter((a) => a.status === 'in_behandeling');
  }

  settings(ownerId: string, dflt: UserSettings): UserSettings {
    return this.db.settings[ownerId] ?? dflt;
  }

  setSettings(ownerId: string, s: UserSettings) {
    this.db.settings[ownerId] = s;
    this.persist();
  }

  owners(): string[] {
    return [...new Set(this.db.leads.map((l) => l.ownerId))];
  }

  deleteOwner(ownerId: string) {
    for (const c of ['leads', 'assessments', 'preparations', 'activities', 'followUps'] as Collection[]) this.remove(c, ownerId, () => true);
    delete this.db.settings[ownerId];
    this.persist();
  }
}
