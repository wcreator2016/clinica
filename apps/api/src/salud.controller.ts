import { Controller, Get, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Publica } from './auth/auth.guard';
import { intervaloVencimientos } from './citas/tarea-vencimientos';
import { Correo } from './comun/correo';
import { Telefono } from './comun/telefono';
import { pulso } from './comun/observabilidad';
import { BaseDatos } from './db/db.module';

@Controller('salud')
export class SaludController {
  constructor(
    private readonly base: BaseDatos,
    private readonly correo: Correo,
    private readonly telefono: Telefono,
  ) {}

  /**
   * Para el vigilante externo (O6): 200 si todo va bien; 503 si no llega a la base, si hubo reservas
   * fallidas o demasiados errores en los últimos 15 minutos, si la tarea de vencimientos se detuvo o si
   * hay correos o notificaciones sin salir desde hace más de 15 minutos (con el proveedor configurado).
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
    let correosAtrasados = 0;
    if (this.correo.configurado) {
      const { rows } = await this.base.pool.query<{ n: number }>(
        `select count(*)::int as n from envio_aviso e join aviso a on a.id = e.aviso_id
          where e.canal = 'correo' and e.estado in ('pendiente', 'enviando') and a.creado_en < now() - interval '15 minutes'`,
      );
      correosAtrasados = rows[0].n;
    }
    let telefonoAtrasados = 0;
    if (this.telefono.configurado) {
      const { rows } = await this.base.pool.query<{ n: number }>(
        `select (select count(*) from envio_aviso e join aviso a on a.id = e.aviso_id
                  where e.canal = 'app' and e.estado in ('pendiente', 'enviando') and a.creado_en < now() - interval '15 minutes')::int
              + (select count(*) from envio_mensaje where estado in ('pendiente', 'enviando') and creado_en < now() - interval '15 minutes')::int as n`,
      );
      telefonoAtrasados = rows[0].n;
    }
    const problemas = [...p.problemas];
    if (correosAtrasados) problemas.push('correos_atrasados');
    if (telefonoAtrasados) problemas.push('telefono_atrasados');
    const estado = correosAtrasados || telefonoAtrasados ? ('degradado' as const) : p.estado;
    const salida = { ...p, estado, problemas, correosAtrasados, telefonoAtrasados };
    if (salida.estado !== 'ok') respuesta.status(503);
    return salida;
  }
}
