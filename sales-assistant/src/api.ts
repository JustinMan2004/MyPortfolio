export class ApiError extends Error {
  constructor(public status: number, message: string, public data: any = null) { super(message); }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch('/api' + path, {
    method: opts.method ?? 'GET',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-requested-with': 'jz-sales-assistant' },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await r.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith('/auth')) window.dispatchEvent(new Event('auth-expired'));
    throw new ApiError(r.status, json?.error ?? `Er ging iets mis (status ${r.status}).`, json);
  }
  return json as T;
}
