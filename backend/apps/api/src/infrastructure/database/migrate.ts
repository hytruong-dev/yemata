import { readFileSync } from 'fs';
import { resolve } from 'path';
import { Pool } from 'pg';
import { loadMonorepoEnv } from './load-env';

loadMonorepoEnv();

async function runMigrations() {
  const databaseUrl =
    process.env.DIRECT_URL ||
    process.env.DATABASE_URL ||
    'postgresql://zomate:zomate_secret@localhost:5432/zomate';
  const useSsl =
    databaseUrl.includes('supabase.co') ||
    databaseUrl.includes('supabase.com') ||
    databaseUrl.includes('sslmode=require') ||
    process.env.DATABASE_SSL === 'true';

  const pool = new Pool({
    connectionString: databaseUrl,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  try {
    const sqlPath = resolve(__dirname, '../../../drizzle/0001_initial_schema.sql');
    const sql = readFileSync(sqlPath, 'utf-8');
    console.log(`[ZÔMATE DB] Applying migration: ${sqlPath}`);
    await pool.query(sql);
    console.log('[ZÔMATE DB] Migration 0001_initial_schema.sql applied successfully.');
  } finally {
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('[ZÔMATE DB] Migration failed:', err);
  process.exit(1);
});

