import { createContext, useContext } from 'react';
import type { PublicConfig } from '../shared/types';

export interface Session { user: { id: string; email: string; name: string }; config: PublicConfig; refreshConfig: () => void; demoActive: boolean; setDemoActive: (v: boolean) => void }
export const SessionCtx = createContext<Session | null>(null);
export const useSession = () => useContext(SessionCtx)!;
