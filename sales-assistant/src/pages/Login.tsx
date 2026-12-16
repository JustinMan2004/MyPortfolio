import { useState } from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { Alert, Button, Field, inputCls } from '../ui';
import type { PublicConfig } from '../../shared/types';

export default function Login({ config, onLoggedIn }: { config: PublicConfig | null; onLoggedIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dev = config?.authMode !== 'supabase';

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true); setError('');
    try {
      await api(dev ? '/auth/dev-login' : '/auth/login', { method: 'POST', body: dev ? { user: 'a' } : { email, password } });
      onLoggedIn();
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-900 p-4">
      <main className="w-full max-w-md rounded-lg bg-white p-8 shadow-xl">
        <p className="text-xs uppercase tracking-wider text-brand-700">Jan Zandbergen</p>
        <h1 className="mb-1 text-2xl font-semibold text-brand-900">Sales Assistant</h1>
        <p className="mb-6 text-sm text-slate-600">Ontwikkelversie · alleen voor uitgenodigde gebruikers</p>
        {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
        {dev ? (
          <div className="space-y-4">
            <Alert tone="warn" title="Ontwikkelmodus">Inloggen zonder wachtwoord is alleen lokaal beschikbaar en wordt in productie geweigerd. Gebruik hier uitsluitend fictieve gegevens.</Alert>
            <Button variant="primary" className="w-full" icon={<LogIn size={16} aria-hidden />} busy={busy} onClick={() => submit()}>Doorgaan als ontwikkelgebruiker</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <Field id="email" label="E-mailadres"><input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} /></Field>
            <Field id="pw" label="Wachtwoord"><input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} /></Field>
            <Button type="submit" variant="primary" className="w-full" icon={<LogIn size={16} aria-hidden />} busy={busy}>Inloggen</Button>
            <p className="text-xs text-slate-600">Geen account? Vraag de beheerder om een uitnodiging. Zelf registreren is niet mogelijk.</p>
          </form>
        )}
        <p className="mt-6 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck size={14} aria-hidden />Wachtwoorden worden niet door deze app opgeslagen.</p>
      </main>
    </div>
  );
}
