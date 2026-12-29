/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from './data/types';
import { check, reduce, type Action, type FleetState } from './domain/fleet';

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
    res = await fetch(path, body === undefined
      ? { signal: AbortSignal.timeout(15_000) }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) }); // photos take a while on mobile data
  } catch {
    throw new Error('Cannot reach CargoCloud. Check your connection.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error ?? 'Cannot reach CargoCloud. Check your connection.', res.status);
  return data;
}

/** `user` and `state` are left out when nothing changed. */
interface Update { user?: User; state?: FleetState; version: number; serverNow: number }
const POLL_MS = 3000;

type Proof = { receivedBy: string; image: string };

function useStore() {
  const [session, setSession] = useState<{ user: User | null; state: FleetState }>({ user: null, state: EMPTY });
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef(session.state);
  useEffect(() => { stateRef.current = session.state; }, [session.state]);

  const versionRef = useRef(-1);

  const receive = useCallback((data: Update) => {
    clockOffset = data.serverNow - Date.now();
    setOnline(true);
    if (!data.state) {
      // Nothing new on the server, but a phone may have gone quiet since.
      setSession(s => { const state = reduce(s.state, { type: 'tick' }, { at: new Date(serverNow()).toISOString(), token: '' }); return state === s.state ? s : { ...s, state }; });
    } else if (data.version > versionRef.current) { // an older answer that arrives late is ignored
      versionRef.current = data.version;
      setSession({ user: data.user!, state: data.state });
    }
  }, []);
  const visit = useRef(0); // goes up at each sign-out, so an answer to an earlier session is ignored
  const signOut = useCallback(() => { visit.current++; versionRef.current = -1; setError(null); setSession({ user: null, state: EMPTY }); }, []);

  useEffect(() => {
    let timer = 0, gone = false;
    const load = () => api('/api/state')
      .then(data => { if (!gone) { receive(data); setReady(true); } })
      .catch(e => {
        if (gone) return;
        // Only a real "not signed in" shows the sign-in page; otherwise the server is down, so keep trying.
        if (signedOut(e)) { setOnline(true); setReady(true); }
        else { setOnline(false); timer = window.setTimeout(load, 2000); }
      });
    load();
    return () => { gone = true; clearTimeout(timer); };
  }, [receive]);

  // Every open screen asks for changes every few seconds; a hidden one waits until it is looked at.
  const userId = session.user?.id;
  useEffect(() => {
    if (!userId) return;
    let timer = 0, gone = false;
    const poll = () => {
      clearTimeout(timer);
      // A driver sharing location keeps polling through the GPS updates themselves.
      if (document.hidden) return;
      api(`/api/state?since=${versionRef.current}`)
        .then(data => { if (!gone) receive(data); })
        .catch(e => { if (gone) return; if (signedOut(e)) signOut(); else setOnline(false); })
        .finally(() => { if (!gone) { clearTimeout(timer); timer = window.setTimeout(poll, POLL_MS); } });
    };
    timer = window.setTimeout(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => { gone = true; clearTimeout(timer); document.removeEventListener('visibilitychange', poll); };
  }, [userId, receive, signOut]);

  /** Sends an action and waits for the server: null when it is saved, or what went wrong. */
  const submit = useCallback(async (action: Action, proof?: Proof): Promise<string | null> => {
    const refusal = check(stateRef.current, action, serverNow());
    if (refusal) return refusal;
    const mine = visit.current;
    try {
      const data = await api('/api/action', { ...action, proof });
      if (mine === visit.current) receive(data);
      return null;
    } catch (e) {
      if (mine !== visit.current) return null;
      if (signedOut(e)) signOut();
      return (e as Error).message;
    }
  }, [receive, signOut]);

  const actions = useMemo(() => ({
    submit,
    /** The same without waiting: returns a reason to refuse at once, and shows a later problem as a message. */
    send(action: Action): string | null {
      const refusal = check(stateRef.current, action, serverNow());
      // A missed position is followed by another in seconds, so it is not worth a message.
      if (!refusal) submit(action).then(problem => { if (problem && action.type !== 'gps' && action.type !== 'gpsOff') setError(problem); });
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
      sessionStorage.removeItem('sharing');
      await api('/api/logout', {}).catch(() => {});
      signOut();
    },
    reset: () => api('/api/reset', {}).then(() => location.reload()).catch((e: Error) => setError(e.message)),
    dismissError: () => setError(null),
  }), [receive, signOut, submit]);

  return { ...session.state, state: session.state, user: session.user, role: session.user?.role, ready, online, error, ...actions };
}

const Store = createContext<ReturnType<typeof useStore> | null>(null);
export const StoreProvider = ({ children }: { children: ReactNode }) => <Store.Provider value={useStore()}>{children}</Store.Provider>;
export const useFleet = () => {
  const store = useContext(Store);
  if (!store) throw new Error('useFleet must be used inside StoreProvider');
  return store;
};
