import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import { createApp } from './app.ts';

const data = join(dirname(fileURLToPath(import.meta.url)), 'data');
mkdirSync(data, { recursive: true });

// One generated password for the three demo accounts, kept out of the source code.
const loginFile = join(data, 'logins.txt');
if (!existsSync(loginFile)) {
  const password = process.env.DEMO_PASSWORD ?? randomBytes(9).toString('base64url');
  writeFileSync(loginFile, `Demo accounts (all use the same password)\nmanager@cargocloud.com\ndriver@cargocloud.com\nadmin@cargocloud.com\npassword: ${password}\n`);
}
const password = /password: (\S+)/.exec(readFileSync(loginFile, 'utf8'))![1];

const port = Number(process.env.PORT ?? 4000);
createApp({ client: createClient({ url: pathToFileURL(join(data, 'cargocloud.db')).href }), password, ai: process.env.AI_URL ?? 'http://127.0.0.1:8000' }).server.listen(port, '127.0.0.1', () => {
  console.log(`CargoCloud server on http://127.0.0.1:${port}`);
  console.log(`Demo logins are in ${loginFile}`);
});
