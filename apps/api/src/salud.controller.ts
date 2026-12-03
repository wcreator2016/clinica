import { Controller, Get } from '@nestjs/common';
import { Publica } from './auth/auth.guard';
import { BaseDatos } from './db/db.module';

@Controller('salud')
export class SaludController {
  constructor(private readonly base: BaseDatos) {}

  /** Comprueba que la API responde y llega a la base de datos. */
  @Publica()
  @Get()
  async salud() {
    await this.base.pool.query('select 1');
    return { estado: 'ok' };
  }
}
