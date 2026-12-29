import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import type { User } from '../src/data/types.ts';
import { check, etaMinutes, reduce, stageOf, travelledKm, type Action, type FleetState } from '../src/domain/fleet.ts';
import { pointAt } from '../src/domain/geo.ts';
import { openDatabase } from './db.ts';

const MANAGER_ACTIONS = new Set(['saveVehicle', 'deleteVehicle', 'saveDriver', 'deleteDriver', 'createDelivery', 'assign', 'start', 'deliver', 'resume', 'cancelDelivery', 'addFuel', 'scheduleService', 'completeService', 'setPace', 'readNotifications']);
const DRIVER_ACTIONS = new Set(['start', 'deliver', 'incident', 'gps', 'gpsOff']);
const IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

class Refused extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

/** What a signed-in user may see. Drivers get their own runs and nothing else. */
function visible(s: FleetState, user: User): FleetState {
  if (user.role !== 'DRIVER') return s;
  const deliveries = s.deliveries.filter(d => d.assignedDriverId === user.driverId);
  const trucks = new Set(deliveries.map(d => d.assignedVehicleId));
  return {
    pace: s.pace, deliveries,
    drivers: s.drivers.filter(d => d.id === user.driverId),
    vehicles: s.vehicles.filter(v => trucks.has(v.id)),
    fuelRecords: [], serviceRecords: [], notifications: [],
  };
}

async function readJson(req: IncomingMessage) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Refused(415, 'Send JSON.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2_500_000) throw new Refused(413, 'That upload is too large.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); } catch { throw new Refused(400, 'Not valid JSON.'); }
}

