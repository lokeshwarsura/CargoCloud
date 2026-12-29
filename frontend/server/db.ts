import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Client, InStatement, InValue, ResultSet, Transaction } from '@libsql/client';
import { seed } from '../src/data/seed.ts';
import type { User } from '../src/data/types.ts';
import type { FleetState } from '../src/domain/fleet.ts';

// column -> t(ext), n(umber) or j(son)
const TABLES = {
  vehicles: { id: 't', registrationNumber: 't', type: 't', capacity: 'n', fuelType: 't', status: 't', insuranceExpiry: 't', pollutionCertificateExpiry: 't', location: 'j', mileage: 'n' },
  drivers: { id: 't', name: 't', phone: 't', email: 't', licenseNumber: 't', licenseExpiry: 't', assignedVehicleId: 't', performanceScore: 'n', status: 't' },
  deliveries: { id: 't', from: 'j', to: 'j', path: 'j', km: 'n', packageWeight: 'n', priority: 't', deliveryDate: 't', status: 't', assignedDriverId: 't', assignedVehicleId: 't', travelledKm: 'n', departedAt: 'n', gps: 'j', log: 'j', trackToken: 't', receivedBy: 't', deliveredAt: 't' },
  fuelRecords: { id: 't', vehicleId: 't', date: 't', fuelQuantity: 'n', costPerUnit: 'n', totalCost: 'n', odometerReading: 'n', fullTank: 'n' },
  serviceRecords: { id: 't', vehicleId: 't', serviceDate: 't', serviceType: 't', cost: 'n', status: 't', description: 't' },
  notifications: { id: 't', message: 't', timestamp: 't', status: 't', type: 't' },
} as const;
type Table = keyof typeof TABLES;
const names = Object.keys(TABLES) as Table[];
const q = (s: string) => `"${s}"`;

type Row = Record<string, InValue>;
type Source = Client | Transaction;
export interface Snapshot { state: FleetState; version: number }

const rowsOf = (r: ResultSet) => r.rows.map(row => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])) as Row);
const readAll = (from: Source, statements: InStatement[]) => ('transaction' in from ? from.batch(statements, 'read') : from.batch(statements));
const VERSION = "SELECT value FROM settings WHERE key = 'version'";
const BUMP = "INSERT INTO settings VALUES ('version', '1') ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1";

/**
 * The fleet in SQLite: a file on this computer, or a hosted Turso database.
 * Nothing is remembered between calls, so any number of server copies can share it.
 */
