import { Global, Inject, Injectable, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, PoolClient } from 'pg';
import * as schema from './schema';

export type Db = NodePgDatabase<typeof schema>;

export const URL_BASE_DATOS = Symbol('URL_BASE_DATOS');

/**
 * Acceso a PostgreSQL. `db` sirve para consultas sueltas; `transaccion`
 * abre una transacción en una conexión propia, para las operaciones que
 * bloquean filas (reservas, cupo, idempotencia).
 */
@Injectable()
export class BaseDatos implements OnApplicationShutdown {
  readonly pool: Pool;
  readonly db: Db;

  constructor(@Inject(URL_BASE_DATOS) url: string) {
    this.pool = new Pool({ connectionString: url, max: 20 });
    // Si PostgreSQL se reinicia, las conexiones libres fallan. Sin este oyente se caería la API entera;
    // así el pool las descarta y abre otras.
    this.pool.on('error', (e) => new Logger('BaseDatos').warn(`Conexión libre perdida: ${e.message}`));
    this.db = drizzle(this.pool, { schema, casing: 'snake_case' });
  }

  async transaccion<T>(trabajo: (cliente: PoolClient) => Promise<T>): Promise<T> {
    const cliente = await this.pool.connect();
    try {
      await cliente.query('begin');
      const resultado = await trabajo(cliente);
      await cliente.query('commit');
      return resultado;
    } catch (error) {
      await cliente.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      cliente.release();
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}

@Global()
@Module({})
export class DbModule {
  static con(url: string) {
    return {
      module: DbModule,
      providers: [{ provide: URL_BASE_DATOS, useValue: url }, BaseDatos],
      exports: [BaseDatos],
    };
  }
}
