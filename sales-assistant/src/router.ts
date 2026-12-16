import { useEffect, useState } from 'react';

const parse = () => {
  const raw = window.location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [p, q = ''] = raw.split('?');
  return { parts: p.split('/').filter(Boolean), query: new URLSearchParams(q) };
};

export function useRoute(): string[] {
  const [parts, setParts] = useState(() => parse().parts);
  useEffect(() => {
    const on = () => { setParts(parse().parts); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

export const routeQuery = () => parse().query;
export const go = (path: string) => { window.location.hash = '#/' + path.replace(/^\//, ''); };
