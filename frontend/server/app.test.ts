import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@libsql/client';
import { pathToFileURL } from 'node:url';
import { createApp } from './app';

const dir = mkdtempSync(join(tmpdir(), 'fleet-'));
const options = { password: 'test-password-1' };
const start = () => createApp({ client: createClient({ url: pathToFileURL(join(dir, 'test.db')).href }), ...options });
let app: ReturnType<typeof createApp>, url: string;

async function open() {
  app = start();
  await new Promise<void>(done => app.server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
}
beforeAll(open);
afterAll(() => { app.close(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows can hold the file until the process ends */ } });

const call = async (path: string, body?: unknown, cookie = '') => {
  const res = await fetch(url + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { cookie, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] ?? '' };
};
const login = async (email: string) => (await call('/api/login', { email, password: options.password })).cookie;
const manager = () => login('manager@cargocloud.com');
const driver = () => login('driver@cargocloud.com');

describe('login', () => {
  it('refuses a wrong password', async () => {
    expect((await call('/api/login', { email: 'manager@cargocloud.com', password: 'nope' })).status).toBe(401);
  });
  it('hides data from anyone not signed in', async () => {
    expect((await call('/api/state')).status).toBe(401);
  });
  it('gives a manager everything', async () => {
    const { body } = await call('/api/state', undefined, await manager());
    expect(body.state.vehicles).toHaveLength(5);
  });
  it('gives a driver only their own run', async () => {
    const { body } = await call('/api/state', undefined, await driver());
    expect(body.state.deliveries.map((d: { id: string }) => d.id)).toEqual(['DEL-301']);
    expect(body.state.drivers).toHaveLength(1);
    expect(body.state.fuelRecords).toEqual([]);
  });
});

describe('permissions', () => {
  it('stops a driver managing the fleet or touching another run', async () => {
    const cookie = await driver();
    expect((await call('/api/action', { type: 'deleteVehicle', id: 'V-105' }, cookie)).status).toBe(403);
    expect((await call('/api/action', { type: 'deliver', deliveryId: 'DEL-302' }, cookie)).status).toBe(403);
  });
  it('requires proof from a driver marking a delivery done', async () => {
    const res = await call('/api/action', { type: 'deliver', deliveryId: 'DEL-301' }, await driver());
    expect(res.status).toBe(400);
  });
});

describe('tracking link', () => {
  it('shows where the truck is without exposing the driver', async () => {
    const { body } = await call('/api/state', undefined, await manager());
    const token = body.state.deliveries[0].trackToken;
    const tracked = await call(`/api/track/${token}`);
    expect(tracked.body).toMatchObject({ id: 'DEL-301', status: 'In Transit' });
    expect(tracked.body.position.lat).toBeGreaterThan(28);
    expect(JSON.stringify(tracked.body)).not.toContain('Rajesh');
    expect((await call('/api/track/wrong')).status).toBe(404);
  });
});

describe('database', () => {
  it('keeps changes and proof of delivery after a restart', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    await call('/api/action', { type: 'deliver', deliveryId: 'DEL-301', proof: { receivedBy: 'Asha', image: png } }, await driver());
    app.close();
    await open();
    const cookie = await manager();
    const { body } = await call('/api/state', undefined, cookie);
    expect(body.state.deliveries[0]).toMatchObject({ status: 'Delivered', receivedBy: 'Asha' });
    expect((await call('/api/proof/DEL-301', undefined, cookie)).body).toEqual({ image: png });
  });
});

it('adds new columns to a database made by an older version', async () => {
  const file = pathToFileURL(join(dir, 'old.db')).href, old = createClient({ url: file });
  const first = createApp({ client: old, ...options });
  await new Promise<void>(done => first.server.listen(0, '127.0.0.1', done));
  const base = () => `http://127.0.0.1:${(first.server.address() as AddressInfo).port}`;
  await fetch(base() + '/api/track/none');
  await old.execute('ALTER TABLE deliveries DROP COLUMN log');
  first.close();
  const next = createApp({ client: createClient({ url: file }), ...options });
  await new Promise<void>(done => next.server.listen(0, '127.0.0.1', done));
  const at = `http://127.0.0.1:${(next.server.address() as AddressInfo).port}`;
  const signIn = await fetch(at + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'manager@cargocloud.com', password: options.password }) });
  const cookie = signIn.headers.get('set-cookie')!.split(';')[0];
  const acted = await fetch(at + '/api/action', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'assign', deliveryId: 'DEL-304', driverId: 'D-203', vehicleId: 'V-105' }) });
  expect(acted.status).toBe(200);
  next.close();
});

describe('arrival times', () => {
  it('asks the AI when a trip starts, never the browser, and copes when it is off', async () => {
    const ai = createServer((_, res) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ minutes: 77, source: 'learned', trips: 30, needed: 20 })); });
    await new Promise<void>(done => ai.listen(0, '127.0.0.1', done));
    const planned = async (address: string, name: string) => {
      const copy = createApp({ client: createClient({ url: pathToFileURL(join(dir, name)).href }), ...options, ai: address });
      await new Promise<void>(done => copy.server.listen(0, '127.0.0.1', done));
      const at = `http://127.0.0.1:${(copy.server.address() as AddressInfo).port}`;
      const post = (path: string, body: unknown, cookie = '') => fetch(at + path, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const cookie = (await post('/api/login', { email: 'manager@cargocloud.com', password: options.password })).headers.get('set-cookie')!.split(';')[0];
      await post('/api/action', { type: 'assign', deliveryId: 'DEL-304', driverId: 'D-203', vehicleId: 'V-105' }, cookie);
      const { state } = await (await post('/api/action', { type: 'start', deliveryId: 'DEL-304', minutes: 1 }, cookie)).json();
      copy.close();
      const d = state.deliveries.find((x: { id: string }) => x.id === 'DEL-304');
      return [d.status, d.log.plannedMinutes];
    };
    expect(await planned(`http://127.0.0.1:${(ai.address() as AddressInfo).port}`, 'ai1.db')).toEqual(['In Transit', 77]);
    ai.close(); ai.closeAllConnections();
    expect(await planned('http://127.0.0.1:9', 'ai2.db')).toEqual(['In Transit', null]);
  });
});

