import { createClient } from '@libsql/client/web';
import { createApp } from './app.ts';

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} in the Vercel project settings.`);
  return value;
};

/** The same API as `npm run server`, as a Vercel function on a hosted Turso database. */
export default createApp({
  client: createClient({ url: need('TURSO_DATABASE_URL'), authToken: need('TURSO_AUTH_TOKEN') }),
  password: need('DEMO_PASSWORD'),
  ai: 'https://cargocloud-ai.vercel.app',
}).handler;