export function openDatabase(client: Client, password: string) {
  const one = async (sql: string, ...args: InValue[]) => rowsOf(await client.execute({ sql, args }))[0] as Row | undefined;

  let queue: Promise<unknown> = Promise.resolve();
  /** Runs `work` alone on the database; everything in it is kept, or nothing is. */
  function transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    const attempt = async (left: number): Promise<T> => {
      let tx: Transaction | undefined;
      try {
        tx = await client.transaction('write');
        const result = await work(tx);
        await tx.commit();
        return result;
      } catch (e) {
        tx?.close();
        // Another copy of the server is writing: wait for it and start again from fresh data.
        if (left && /SQLITE_BUSY|database is locked/i.test(String(e))) {
          await new Promise(done => setTimeout(done, 40 + Math.random() * 120));
          return attempt(left - 1);
        }
        throw e;
      } finally {
        tx?.close();
      }
    };
    const result = queue.then(() => attempt(20));
    queue = result.catch(() => {});
    return result;
  }

  /** Rows as saved, with JSON columns read back into objects. */
  const parse = (t: Table, rows: Row[]) => {
    const kinds = TABLES[t] as Record<string, string>;
    return rows.map(row => Object.fromEntries(Object.entries(row).map(([c, v]) => [c, kinds[c] === 'j' && v ? JSON.parse(v as string) : v])));
  };
  // Finished deliveries stay for ever, so their road is only read when someone opens one.
  const columns = (t: Table) => (t === 'deliveries' ? Object.keys(TABLES[t]).map(c => (c === 'path' ? `CASE WHEN status = 'Delivered' THEN '[]' ELSE "path" END AS "path"` : q(c))).join(',') : '*');

  async function load(from: Source = client): Promise<Snapshot> {
    const results = await readAll(from, [
      "SELECT key, value FROM settings",
      ...names.map(t => `SELECT ${columns(t)} FROM ${q(t)} ORDER BY ${t === 'notifications' ? 'timestamp DESC, rowid DESC' : 'rowid'}`),
    ]);
    const settings = Object.fromEntries(rowsOf(results[0]).map(r => [r.key, r.value]));
    const state: Record<string, unknown> = { pace: Number(settings.pace ?? 10) };
    names.forEach((t, i) => { state[t] = parse(t, rowsOf(results[i + 1])); });
    return { state: state as unknown as FleetState, version: Number(settings.version ?? 0) };
  }

  /** Writes only the rows that differ between two states. A delivery's road never changes, so it is only written once. */
  async function save(tx: Transaction, before: Partial<FleetState>, after: FleetState) {
    const writes: InStatement[] = [];
    for (const t of names) {
      if (before[t] === after[t]) continue;
      const kinds = TABLES[t] as Record<string, string>, cols = Object.keys(kinds);
      const sql = `INSERT INTO ${q(t)} (${cols.map(q).join(',')}) VALUES (${cols.map(() => '?').join(',')})
        ON CONFLICT(id) DO UPDATE SET ${cols.filter(c => c !== 'id' && c !== 'path').map(c => `${q(c)}=excluded.${q(c)}`).join(',')}`;
      const old = new Map<string, object>((before[t] ?? []).map(r => [r.id, r]));
      for (const row of after[t]) {
        if (old.get(row.id) !== row) {
          const values = row as unknown as Record<string, unknown>;
          writes.push({ sql, args: cols.map(c => { const v = values[c] ?? null; return kinds[c] === 'j' && v !== null ? JSON.stringify(v) : (v as InValue); }) });
        }
        old.delete(row.id);
      }
      for (const id of old.keys()) writes.push({ sql: `DELETE FROM ${q(t)} WHERE id = ?`, args: [id] });
    }
    writes.push({ sql: "INSERT OR REPLACE INTO settings VALUES ('pace', ?)", args: [String(after.pace)] }, BUMP);
    await tx.batch(writes);
  }

  const hashOf = (secret: string, salt: string) => scryptSync(secret, salt, 32).toString('hex');
  const removeDriver = async (tx: Transaction, driverId: string) => {
    await tx.batch([
      { sql: 'DELETE FROM sessions WHERE userId IN (SELECT id FROM users WHERE driverId = ?)', args: [driverId] },
      { sql: 'DELETE FROM users WHERE driverId = ?', args: [driverId] },
    ]);
  };
  const addUser = (user: Omit<User, 'id'>, secret: string): InStatement => {
    const salt = randomBytes(16).toString('hex');
    return { sql: 'INSERT INTO users VALUES (?,?,?,?,?,?,?)', args: [randomBytes(8).toString('hex'), user.email.toLowerCase(), user.name, user.role, user.driverId, salt, hashOf(secret, salt)] };
  };
  const publicUser = (r: Row) => ({ id: r.id, email: r.email, name: r.name, role: r.role, driverId: r.driverId }) as User;

  async function fill(tx: Transaction) {
    await tx.batch([...names, 'sessions', 'users', 'proofs', 'failures'].map(t => `DELETE FROM ${q(t)}`));
    await save(tx, {}, seed(Date.now()));
    await tx.batch([
      addUser({ email: 'admin@cargocloud.com', name: 'System Admin', role: 'ADMIN', driverId: null }, password),
      addUser({ email: 'manager@cargocloud.com', name: 'Vikram Oberoi', role: 'FLEET_MANAGER', driverId: null }, password),
      addUser({ email: 'driver@cargocloud.com', name: 'Rajesh Kumar', role: 'DRIVER', driverId: 'D-201' }, password),
    ]);
  }

  async function prepare() {
    const empty = async (from: Source) => !(await from.execute('SELECT 1 FROM users LIMIT 1')).rows.length;
    await transaction(async tx => {
      await tx.batch([
        ...names.map(t => `CREATE TABLE IF NOT EXISTS ${q(t)} (${Object.entries(TABLES[t]).map(([c, kind]) => `${q(c)} ${kind === 'n' ? 'REAL' : 'TEXT'}${c === 'id' ? ' PRIMARY KEY' : ''}`).join(', ')})`),
        'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)',
        'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, driverId TEXT, salt TEXT NOT NULL, hash TEXT NOT NULL)',
        'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires REAL NOT NULL)',
        'CREATE TABLE IF NOT EXISTS proofs (deliveryId TEXT PRIMARY KEY, image TEXT NOT NULL, at TEXT NOT NULL)',
        'CREATE TABLE IF NOT EXISTS failures (email TEXT PRIMARY KEY, count REAL NOT NULL, until REAL NOT NULL)',
      ]);
      // A database from an older version gains the columns added since.
      const existing = await tx.batch(names.map(t => `SELECT name FROM pragma_table_info('${t}')`));
      const missing = names.flatMap((t, i) => {
        const have = new Set(rowsOf(existing[i]).map(r => r.name));
        return Object.entries(TABLES[t]).filter(([c]) => !have.has(c)).map(([c, kind]) => `ALTER TABLE ${q(t)} ADD COLUMN ${q(c)} ${kind === 'n' ? 'REAL' : 'TEXT'}`);
      });
      if (missing.length) await tx.batch(missing);
      await tx.execute('CREATE INDEX IF NOT EXISTS deliveries_by_token ON deliveries (trackToken)');
      if (await empty(tx)) await fill(tx);
    });
  }
  let prepared: Promise<void> | undefined;

  return {
    /** Creates the tables and sample data the first time; a failed attempt is tried again on the next request. */
    ready: () => (prepared ??= prepare().catch(e => { prepared = undefined; throw e; })),
    transaction, load, save, removeDriver,
    reset: () => transaction(fill),
    async verify(email: string, secret: string): Promise<User | null> {
      const row = await one('SELECT * FROM users WHERE email = ?', email.toLowerCase());
      // Hash even for unknown emails, so response time does not reveal which accounts exist.
      const hash = Buffer.from(hashOf(secret, (row?.salt as string) ?? 'none'), 'hex');
      return row && timingSafeEqual(hash, Buffer.from(row.hash as string, 'hex')) ? publicUser(row) : null;
    },
    setUser: (user: Omit<User, 'id'>, secret: string) => transaction(async tx => {
      if (user.driverId) await removeDriver(tx, user.driverId);
      await tx.execute(addUser(user, secret));
    }),
    async locked(email: string) {
      return !!(await one('SELECT 1 AS hit FROM failures WHERE email = ? AND count >= 5 AND until > ?', email, Date.now()));
    },
    failed: (email: string) => transaction(async tx => {
      const now = Date.now();
      await tx.batch([
        { sql: 'DELETE FROM failures WHERE until <= ?', args: [now] },
        { sql: 'INSERT INTO failures VALUES (?, 1, ?) ON CONFLICT(email) DO UPDATE SET count = count + 1, until = excluded.until', args: [email, now + 60_000] },
      ]);
    }),
    createSession: (userId: string, email: string) => transaction(async tx => {
      const token = randomBytes(32).toString('hex');
      await tx.batch([
        { sql: 'DELETE FROM failures WHERE email = ?', args: [email] },
        { sql: 'DELETE FROM sessions WHERE expires < ?', args: [Date.now()] },
        { sql: 'INSERT INTO sessions VALUES (?,?,?)', args: [token, userId, Date.now() + 7 * 86_400_000] },
      ]);
      return token;
    }),
    /** Who is signed in, and how new the data is, in one trip to the database. */
    async session(token: string): Promise<{ user: User | null; version: number }> {
      const [who, version] = (await readAll(client, [
        { sql: 'SELECT u.* FROM sessions s JOIN users u ON u.id = s.userId WHERE s.token = ? AND s.expires > ?', args: [token, Date.now()] }, VERSION,
      ])).map(rowsOf);
      return { user: who[0] ? publicUser(who[0]) : null, version: Number(version[0]?.value ?? 0) };
    },
    endSession: (token: string) => transaction(async tx => { await tx.execute({ sql: 'DELETE FROM sessions WHERE token = ?', args: [token] }); }),
    saveProof: async (tx: Transaction, id: string, image: string) => { await tx.execute({ sql: 'INSERT OR REPLACE INTO proofs VALUES (?,?,?)', args: [id, image, new Date().toISOString()] }); },
    proof: async (id: string) => (await one('SELECT image FROM proofs WHERE deliveryId = ?', id))?.image as string | undefined,
    path: async (id: string) => JSON.parse(((await one('SELECT path FROM deliveries WHERE id = ?', id))?.path as string | undefined) ?? '[]') as [number, number][],
    /** Just the delivery a tracking link is for, and its truck: customers' pages ask for this every few seconds. */
    async tracked(token: string): Promise<FleetState> {
      const [pace, deliveries, vehicles] = (await readAll(client, [
        "SELECT value FROM settings WHERE key = 'pace'",
        { sql: 'SELECT * FROM deliveries WHERE trackToken = ?', args: [token] },
        { sql: 'SELECT * FROM vehicles WHERE id IN (SELECT assignedVehicleId FROM deliveries WHERE trackToken = ?)', args: [token] },
      ])).map(rowsOf);
      return { pace: Number(pace[0]?.value ?? 10), deliveries: parse('deliveries', deliveries), vehicles: parse('vehicles', vehicles), drivers: [], fuelRecords: [], serviceRecords: [], notifications: [] } as unknown as FleetState;
    },
    close: () => client.close(),
  };
}
