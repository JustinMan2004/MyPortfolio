export class ApiError extends Error {
  constructor(public status: number, message: string, public data: any = null) { super(message); }
}
let snap: Promise<Record<string, { status: number; body: any }>> | null = null;
const load = () => (snap ??= fetch('./snapshot.json').then((r) => r.json()));
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const m = (opts.method ?? 'GET').toUpperCase();
  if (m !== 'GET') {
    if (path.startsWith('/auth')) return {} as T;
    throw new ApiError(400, 'Dit is de bekijkversie van de app. Wijzigen, importeren en beoordelen kan alleen in de volledige app.');
  }
  const s = await load();
  const hit = s[path] ?? s[path.split('?')[0]];
  if (!hit) throw new ApiError(404, 'Niet beschikbaar in de bekijkversie.');
  if (hit.status >= 400) throw new ApiError(hit.status, hit.body?.error ?? 'Er ging iets mis.', hit.body);
  return structuredClone(hit.body) as T;
}