export function createApp({ dbFile, password, pingMs = 5000 }: { dbFile: string; password: string; pingMs?: number }) {
  const db = openDatabase(dbFile, password);
  let state = db.load();
  const streams = new Map<ServerResponse, string>(); // live connection -> session token
  const failures = new Map<string, { count: number; until: number }>();

  const message = (user: User) => JSON.stringify({ user, state: visible(state, user), serverNow: Date.now() });
  const broadcast = () => {
    for (const [res, token] of streams) {
      const user = db.sessionUser(token);
      if (user) res.write(`data: ${message(user)}\n\n`);
      else res.end();
    }
  };

  function apply(action: Action) {
    const next = reduce(state, action, { at: new Date().toISOString(), token: randomBytes(12).toString('hex') });
    if (next === state) return;
    db.save(state, next);
    state = next;
    broadcast();
  }

  function act(user: User, body: Action & { proof?: { receivedBy?: string; image?: string } }) {
    if (!body || typeof body.type !== 'string') throw new Refused(400, 'That request is incomplete.');
    const { proof, ...action } = body;
    const allowed = user.role === 'DRIVER' ? DRIVER_ACTIONS : MANAGER_ACTIONS;
    if (!allowed.has(action.type)) throw new Refused(403, 'You are not allowed to do that.');
    if (user.role === 'DRIVER') {
      const own = state.deliveries.find(d => 'deliveryId' in action && d.id === action.deliveryId);
      if (own?.assignedDriverId !== user.driverId) throw new Refused(403, 'That is not your delivery.');
      if (action.type === 'incident') action.driverName = user.name;
    }
    let refusal: string | null;
    try { refusal = check(state, action); } catch { throw new Refused(400, 'That request is incomplete.'); }
    if (refusal) throw new Refused(409, refusal);
    if (action.type === 'deliver') {
      const receivedBy = String(proof?.receivedBy ?? '').trim().slice(0, 80);
      const image = proof?.image;
      if (user.role === 'DRIVER' && (!receivedBy || !image)) throw new Refused(400, 'Add the receiver’s name and a signature or photo.');
      if (image && !IMAGE.test(image)) throw new Refused(400, 'The proof must be a PNG or JPEG picture.');
      if (image) db.saveProof(action.deliveryId, image);
      action.receivedBy = receivedBy || undefined;
    }
    if (action.type === 'deleteDriver') db.removeDriver(action.id);
    apply(action);
  }

  function tracking(token: string) {
    const d = state.deliveries.find(x => x.trackToken === token);
    if (!d) throw new Refused(404, 'This tracking link is not valid.');
    const now = Date.now(), moving = d.status === 'In Transit';
    return {
      id: d.id, status: d.status, stopped: moving && d.departedAt === null, arrived: stageOf(state, d, now) === 'Arrived', live: !!d.gps,
      from: { name: d.from.name, lat: d.from.lat, lng: d.from.lng }, to: { name: d.to.name, lat: d.to.lat, lng: d.to.lng }, path: d.path,
      vehicle: state.vehicles.find(v => v.id === d.assignedVehicleId)?.registrationNumber ?? null,
      position: moving ? d.gps ?? pointAt(d.path, d.km, travelledKm(state, d, now)) : null,
      etaMinutes: moving && d.departedAt !== null ? etaMinutes(state, d, now) : null,
      deliveredAt: d.deliveredAt,
    };
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://local');
    const route = `${req.method} ${url.pathname}`;
    const token = /(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
    const send = (status: number, body: unknown, headers: Record<string, string> = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
      res.end(JSON.stringify(body));
    };
    const cookie = (value: string, age: number) => `sid=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}`;

    if (route === 'POST /api/login') {
      const { email, password: secret } = await readJson(req);
      const key = String(email).toLowerCase();
      const failed = failures.get(key);
      if (failed && failed.count >= 5 && failed.until > Date.now()) throw new Refused(429, 'Too many attempts. Wait a minute and try again.');
      const user = db.verify(key, String(secret));
      if (!user) {
        failures.set(key, { count: failed && failed.until > Date.now() ? failed.count + 1 : 1, until: Date.now() + 60_000 });
        throw new Refused(401, 'Wrong email or password.');
      }
      failures.delete(key);
      return send(200, { user }, { 'Set-Cookie': cookie(db.createSession(user.id), 604800) });
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/track/')) return send(200, tracking(url.pathname.slice('/api/track/'.length)));

    const user = db.sessionUser(token);
    if (!user) throw new Refused(401, 'Sign in first.');
    const staff = () => { if (user.role === 'DRIVER') throw new Refused(403, 'You are not allowed to do that.'); };

    if (route === 'GET /api/state') return send(200, JSON.parse(message(user)));
    if (route === 'GET /api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(`data: ${message(user)}\n\n`);
      streams.set(res, token);
      req.on('close', () => streams.delete(res));
      return;
    }
    if (route === 'POST /api/logout') {
      db.endSession(token);
      return send(200, {}, { 'Set-Cookie': cookie('', 0) });
    }
    if (route === 'POST /api/action') { act(user, await readJson(req)); return send(200, {}); }
    if (req.method === 'GET' && url.pathname.startsWith('/api/proof/')) {
      const id = url.pathname.slice('/api/proof/'.length);
      if (!visible(state, user).deliveries.some(d => d.id === id)) throw new Refused(404, 'No proof for that delivery.');
      const image = db.proof(id);
      if (!image) throw new Refused(404, 'No proof for that delivery.');
      return send(200, { image });
    }
    if (route === 'POST /api/driver-login') {
      staff();
      const { driverId, email, password: secret } = await readJson(req);
      const driver = state.drivers.find(d => d.id === driverId);
      if (!driver) throw new Refused(404, 'No such driver.');
      if (!/^\S+@\S+\.\S+$/.test(String(email)) || String(secret).length < 8) throw new Refused(400, 'Use a valid email and a password of at least 8 characters.');
      try {
        db.setUser({ email: String(email), name: driver.name, role: 'DRIVER', driverId: driver.id }, String(secret));
      } catch {
        throw new Refused(409, 'That email already has an account.');
      }
      return send(200, {});
    }
    if (route === 'POST /api/reset') {
      if (user.role !== 'ADMIN') throw new Refused(403, 'Only the administrator can reset the data.');
      await readJson(req);
      db.reset();
      state = db.load();
      broadcast();
      return send(200, {});
    }
    throw new Refused(404, 'Not found.');
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e: unknown) => {
      const status = e instanceof Refused ? e.status : 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e instanceof Refused ? e.message : 'Something went wrong on the server.' }));
    });
  });
  const timer = setInterval(() => {
    // A briefly locked database file (a sync or backup tool) must not stop the server; the next tick retries.
    try { apply({ type: 'tick' }); } catch (e) { console.error(e); }
  }, 1000);
  // Lets a screen tell a dead connection from a quiet one.
  const ping = setInterval(() => { for (const res of streams.keys()) res.write('event: ping\ndata: 1\n\n'); }, pingMs);

  return {
    server,
    close() {
      clearInterval(timer);
      clearInterval(ping);
      for (const res of streams.keys()) res.end();
      server.close();
      server.closeAllConnections();
      db.close();
    },
  };
}

