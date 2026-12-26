import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { puntuar, TELEFONOS } from '../citas/avisos';
import { ErrorNegocio } from '../comun/errores';
import { BaseDatos } from '../db/db.module';

const DESTINOS = ['pacientes', 'profesionales', 'negocios', 'todos'] as const;
type Destino = (typeof DESTINOS)[number];

const esquemaAlcance = z.object({
  destino: z.enum(DESTINOS),
  ciudad: z.string().trim().max(80).optional().transform((c) => c || null),
});

const esquemaComunicado = esquemaAlcance.extend({
  titulo: z.string().trim().min(4, 'Escribe un título.').max(80, 'El título puede tener como máximo 80 caracteres.'),
  cuerpo: z.string().trim().min(10, 'Escribe el aviso (al menos 10 caracteres).').max(600, 'El aviso puede tener como máximo 600 caracteres.'),
  /** Cuántas personas vio el administrador al confirmar: si cambió entre tanto, se le vuelve a preguntar. */
  esperados: z.number().int().min(0),
});

/**
 * Quiénes reciben un aviso general. La ciudad es la de residencia del paciente, la de algún consultorio
 * del profesional, y la del establecimiento, sede o zona del negocio. Parámetros: $1 ciudad (o nulo).
 */
function sqlDestinatarios(destino: Destino): string {
  const enCiudad = (expr: string) => `($1::text is null or ${expr})`;
  const pacientes = `select u.id from usuario u left join paciente p on p.usuario_id = u.id
     where u.rol = 'paciente' and ${enCiudad(`lower(p.ciudad) = lower($1)`)}`;
  const profesionales = `select u.id from usuario u where u.rol = 'medico' and ${enCiudad(`exists (
       select 1 from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
        where mc.medico_id = u.id and lower(co.ciudad) = lower($1))`)}`;
  const negocios = `select u.id from usuario u join negocio n on n.usuario_id = u.id
     where u.rol = 'negocio' and n.estado = 'aprobado' and ${enCiudad(`(
       exists (select 1 from establecimiento e where e.id = n.establecimiento_id and lower(e.ciudad) = lower($1))
       or exists (select 1 from consultorio co where co.clinica_id = n.clinica_id and lower(co.ciudad) = lower($1))
       or exists (select 1 from proveedor pr where pr.usuario_id = n.usuario_id and lower(pr.ciudad) = lower($1)))`)}`;
  const partes = { pacientes: [pacientes], profesionales: [profesionales], negocios: [negocios], todos: [pacientes, profesionales, negocios] };
  return partes[destino].join(' union ');
}

/** Herramientas del equipo de Sanu: formularios de contacto sin cuenta y avisos generales. */
@Roles('admin')
@Controller('admin')
export class EquipoController {
  constructor(private readonly base: BaseDatos) {}

  /** Formularios de ayuda de personas sin cuenta, pendientes primero. Se responden por correo. */
  @Get('contactos')
  async contactos() {
    const { rows } = await this.base.pool.query<{
      id: string;
      motivo: string;
      nombre: string;
      correo: string;
      mensaje: string;
      atendido_en: Date | null;
      creado_en: Date;
    }>(
      `select id, motivo, nombre, correo, mensaje, atendido_en, creado_en from mensaje_contacto
        where usuario_id is null and (atendido_en is null or atendido_en > now() - interval '30 days')
        order by atendido_en is not null, creado_en desc limit 200`,
    );
    return rows.map((r) => ({
      id: r.id,
      motivo: r.motivo,
      nombre: r.nombre,
      correo: r.correo,
      mensaje: r.mensaje,
      atendidoEn: r.atendido_en?.toISOString() ?? null,
      creadoEn: r.creado_en.toISOString(),
    }));
  }

  @Post('contactos/:id/atendido')
  @HttpCode(204)
  async atendido(@Param('id', ParseUUIDPipe) id: string) {
    await this.base.pool.query(`update mensaje_contacto set atendido_en = coalesce(atendido_en, now()) where id = $1`, [id]);
  }

