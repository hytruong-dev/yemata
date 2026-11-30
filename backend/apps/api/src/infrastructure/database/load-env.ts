import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * Loads root `.env` (and local `apps/api/.env`) into process.env for CLI scripts
 * like `db:migrate` and `db:seed` without requiring extra runtime flags.
 */
export function loadMonorepoEnv(): void {
  const candidates = [
    resolve(__dirname, '../../../../../.env'),
    resolve(__dirname, '../../../.env'),
  ];

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    const raw = readFileSync(filePath, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

