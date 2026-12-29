import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { seed } from '../src/data/seed.ts';
import type { User } from '../src/data/types.ts';
import type { FleetState } from '../src/domain/fleet.ts';

// column -> t(ext), n(umber) or j(son)
const TABLES = {
  vehicles: { id: 't', registrationNumber: 't', type: 't', capacity: 'n', fuelType: 't', status: 't', insuranceExpiry: 't', pollutionCertificateExpiry: 't', location: 'j', mileage: 'n' },
  drivers: { id: 't', name: 't', phone: 't', email: 't', licenseNumber: 't', licenseExpiry: 't', assignedVehicleId: 't', performanceScore: 'n', status: 't' },
  deliveries: { id: 't', from: 'j', to: 'j', path: 'j', km: 'n', packageWeight: 'n', priority: 't', deliveryDate: 't', status: 't', assignedDriverId: 't', assignedVehicleId: 't', travelledKm: 'n', departedAt: 'n', gps: 'j', trackToken: 't', receivedBy: 't', deliveredAt: 't' },
  fuelRecords: { id: 't', vehicleId: 't', date: 't', fuelQuantity: 'n', costPerUnit: 'n', totalCost: 'n', odometerReading: 'n' },
  serviceRecords: { id: 't', vehicleId: 't', serviceDate: 't', serviceType: 't', cost: 'n', status: 't', description: 't' },
  notifications: { id: 't', message: 't', timestamp: 't', status: 't', type: 't' },
} as const;
type Table = keyof typeof TABLES;
const names = Object.keys(TABLES) as Table[];
const q = (s: string) => `"${s}"`;

export function openDatabase(file: string, password: string) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON');
  for (const t of names) {
    const cols = Object.entries(TABLES[t]).map(([c, kind]) => `${q(c)} ${kind === 'n' ? 'REAL' : 'TEXT'}${c === 'id' ? ' PRIMARY KEY' : ''}`);
    db.exec(`CREATE TABLE IF NOT EXISTS ${q(t)} (${cols.join(', ')})`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, driverId TEXT, salt TEXT NOT NULL, hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires REAL NOT NULL);
    CREATE TABLE IF NOT EXISTS proofs (deliveryId TEXT PRIMARY KEY, image TEXT NOT NULL, at TEXT NOT NULL);
  `);

  const transaction = (work: () => void) => {
    db.exec('BEGIN');
    try { work(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  };

  /** Writes only the rows that differ between two states. */
  function save(before: Partial<FleetState>, after: FleetState) {
    transaction(() => {
      for (const t of names) {
        if (before[t] === after[t]) continue;
        const cols = Object.keys(TABLES[t]) as string[];
        const upsert = db.prepare(`INSERT INTO ${q(t)} (${cols.map(q).join(',')}) VALUES (${cols.map(() => '?').join(',')})
          ON CONFLICT(id) DO UPDATE SET ${cols.filter(c => c !== 'id').map(c => `${q(c)}=excluded.${q(c)}`).join(',')}`);
        const old = new Map<string, object>((before[t] ?? []).map(r => [r.id, r]));
        for (const row of after[t]) {
          if (old.get(row.id) !== row) {
            const values = row as unknown as Record<string, unknown>;
            upsert.run(...cols.map(c => {
              const v = values[c] ?? null;
              return (TABLES[t] as Record<string, string>)[c] === 'j' && v !== null ? JSON.stringify(v) : (v as string | number | null);
            }));
          }
          old.delete(row.id);
        }
        for (const id of old.keys()) db.prepare(`DELETE FROM ${q(t)} WHERE id = ?`).run(id);
      }
      db.prepare("INSERT OR REPLACE INTO settings VALUES ('pace', ?)").run(String(after.pace));
    });
  }

  function load(): FleetState {
    const state = { pace: Number(db.prepare("SELECT value FROM settings WHERE key = 'pace'").get()?.value ?? 10) } as FleetState;
    for (const t of names) {
      const order = t === 'notifications' ? 'timestamp DESC, rowid DESC' : 'rowid';
      (state as unknown as Record<string, unknown>)[t] = db.prepare(`SELECT * FROM ${q(t)} ORDER BY ${order}`).all().map(row =>
        Object.fromEntries(Object.entries(row).map(([c, v]) => [c, (TABLES[t] as Record<string, string>)[c] === 'j' && v ? JSON.parse(v as string) : v])));
    }
    return state;
  }

  const hashOf = (secret: string, salt: string) => scryptSync(secret, salt, 32).toString('hex');
  const removeDriver = (driverId: string) => { db.prepare('DELETE FROM users WHERE driverId = ?').run(driverId); };
  function setUser(user: Omit<User, 'id'>, secret: string) {
    const salt = randomBytes(16).toString('hex');
    // Together, so a refused email leaves the old login working.
    transaction(() => {
      if (user.driverId) removeDriver(user.driverId);
      db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run(randomBytes(8).toString('hex'), user.email.toLowerCase(), user.name, user.role, user.driverId, salt, hashOf(secret, salt));
    });
  }
  const publicUser = (r: Record<string, unknown>) => ({ id: r.id, email: r.email, name: r.name, role: r.role, driverId: r.driverId }) as User;

  function verify(email: string, secret: string): User | null {
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
    // Hash even for unknown emails, so response time does not reveal which accounts exist.
    const hash = Buffer.from(hashOf(secret, (row?.salt as string) ?? 'none'), 'hex');
    return row && timingSafeEqual(hash, Buffer.from(row.hash as string, 'hex')) ? publicUser(row) : null;
  }

  function reset() {
    transaction(() => {
      for (const t of [...names, 'sessions', 'users', 'proofs', 'settings']) db.exec(`DELETE FROM ${q(t)}`);
    });
    save({}, seed(Date.now()));
    setUser({ email: 'admin@cargocloud.com', name: 'System Admin', role: 'ADMIN', driverId: null }, password);
    setUser({ email: 'manager@cargocloud.com', name: 'Vikram Oberoi', role: 'FLEET_MANAGER', driverId: null }, password);
    setUser({ email: 'driver@cargocloud.com', name: 'Rajesh Kumar', role: 'DRIVER', driverId: 'D-201' }, password);
  }
  if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) reset();

  return {
    load, save, verify, setUser, removeDriver, reset,
    createSession(userId: string) {
      db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
      const token = randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(token, userId, Date.now() + 7 * 86_400_000);
      return token;
    },
    sessionUser(token: string): User | null {
      const row = db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.userId WHERE s.token = ? AND s.expires > ?').get(token, Date.now());
      return row ? publicUser(row) : null;
    },
    endSession: (token: string) => { db.prepare('DELETE FROM sessions WHERE token = ?').run(token); },
    saveProof: (id: string, image: string) => { db.prepare('INSERT OR REPLACE INTO proofs VALUES (?,?,?)').run(id, image, new Date().toISOString()); },
    proof: (id: string) => db.prepare('SELECT image FROM proofs WHERE deliveryId = ?').get(id)?.image as string | undefined,
    close: () => db.close(),
  };
}
