/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from './data/types';
import { check, type Action, type FleetState } from './domain/fleet';

const EMPTY: FleetState = { pace: 10, vehicles: [], drivers: [], deliveries: [], fuelRecords: [], serviceRecords: [], notifications: [] };

let clockOffset = 0;
/** The server's time, so a phone with a wrong clock still shows trucks in the right place. */
export const serverNow = () => Date.now() + clockOffset;

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
const signedOut = (e: unknown) => e instanceof ApiError && e.status === 401;

export async function api(path: string, body?: unknown) {
  let res: Response;
  try {
    res = await fetch(path, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error ?? 'Cannot reach the server. Is it running?', res.status);
  return data;
}

type Proof = { receivedBy: string; image: string };

function useStore() {
  const [session, setSession] = useState<{ user: User | null; state: FleetState }>({ user: null, state: EMPTY });
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef(session.state);
  useEffect(() => { stateRef.current = session.state; }, [session.state]);

  const receive = (data: { user: User; state: FleetState; serverNow: number }) => {
    clockOffset = data.serverNow - Date.now();
    setSession({ user: data.user, state: data.state });
  };

  useEffect(() => {
    let timer = 0, gone = false;
    const load = () => api('/api/state')
      .then(data => { if (!gone) { receive(data); setOnline(true); setReady(true); } })
      .catch(e => {
        if (gone) return;
        // Only a real "not signed in" shows the sign-in page; otherwise the server is down, so keep trying.
        if (signedOut(e)) { setOnline(true); setReady(true); }
        else { setOnline(false); timer = window.setTimeout(load, 2000); }
      });
    load();
    return () => { gone = true; clearTimeout(timer); };
  }, []);

  // Live updates: the server pushes every change to every signed-in screen.
  const userId = session.user?.id;
  useEffect(() => {
    if (!userId) return;
    let events: EventSource | undefined, timer = 0, gone = false;
    // Silence for 12 s (the server signals every 5 s) means the connection is dead, even if the browser has not noticed.
    const alive = () => { clearTimeout(timer); timer = window.setTimeout(retry, 12_000); };
    const connect = () => {
      const source = events = new EventSource('/api/events');
      source.onmessage = e => { setOnline(true); receive(JSON.parse(e.data)); alive(); };
      source.addEventListener('ping', alive);
      source.onerror = () => { source.close(); setOnline(false); clearTimeout(timer); timer = window.setTimeout(retry, 2000); };
      alive();
    };
    const retry = () => {
      events?.close();
      setOnline(false);
      api('/api/state').then(() => { if (!gone) connect(); }).catch(e => {
        if (gone) return;
        if (signedOut(e)) { setOnline(true); setSession({ user: null, state: EMPTY }); }
        else timer = window.setTimeout(retry, 2000);
      });
    };
    connect();
    return () => { gone = true; clearTimeout(timer); events?.close(); };
  }, [userId]);

  const actions = useMemo(() => ({
    send(action: Action, proof?: Proof): string | null {
      const refusal = check(stateRef.current, action, serverNow());
      if (!refusal) api('/api/action', { ...action, proof }).catch((e: Error) => setError(e.message));
      return refusal;
    },
    async login(email: string, password: string) {
      try {
        await api('/api/login', { email, password });
        receive(await api('/api/state'));
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    },
    async logout() {
      await api('/api/logout', {}).catch(() => {});
      setSession({ user: null, state: EMPTY });
    },
    reset: () => api('/api/reset', {}).then(() => location.reload()).catch((e: Error) => setError(e.message)),
    dismissError: () => setError(null),
  }), []);

  return { ...session.state, state: session.state, user: session.user, role: session.user?.role, ready, online, error, ...actions };
}

const Store = createContext<ReturnType<typeof useStore> | null>(null);
export const StoreProvider = ({ children }: { children: ReactNode }) => <Store.Provider value={useStore()}>{children}</Store.Provider>;
export const useFleet = () => {
  const store = useContext(Store);
  if (!store) throw new Error('useFleet must be used inside StoreProvider');
  return store;
};