  /**
   * Cuántas personas recibirían un aviso general, para confirmarlo antes de enviarlo, y las ciudades
   * que se pueden elegir (las de consultorios, negocios y pacientes, de la más a la menos frecuente).
   */
  @Get('comunicados/alcance')
  async alcance(@Query() consulta: unknown) {
    const { destino, ciudad } = esquemaAlcance.parse(consulta);
    const [alcance, ciudades] = await Promise.all([
      this.base.pool.query<{ n: number }>(`select count(*)::int as n from (${sqlDestinatarios(destino)}) d`, [ciudad]),
      this.base.pool.query<{ ciudad: string }>(
        `select min(ciudad) as ciudad from (
           select ciudad from consultorio union all select ciudad from establecimiento
           union all select ciudad from proveedor union all select ciudad from paciente) c
          where nullif(trim(ciudad), '') is not null group by lower(trim(ciudad)) order by count(*) desc, 1 limit 200`,
      ),
    ]);
    return { personas: alcance.rows[0].n, ciudades: ciudades.rows.map((r) => r.ciudad) };
  }

  /** Los últimos avisos generales enviados. */
  @Get('comunicados')
  async historial() {
    const { rows } = await this.base.pool.query<{
      id: string;
      destino: Destino;
      ciudad: string | null;
      titulo: string;
      cuerpo: string;
      enviados: number;
      creado_en: Date;
      autor: string | null;
    }>(
      `select c.id, c.destino, c.ciudad, c.titulo, c.cuerpo, c.enviados, c.creado_en, u.nombre as autor
         from comunicado c left join usuario u on u.id = c.autor_id order by c.creado_en desc limit 50`,
    );
    return rows.map((r) => ({
      id: r.id,
      destino: r.destino,
      ciudad: r.ciudad,
      titulo: r.titulo,
      cuerpo: r.cuerpo,
      enviados: r.enviados,
      autor: r.autor,
      creadoEn: r.creado_en.toISOString(),
    }));
  }

  /** Envía un aviso general: llega a la sección Avisos de la Bandeja de cada destinatario. */
  @Post('comunicados')
  async enviar(@Usuario() admin: UsuarioSesion, @Body() cuerpo: unknown) {
    const datos = esquemaComunicado.parse(cuerpo);
    return this.base.transaccion(async (c) => {
      const { rows: ids } = await c.query<{ id: string }>(sqlDestinatarios(datos.destino), [datos.ciudad]);
      if (ids.length === 0) throw new ErrorNegocio('sin_destinatarios', 'Nadie recibiría este aviso. Revisa el grupo y la ciudad.');
      if (ids.length !== datos.esperados) {
        throw new ErrorNegocio(
          'alcance_cambio',
          `Ahora lo recibirían ${ids.length} personas, no ${datos.esperados}. Revísalo y vuelve a confirmar.`,
          HttpStatus.CONFLICT,
        );
      }
      const texto = puntuar(datos.cuerpo);
      const { rows } = await c.query<{ id: string; creado_en: Date }>(
        `insert into comunicado (autor_id, destino, ciudad, titulo, cuerpo, enviados) values ($1, $2, $3, $4, $5, $6)
         returning id, creado_en`,
        [admin.id, datos.destino, datos.ciudad, datos.titulo, texto, ids.length],
      );
      const comunicado = rows[0];
      await c.query(
        `with nuevos as (
           insert into aviso (usuario_id, clave_evento, tipo, destino, titulo, cuerpo)
           select p.id, $1, 'equipo', 'equipo', $2, $3 from unnest($4::uuid[]) as p(id)
           on conflict (usuario_id, clave_evento) do nothing
           returning id, usuario_id)
         insert into envio_aviso (aviso_id, canal, dispositivo_id)
         select n.id, 'app', d.id from nuevos n join ${TELEFONOS} on d.usuario_id = n.usuario_id`,
        [`comunicado:${comunicado.id}`, datos.titulo, texto, ids.map((r) => r.id)],
      );
      return { id: comunicado.id, enviados: ids.length, creadoEn: comunicado.creado_en.toISOString() };
    });
  }
}