describe('driver accounts', () => {
  const pass = 'driver-pass-1';
  const signIn = (email: string) => call('/api/login', { email, password: pass });
  it('keeps the old login when a new one is refused', async () => {
    const cookie = await manager();
    await call('/api/driver-login', { driverId: 'D-202', email: 'amit@x.com', password: pass }, cookie);
    expect((await call('/api/driver-login', { driverId: 'D-202', email: 'manager@cargocloud.com', password: pass }, cookie)).status).toBe(409);
    expect((await signIn('amit@x.com')).status).toBe(200);
  });
  it('closes the account of a deleted driver', async () => {
    const cookie = await manager();
    await call('/api/driver-login', { driverId: 'D-205', email: 'sanjay@x.com', password: pass }, cookie);
    const driverCookie = (await signIn('sanjay@x.com')).cookie;
    expect((await call('/api/action', { type: 'deleteDriver', id: 'D-205' }, cookie)).status).toBe(200);
    expect((await call('/api/state', undefined, driverCookie)).status).toBe(401);
    expect((await signIn('sanjay@x.com')).status).toBe(401);
  });
  it('does not let anyone replace the proof after delivery', async () => {
    const other = { receivedBy: 'X', image: 'data:image/png;base64,AAAA' };
    expect((await call('/api/action', { type: 'deliver', deliveryId: 'DEL-301', proof: other }, await driver())).status).toBe(409);
    expect((await call('/api/proof/DEL-301', undefined, await manager())).body.image).not.toBe(other.image);
  });
  it('answers a malformed action with an error, not a crash', async () => {
    expect((await call('/api/action', null, await manager())).status).toBe(400);
    expect((await call('/api/action', { type: 'saveVehicle' }, await manager())).status).toBe(400);
  });
});

describe('live updates', () => {
  it('sends the fleet only when something changed', async () => {
    const cookie = await manager();
    const first = (await call('/api/state', undefined, cookie)).body;
    const again = (await call(`/api/state?since=${first.version}`, undefined, cookie)).body;
    expect(again).toMatchObject({ version: first.version });
    expect(again.state).toBeUndefined();
    const acted = await call('/api/action', { type: 'setPace', pace: 60 }, cookie);
    expect(acted.body.state.pace).toBe(60);
    const after = (await call(`/api/state?since=${first.version}`, undefined, cookie)).body;
    expect(after.state.pace).toBe(60);
    expect(after.version).toBeGreaterThan(first.version);
  });
});

describe('several copies of the server on one database', () => {
  const listen = async (copy: ReturnType<typeof createApp>) => {
    await new Promise<void>(done => copy.server.listen(0, '127.0.0.1', done));
    return `http://127.0.0.1:${(copy.server.address() as AddressInfo).port}`;
  };
  it('never lets two dispatchers give away the same truck', async () => {
    const other = start(), first = url, second = await listen(other), cookie = await manager();
    const assign = (deliveryId: string, driverId: string, base: string) => fetch(base + '/api/action', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'assign', deliveryId, driverId, vehicleId: 'V-105' }) });
    const answers = await Promise.all([assign('DEL-303', 'D-201', first), assign('DEL-304', 'D-203', second)]);
    expect(answers.map(r => r.status).sort()).toEqual([200, 409]);
    const { body } = await call('/api/state', undefined, cookie);
    expect(body.state.deliveries.filter((d: { assignedVehicleId: string; status: string }) => d.assignedVehicleId === 'V-105' && d.status === 'Assigned')).toHaveLength(1);
    other.close();
  });
  it('counts wrong passwords across copies', async () => {
    const other = start(), second = await listen(other);
    const attempt = (base: string) => fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@cargocloud.com', password: 'nope' }) });
    for (const base of [url, second, url, second, url]) expect((await attempt(base)).status).toBe(401);
    expect((await attempt(second)).status).toBe(429);
    other.close();
  });
});

it('keeps the road of a finished delivery out of every refresh, but still shows it when asked', async () => {
  const cookie = await manager();
  const road = (s: { deliveries: { id: string; path: unknown[] }[] }, id: string) => s.deliveries.find(d => d.id === id)!.path;
  const before = (await call('/api/state', undefined, cookie)).body.state;
  const { trackToken, path } = before.deliveries.find((d: { id: string }) => d.id === 'DEL-302');
  expect(path.length).toBeGreaterThan(2);
  await call('/api/action', { type: 'deliver', deliveryId: 'DEL-302' }, cookie);
  await call('/api/action', { type: 'setPace', pace: 10 }, cookie);
  expect(road((await call('/api/state', undefined, cookie)).body.state, 'DEL-302')).toEqual([]);
  expect((await call('/api/path/DEL-302', undefined, cookie)).body.path).toEqual(path);
  expect((await call(`/api/track/${trackToken}`)).body).toMatchObject({ status: 'Delivered', path });
  expect((await call('/api/path/DEL-302', undefined, await driver())).status).toBe(404);
  expect((await call('/api/path/DEL-302')).status).toBe(401);
});
