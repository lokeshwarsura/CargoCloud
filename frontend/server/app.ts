import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import type { User } from '../src/data/types.ts';
import { check, etaMinutes, reduce, stageOf, travelledKm, type Action, type FleetState } from '../src/domain/fleet.ts';
import { askTime } from '../src/domain/estimate.ts';
import { pointAt } from '../src/domain/geo.ts';
import { drivenTrips } from '../src/domain/trips.ts';
import type { Client } from '@libsql/client';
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

/** The API. It keeps nothing in memory, so it runs equally as one program or as many short-lived copies. */
export function createApp({ client, password, ai }: { client: Client; password: string; ai?: string }) {
  const db = openDatabase(client, password);
  const meta = () => ({ at: new Date().toISOString(), token: randomBytes(12).toString('hex') });
  /** What was saved, with phones that went quiet since then no longer holding their truck still. */
  const upToDate = (state: FleetState) => reduce(state, { type: 'tick' }, meta());
  const answer = (user: User, state: FleetState, version: number) => ({ user, state: visible(state, user), version, serverNow: Date.now() });

  /** The driving time learned for a trip about to start, or null to use the truck's usual speed. */
  async function plannedMinutes(deliveryId: string) {
    if (!ai) return undefined;
    try {
      const { state } = await db.load();
      const d = state.deliveries.find(x => x.id === deliveryId), vehicle = state.vehicles.find(v => v.id === d?.assignedVehicleId);
      if (d?.status !== 'Assigned' || !vehicle) return undefined;
      const time = await askTime({ distanceKm: d.km, traffic: 'Moderate', vehicleType: vehicle.type, loadKg: d.packageWeight }, drivenTrips(state), Date.now(), fetch, ai, 4000);
      console.log(`Trip time for ${d.id}: ${time.source}, ${time.trips} past trips`);
      return time.source === 'learned' ? time.minutes : undefined;
    } catch (e) {
      console.error('The AI service did not answer, so the usual speed is used.', e); // a trip must start regardless
      return undefined;
    }
  }

  async function act(user: User, body: Action & { proof?: { receivedBy?: string; image?: string } }) {
    if (!body || typeof body.type !== 'string') throw new Refused(400, 'That request is incomplete.');
    const { proof, ...action } = body;
    const allowed = user.role === 'DRIVER' ? DRIVER_ACTIONS : MANAGER_ACTIONS;
    if (!allowed.has(action.type)) throw new Refused(403, 'You are not allowed to do that.');
    // Asked first, so the database is not held while waiting; a value sent by the browser is never used.
    if (action.type === 'start') action.minutes = await plannedMinutes(action.deliveryId);
    // One transaction, so two people can never act on the same truck from the same old data.
    return db.transaction(async tx => {
      const saved = await db.load(tx), state = upToDate(saved.state);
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
        if (image) await db.saveProof(tx, action.deliveryId, image);
        action.receivedBy = receivedBy || undefined;
      }
      if (action.type === 'deleteDriver') await db.removeDriver(tx, action.id);
      const next = reduce(state, action, meta());
      if (next === saved.state) return answer(user, next, saved.version);
      await db.save(tx, saved.state, next);
      return answer(user, next, saved.version + 1);
    });
  }

  async function tracking(token: string) {
    const state = upToDate(await db.tracked(token));
    const d = state.deliveries[0];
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
    const cookie = (value: string, age: number) => `sid=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;
    await db.ready();

    if (route === 'POST /api/login') {
      const { email, password: secret } = await readJson(req);
      const key = String(email).toLowerCase();
      if (await db.locked(key)) throw new Refused(429, 'Too many attempts. Wait a minute and try again.');
      const user = await db.verify(key, String(secret));
      if (!user) {
        await db.failed(key);
        throw new Refused(401, 'Wrong email or password.');
      }
      return send(200, { user }, { 'Set-Cookie': cookie(await db.createSession(user.id, key), 604800) });
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/track/')) return send(200, await tracking(url.pathname.slice('/api/track/'.length)));

    const { user, version } = await db.session(token);
    if (!user) throw new Refused(401, 'Sign in first.');
    const staff = () => { if (user.role === 'DRIVER') throw new Refused(403, 'You are not allowed to do that.'); };

    if (route === 'GET /api/state') {
      // Screens ask every few seconds; the fleet itself is only sent when it changed.
      if (url.searchParams.get('since') === String(version)) return send(200, { version, serverNow: Date.now() });
      const saved = await db.load();
      return send(200, answer(user, upToDate(saved.state), saved.version));
    }
    if (route === 'POST /api/logout') {
      await db.endSession(token);
      return send(200, {}, { 'Set-Cookie': cookie('', 0) });
    }
    if (route === 'POST /api/action') return send(200, await act(user, await readJson(req)));
    if (req.method === 'GET' && url.pathname.startsWith('/api/path/')) {
      const id = url.pathname.slice('/api/path/'.length);
      if (!visible((await db.load()).state, user).deliveries.some(d => d.id === id)) throw new Refused(404, 'This delivery no longer exists.');
      return send(200, { path: await db.path(id) });
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/proof/')) {
      const id = url.pathname.slice('/api/proof/'.length);
      if (!visible((await db.load()).state, user).deliveries.some(d => d.id === id)) throw new Refused(404, 'No proof for that delivery.');
      const image = await db.proof(id);
      if (!image) throw new Refused(404, 'No proof for that delivery.');
      return send(200, { image });
    }
    if (route === 'POST /api/driver-login') {
      staff();
      const { driverId, email, password: secret } = await readJson(req);
      const driver = (await db.load()).state.drivers.find(d => d.id === driverId);
      if (!driver) throw new Refused(404, 'No such driver.');
      if (!/^\S+@\S+\.\S+$/.test(String(email)) || String(secret).length < 8) throw new Refused(400, 'Use a valid email and a password of at least 8 characters.');
      try {
        await db.setUser({ email: String(email), name: driver.name, role: 'DRIVER', driverId: driver.id }, String(secret));
      } catch (e) {
        if (!/UNIQUE/i.test(String(e))) throw e;
        throw new Refused(409, 'That email already has an account.');
      }
      return send(200, {});
    }
    if (route === 'POST /api/reset') {
      if (user.role !== 'ADMIN') throw new Refused(403, 'Only the administrator can reset the data.');
      await readJson(req);
      await db.reset();
      return send(200, {});
    }
    throw new Refused(404, 'Not found.');
  }

  const handler = (req: IncomingMessage, res: ServerResponse) => handle(req, res).catch((e: unknown) => {
    const status = e instanceof Refused ? e.status : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e instanceof Refused ? e.message : 'Something went wrong on the server.' }));
  });
  const server = createServer(handler);

  return {
    handler,
    server,
    close() {
      server.close();
      server.closeAllConnections();
      db.close();
    },
  };
}
