import { useCallback, useEffect, useState } from 'react';
import { LayoutDashboard, Users, Upload, MessagesSquare, ListTodo, Settings, LifeBuoy, LogOut, Info, Menu, X } from 'lucide-react';
import { api } from './api';
import { useRoute } from './router';
import { SessionCtx, type Session } from './context';
import { Spinner, ToastProvider, cx } from './ui';
import type { PublicConfig } from '../shared/types';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Leads from './pages/Leads';
import LeadDetail from './pages/LeadDetail';
import ImportPage from './pages/Import';
import Preparations from './pages/Preparations';
import FollowUps from './pages/FollowUps';
import SettingsPage from './pages/Settings';
import Help from './pages/Help';

const NAV = [
  { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: 'leads', label: 'Leads', icon: Users },
  { path: 'import', label: 'Leads importeren', icon: Upload },
  { path: 'voorbereiding', label: 'Gespreksvoorbereiding', icon: MessagesSquare },
  { path: 'vervolgacties', label: 'Vervolgacties', icon: ListTodo },
  { path: 'instellingen', label: 'Instellingen', icon: Settings },
  { path: 'help', label: 'Help', icon: LifeBuoy },
];

export default function App() {
  const [state, setState] = useState<'laden' | 'uit' | 'in'>('laden');
  const [user, setUser] = useState<Session['user'] | null>(null);
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [demoActive, setDemoActive] = useState(false);

  const refreshConfig = useCallback(async () => {
    try {
      const c = await api<PublicConfig & { user: Session['user'] }>('/me/config');
      setConfig(c); setUser(c.user); setState('in');
      const d = await api<{ demo: boolean }>('/dashboard');
      setDemoActive(d.demo);
    } catch {
      setConfig(await api<PublicConfig>('/config').catch(() => null));
      setState('uit');
    }
  }, []);

  useEffect(() => { void refreshConfig(); }, [refreshConfig]);
  useEffect(() => {
    const on = () => setState('uit');
    window.addEventListener('auth-expired', on);
    return () => window.removeEventListener('auth-expired', on);
  }, []);

  if (state === 'laden') return <Spinner />;
  return (
    <ToastProvider>
      {state === 'uit' || !user || !config
        ? <Login config={config} onLoggedIn={refreshConfig} />
        : (
          <SessionCtx.Provider value={{ user, config, refreshConfig, demoActive, setDemoActive }}>
            <Shell onLogout={async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); setState('uit'); }} />
          </SessionCtx.Provider>
        )}
    </ToastProvider>
  );
}

function Shell({ onLogout }: { onLogout: () => void }) {
  const route = useRoute();
  const [open, setOpen] = useState(false);
  const [section, id] = route;
  return (
    <SessionCtx.Consumer>
      {(s) => (
        <div className="min-h-screen">
          <a href="#main" className="skip-link">Naar de inhoud</a>
          {s!.config.practiceCaseNotice && (
            <div className="no-print flex items-center justify-center gap-2 bg-brand-800 px-4 py-1.5 text-center text-xs text-white" role="note">
              <Info size={14} aria-hidden />Praktijkcase (minor Futureproof met AI): geen officieel product van Jan Zandbergen. Contactgegevens kunnen voorbeeldgegevens zijn; gebruik ze niet om personen te benaderen.
            </div>
          )}
          {s!.demoActive && (
            <div className="no-print bg-amber-100 px-4 py-1.5 text-center text-sm text-amber-900" role="note">
              Er staan nog fictieve demoleads uit een eerdere versie in je overzicht. <a className="underline" href="#/instellingen">Verwijderen via Instellingen</a>.
            </div>
          )}
          <header className="no-print flex items-center justify-between bg-brand-900 px-4 py-3 text-white lg:hidden">
            <span className="font-semibold">Jan Zandbergen | Sales Assistant</span>
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="hoofdnavigatie" className="rounded p-1 hover:bg-brand-800" aria-label="Menu">{open ? <X /> : <Menu />}</button>
          </header>
          <div className="flex">
            <nav id="hoofdnavigatie" aria-label="Hoofdnavigatie" className={cx('no-print w-64 shrink-0 flex-col bg-brand-900 text-white lg:sticky lg:top-0 lg:flex lg:h-screen', open ? 'fixed inset-0 top-12 z-40 flex' : 'hidden')}>
              <div className="hidden border-b border-brand-800 px-5 py-5 lg:block">
                <p className="text-xs uppercase tracking-wider text-brand-100">Jan Zandbergen</p>
                <p className="text-lg font-semibold">Sales Assistant</p>
                <p className="mt-1 text-xs text-brand-100">Ontwikkelversie</p>
              </div>
              <ul className="flex-1 space-y-1 p-3">
                {NAV.map((n) => {
                  const active = section === n.path;
                  return (
                    <li key={n.path}>
                      <a href={'#/' + n.path} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined}
                        className={cx('flex items-center gap-3 rounded-md px-3 py-2 text-sm', active ? 'bg-white font-semibold text-brand-900' : 'text-brand-50 hover:bg-brand-800')}>
                        <n.icon size={18} aria-hidden />{n.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-brand-800 p-4 text-sm">
                <div className="mb-2 flex flex-wrap gap-1 text-xs">
                  <span className={cx('rounded px-1.5 py-0.5', s!.config.makeConfigured ? 'bg-brand-800' : 'bg-amber-200 text-amber-950')} title="Leadbeoordeling via het Make-scenario">Make: {s!.config.makeConfigured ? 'gekoppeld' : 'niet ingesteld'}</span>
                  <span className={cx('rounded px-1.5 py-0.5', s!.config.claudeConfigured ? 'bg-brand-800' : 'bg-amber-200 text-amber-950')} title="Opzoeken en gespreksvoorbereiding">Claude: {s!.config.claudeConfigured ? 'gekoppeld' : 'niet ingesteld'}</span>
                </div>
                <p className="truncate text-brand-100" title={s!.user.email}>{s!.user.name}</p>
                <button type="button" onClick={onLogout} className="mt-2 inline-flex items-center gap-2 rounded px-2 py-1 text-brand-50 hover:bg-brand-800"><LogOut size={16} aria-hidden />Uitloggen</button>
              </div>
            </nav>
            <main id="main" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
              <div className="mx-auto max-w-7xl">
                {section === 'dashboard' && <Dashboard />}
                {section === 'leads' && (id ? <LeadDetail key={id} id={id} /> : <Leads key={window.location.hash} />)}
                {section === 'import' && <ImportPage />}
                {section === 'voorbereiding' && <Preparations id={id} />}
                {section === 'vervolgacties' && <FollowUps />}
                {section === 'instellingen' && <SettingsPage />}
                {section === 'help' && <Help />}
                {!NAV.some((n) => n.path === section) && <p>Pagina niet gevonden. <a className="text-brand-700 underline" href="#/dashboard">Naar het dashboard</a></p>}
              </div>
            </main>
          </div>
        </div>
      )}
    </SessionCtx.Consumer>
  );
}
