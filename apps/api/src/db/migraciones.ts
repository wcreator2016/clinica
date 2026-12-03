import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

/** Carpeta `apps/api/drizzle`, tanto desde `src` como desde `dist`. */
export const carpetaMigraciones = path.resolve(__dirname, '..', '..', 'drizzle');

export async function aplicarMigraciones(databaseUrl: string): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: carpetaMigraciones });
  } finally {
    await pool.end();
  }
}
