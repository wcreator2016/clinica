import { Controller, Get, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Publica } from './auth/auth.guard';
import { intervaloVencimientos } from './citas/tarea-vencimientos';
import { pulso } from './comun/observabilidad';
import { BaseDatos } from './db/db.module';

@Controller('salud')
export class SaludController {
  constructor(private readonly base: BaseDatos) {}

  /**
   * Para el vigilante externo (O6): 200 si todo va bien; 503 si no llega a la base, si hubo reservas
   * fallidas o demasiados errores en los últimos 15 minutos, o si la tarea de vencimientos se detuvo.
   * No muestra datos de nadie: solo cuentas, rutas como patrón y la hora de la última pasada.
   */
  @Publica()
  @Get()
  async salud(@Res({ passthrough: true }) respuesta: FastifyReply) {
    try {
      await this.base.pool.query('select 1');
    } catch {
      respuesta.status(503);
      return { estado: 'degradado', problemas: ['base_de_datos'] };
    }
    const p = pulso(intervaloVencimientos() > 0);
    if (p.estado !== 'ok') respuesta.status(503);
    return p;
  }
}
