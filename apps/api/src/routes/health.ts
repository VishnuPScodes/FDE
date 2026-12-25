import { Hono } from 'hono';
import type { AppEnv } from '../index';
import { getSupabaseAdmin } from '../lib/supabase';

export const healthRouter = new Hono<AppEnv>();

healthRouter.get('/', (c) => {
  return c.json({
    status: 'ok',
    environment: c.env.ENVIRONMENT || 'unknown',
    timestamp: new Date().toISOString(),
    version: '0.0.1',
  });
});

/** Whether the API's key can really read the database. A key without service access sees no profiles, so it shows up here. */
healthRouter.get('/db', async (c) => {
  const { count, error } = await getSupabaseAdmin(c).from('profiles').select('id', { count: 'exact', head: true });
  const database = error ? 'error' : count ? 'ok' : 'no access';
  return c.json({ database }, database === 'ok' ? 200 : 503);
});
