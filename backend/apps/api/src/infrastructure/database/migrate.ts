import { readdirSync, readFileSync } from 'fs';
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
    const drizzleDir = resolve(__dirname, '../../../drizzle');
    const files = readdirSync(drizzleDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const sqlPath = resolve(drizzleDir, file);
      const sql = readFileSync(sqlPath, 'utf-8');
      console.log(`[ZÔMATE DB] Applying migration: ${file}`);
      await pool.query(sql);
      console.log(`[ZÔMATE DB] Migration ${file} applied successfully.`);
    }
  } finally {
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('[ZÔMATE DB] Migration failed:', err);
  process.exit(1);
});
