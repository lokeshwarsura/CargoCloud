import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';

const dir = mkdtempSync(join(tmpdir(), 'fleet-'));
const options = { dbFile: join(dir, 'test.db'), password: 'test-password-1', pingMs: 50 };
let app: ReturnType<typeof createApp>, url: string;

async function open() {
  app = createApp(options);
  await new Promise<void>(done => app.server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
}
beforeAll(open);
afterAll(() => { app.close(); rmSync(dir, { recursive: true, force: true }); });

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
  it('keeps signalling when nothing changes, so a screen can tell a dead connection from a quiet one', async () => {
    const stop = new AbortController();
    const res = await fetch(url + '/api/events', { headers: { cookie: await manager() }, signal: stop.signal });
    let text = '';
    const read = (async () => { for await (const chunk of res.body!) { text += new TextDecoder().decode(chunk); if (text.includes('event: ping')) return true; } })();
    const heard = await Promise.race([read.catch(() => false), new Promise(done => setTimeout(() => done(false), 1000))]);
    stop.abort();
    expect(heard).toBe(true);
  });
});
