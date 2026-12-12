import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { crearAviso } from '../citas/avisos';
import { Almacen } from '../comun/almacen';
import { ErrorNegocio, PG_EXCLUSION, codigoPg } from '../comun/errores';
import { sqlHoyCaracas } from '../comun/suscripcion';
import { BaseDatos } from '../db/db.module';

/** Días de prueba gratis que recibe un profesional la primera vez que lo aprueban. */
export const DIAS_PRUEBA = 30;

const ESTADOS = ['pendiente', 'aprobado', 'rechazado', 'suspendido'] as const;

const esquemaLista = z.object({ estado: z.enum(ESTADOS).default('pendiente') });
const esquemaMotivoAnulacion = z.object({ motivo: z.string().trim().min(5, 'Explica por qué se anula el pago.').max(500) });
const esquemaMotivo = z.object({ motivo: z.string().trim().min(5, 'Explica el motivo: el profesional lo verá.').max(500) });

/** Último día cubierto por pagos de suscripción sin anular del profesional `m`. */
const sqlPagadoHasta = (m: string) =>
  `(select max(pa.periodo_hasta) from pago pa
     where pa.medico_id = ${m}.usuario_id and pa.concepto = 'suscripcion' and pa.anulado_en is null)`;

const fechaIso = z.iso.date('Escribe una fecha válida.');

const esquemaPago = z
  .object({
    monto: z.number().positive('El monto debe ser mayor que cero.').max(100_000),
    moneda: z.enum(['USD', 'VES']),
    metodo: z.enum(['pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro']),
    referencia: z.string().trim().max(120).optional(),
    fechaPago: fechaIso,
    periodoDesde: fechaIso,
    periodoHasta: fechaIso,
  })
  .refine((d) => d.periodoHasta >= d.periodoDesde, { message: 'El período termina antes de empezar.', path: ['periodoHasta'] })
  .refine((d) => Date.parse(d.periodoHasta) - Date.parse(d.periodoDesde) <= 400 * 86_400_000, {
    message: 'Un pago cubre como mucho un año.',
    path: ['periodoHasta'],
  });

const esquemaPorVencer = z.object({ dias: z.coerce.number().int().min(0).max(90).default(14) });

const COLUMNAS = `
  u.id, u.nombre, u.correo, u.telefono, u.creado_en as "registradoEn",
  m.estado, m.profesion as titulo, pf.nombre as profesion, m.cedula, m.matricula,
  m.documento is not null as documento, m.motivo_estado as motivo, m.revisado_en as "revisadoEn",
  to_char(m.prueba_hasta, 'YYYY-MM-DD') as "pruebaHasta",
  (select count(*)::int from medico_consultorio mc where mc.medico_id = m.usuario_id and mc.activo) as consultorios,
  to_char(${sqlPagadoHasta('m')}, 'YYYY-MM-DD') as "pagadoHasta",
  to_char(greatest(m.prueba_hasta, ${sqlPagadoHasta('m')}), 'YYYY-MM-DD') as "cubiertoHasta"`;

/**
 * Panel del equipo de Sanu: revisar a los profesionales que se registran y aprobarlos, rechazarlos
 * (con motivo) o suspenderlos. No da acceso a historiales clínicos.
 */
@Controller('admin')
@Roles('admin')
export class AdminController {
  constructor(
    private readonly base: BaseDatos,
    private readonly almacen: Almacen,
  ) {}

  @Get('profesionales')
  async lista(@Query() consulta: unknown) {
    const { estado } = esquemaLista.parse(consulta);
    const [lista, cuentas] = await Promise.all([
      this.base.pool.query(
        `select ${COLUMNAS}
           from medico m join usuario u on u.id = m.usuario_id join profesion pf on pf.id = m.profesion_id
          where m.estado = $1
          order by case when $1 = 'pendiente' then u.creado_en end asc, coalesce(m.revisado_en, u.creado_en) desc, u.nombre
          limit 200`,
        [estado],
      ),
      this.base.pool.query<{ estado: (typeof ESTADOS)[number]; n: number }>(
        `select estado, count(*)::int as n from medico group by estado`,
      ),
    ]);
    const totales = Object.fromEntries(ESTADOS.map((e) => [e, 0])) as Record<(typeof ESTADOS)[number], number>;
    for (const fila of cuentas.rows) totales[fila.estado] = fila.n;
    return { profesionales: lista.rows, totales };
  }

  @Get('profesionales/:id')
  async detalle(@Param('id', new ParseUUIDPipe()) id: string) {
    const { rows } = await this.base.pool.query(
      `select ${COLUMNAS},
              coalesce((select json_agg(json_build_object(
                        'nombre', co.nombre, 'direccion', co.direccion, 'ciudad', co.ciudad, 'modalidad', co.modalidad,
                        'lat', st_y(co.ubicacion::geometry), 'lng', st_x(co.ubicacion::geometry), 'activo', mc.activo)
                        order by co.modalidad, co.nombre)
                  from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
                 where mc.medico_id = m.usuario_id), '[]') as lugares
         from medico m join usuario u on u.id = m.usuario_id join profesion pf on pf.id = m.profesion_id
        where m.usuario_id = $1`,
      [id],
    );
    if (!rows[0]) throw noEncontrado();
    return rows[0];
  }

  /** La foto del documento, solo para el administrador y sin guardarse en cachés. */
  @Get('profesionales/:id/documento')
  async documento(@Param('id', new ParseUUIDPipe()) id: string, @Res() respuesta: FastifyReply) {
    const { rows } = await this.base.pool.query<{ documento: string | null }>(`select documento from medico where usuario_id = $1`, [id]);
    const datos = rows[0]?.documento ? await this.almacen.leerPrivado(rows[0].documento) : null;
    if (!datos) return respuesta.status(404).send({ error: 'no_encontrado', mensaje: 'Este profesional aún no ha subido su documento.' });
    return respuesta
      .header('content-type', 'image/jpeg')
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'private, no-store')
      .send(datos);
  }

  /**
   * Aprueba al profesional. La primera vez recibe la prueba gratis; si vuelve tras una suspensión,
   * conserva lo que tenía. Sin el documento no se aprueba.
   */
  @Post('profesionales/:id/aprobar')
  @HttpCode(200)
  async aprobar(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.base.transaccion(async (c) => {
      const { rows } = await c.query<{ estado: string; documento: string | null; prueba_hasta: string | null; pagos: number }>(
        `select m.estado, m.documento, m.prueba_hasta,
                (select count(*)::int from pago pa where pa.medico_id = m.usuario_id and pa.anulado_en is null) as pagos
           from medico m where m.usuario_id = $1 for update`,
        [id],
      );
      const m = rows[0];
      if (!m) throw noEncontrado();
      if (m.estado === 'aprobado') throw new ErrorNegocio('ya_aprobado', 'Este profesional ya está aprobado.', HttpStatus.CONFLICT);
      if (!m.documento) {
        throw new ErrorNegocio('sin_documento', 'Aún no ha subido la foto de su documento: no se puede verificar.', HttpStatus.CONFLICT);
      }
      const primeraVez = m.prueba_hasta === null && m.pagos === 0;
      const { rows: hecho } = await c.query<{ prueba: string | null }>(
        `update medico
            set estado = 'aprobado', motivo_estado = null, revisado_en = now(), revisado_por = $2,
                prueba_hasta = case when $3::boolean then ${sqlHoyCaracas()} + $4::int else prueba_hasta end
          where usuario_id = $1
          returning to_char(prueba_hasta, 'DD/MM/YYYY') as prueba`,
        [id, admin.id, primeraVez, DIAS_PRUEBA],
      );
      await crearAviso(c, {
        usuarioId: id,
        claveEvento: `cuenta:aprobado:${Date.now()}`,
        tipo: 'cuenta_medico',
        destino: 'perfil',
        titulo: 'Tu registro fue aprobado',
        cuerpo:
          primeraVez && hecho[0].prueba
            ? `Ya apareces en el directorio de Sanu. Tienes una prueba gratis hasta el ${hecho[0].prueba}.`
            : 'Ya apareces de nuevo en el directorio de Sanu.',
      });
    });
    return this.detalle(id);
  }

  /** Rechaza un registro pendiente, con el motivo que verá el profesional para corregirlo. */
  @Post('profesionales/:id/rechazar')
  @HttpCode(200)
  async rechazar(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const { motivo } = esquemaMotivo.parse(cuerpo);
    await this.cambiarEstado(admin, id, 'pendiente', 'rechazado', motivo, {
      titulo: 'Necesitamos revisar tu registro',
      cuerpo: `No pudimos aprobar tu registro: ${conPunto(motivo)} Corrígelo desde tu perfil y lo revisaremos de nuevo.`,
    });
    return this.detalle(id);
  }

  /** Suspende a un profesional aprobado: deja de aparecer y de recibir citas nuevas. */
  @Post('profesionales/:id/suspender')
  @HttpCode(200)
  async suspender(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const { motivo } = esquemaMotivo.parse(cuerpo);
    await this.cambiarEstado(admin, id, 'aprobado', 'suspendido', motivo, {
      titulo: 'Tu cuenta está suspendida',
      cuerpo: `Ya no apareces en el directorio: ${conPunto(motivo)} Tus citas ya reservadas se mantienen. Escríbenos desde Contacto si necesitas aclararlo.`,
    });
    return this.detalle(id);
  }

  /** Pagos de suscripción del profesional, también los anulados (con su motivo). */
  @Get('profesionales/:id/pagos')
  async pagos(@Param('id', new ParseUUIDPipe()) id: string) {
    const { rows } = await this.base.pool.query(
      `select pa.id, pa.monto::float8 as monto, pa.moneda, pa.metodo, pa.referencia,
              to_char(pa.fecha_pago, 'YYYY-MM-DD') as "fechaPago",
              to_char(pa.periodo_desde, 'YYYY-MM-DD') as "periodoDesde",
              to_char(pa.periodo_hasta, 'YYYY-MM-DD') as "periodoHasta",
              pa.anulado_en is not null as anulado, pa.motivo_anulacion as "motivoAnulacion",
              r.nombre as "registradoPor", pa.creado_en as "registradoEn"
         from pago pa left join usuario r on r.id = pa.registrado_por
        where pa.medico_id = $1 and pa.concepto = 'suscripcion'
        order by pa.periodo_desde desc, pa.creado_en desc`,
      [id],
    );
    return rows;
  }

  /**
   * Registra un pago de suscripción hecho por fuera (Pago Móvil, transferencia, Zelle…). Los períodos
   * de dos pagos vigentes no pueden solaparse. El profesional recibe un aviso.
   */
  @Post('profesionales/:id/pagos')
  async registrarPago(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const d = esquemaPago.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const { rows } = await c.query<{ estado: string }>(`select estado from medico where usuario_id = $1 for update`, [id]);
      if (!rows[0]) throw noEncontrado();
      if (rows[0].estado === 'rechazado') {
        throw new ErrorNegocio('estado_no_valido', 'Su registro está rechazado: apruébalo antes de registrar pagos.', HttpStatus.CONFLICT);
      }
      let pago: { id: string; hasta: string };
      try {
        const r = await c.query<{ id: string; hasta: string }>(
          `insert into pago (medico_id, registrado_por, concepto, monto, moneda, metodo, referencia, fecha_pago, periodo_desde, periodo_hasta)
           values ($1, $2, 'suscripcion', $3, $4, $5, $6, $7, $8, $9)
           returning id, to_char(periodo_hasta, 'DD/MM/YYYY') as hasta`,
          [id, admin.id, d.monto, d.moneda, d.metodo, d.referencia || null, d.fechaPago, d.periodoDesde, d.periodoHasta],
        );
        pago = r.rows[0];
      } catch (error) {
        if (codigoPg(error) === PG_EXCLUSION) {
          throw new ErrorNegocio('periodo_solapado', 'Ese período se cruza con otro pago ya registrado. Revisa las fechas.', HttpStatus.CONFLICT);
        }
        throw error;
      }
      await crearAviso(c, {
        usuarioId: id,
        claveEvento: `pago:${pago.id}`,
        tipo: 'suscripcion',
        destino: 'perfil',
        titulo: 'Recibimos tu pago',
        cuerpo: `Tu suscripción a Sanu Pro está pagada hasta el ${pago.hasta}. ¡Gracias!`,
      });
    });
    return this.pagos(id);
  }

  /** Anula un pago registrado por error. No se borra: queda con quién lo anuló y por qué. */
  @Post('pagos/:id/anular')
  @HttpCode(200)
  async anularPago(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const { motivo } = esquemaMotivoAnulacion.parse(cuerpo);
    const { rows } = await this.base.pool.query<{ medico_id: string }>(
      `update pago set anulado_en = now(), anulado_por = $2, motivo_anulacion = $3
        where id = $1 and anulado_en is null and concepto = 'suscripcion'
        returning medico_id`,
      [id, admin.id, motivo],
    );
    if (!rows[0]) throw new ErrorNegocio('pago_no_encontrado', 'No encontramos ese pago, o ya estaba anulado.', HttpStatus.NOT_FOUND);
    return this.pagos(rows[0].medico_id);
  }

  /**
   * Profesionales aprobados cuya suscripción (pagada o de prueba) vence en los próximos `dias` días
   * o ya venció: a quién hay que recordarle que pague.
   */
  @Get('suscripciones')
  async porVencer(@Query() consulta: unknown) {
    const { dias } = esquemaPorVencer.parse(consulta);
    const { rows } = await this.base.pool.query(
      `select * from (
         select ${COLUMNAS}
           from medico m join usuario u on u.id = m.usuario_id join profesion pf on pf.id = m.profesion_id
          where m.estado = 'aprobado') t
        where t."cubiertoHasta" is null or t."cubiertoHasta"::date < ${sqlHoyCaracas()} + $1::int
        order by t."cubiertoHasta" nulls first, t.nombre
        limit 200`,
      [dias],
    );
    return rows;
  }

  private async cambiarEstado(
    admin: UsuarioSesion,
    id: string,
    desde: string,
    hasta: 'rechazado' | 'suspendido',
    motivo: string,
    aviso: { titulo: string; cuerpo: string },
  ) {
    await this.base.transaccion(async (c) => {
      const { rows } = await c.query<{ estado: string }>(`select estado from medico where usuario_id = $1 for update`, [id]);
      if (!rows[0]) throw noEncontrado();
      if (rows[0].estado !== desde) {
        throw new ErrorNegocio(
          'estado_no_valido',
          hasta === 'rechazado' ? 'Solo se puede rechazar un registro pendiente.' : 'Solo se puede suspender a un profesional aprobado.',
          HttpStatus.CONFLICT,
        );
      }
      await c.query(
        `update medico set estado = $2, motivo_estado = $3, revisado_en = now(), revisado_por = $4 where usuario_id = $1`,
        [id, hasta, motivo, admin.id],
      );
      await crearAviso(c, {
        usuarioId: id,
        claveEvento: `cuenta:${hasta}:${Date.now()}`,
        tipo: 'cuenta_medico',
        destino: 'perfil',
        ...aviso,
      });
    });
  }
}

/** El motivo dentro de una frase: con su punto final, sin repetirlo. */
const conPunto = (texto: string) => (/[.!?…]$/.test(texto) ? texto : `${texto}.`);

function noEncontrado() {
  return new ErrorNegocio('profesional_no_encontrado', 'No encontramos a ese profesional.', HttpStatus.NOT_FOUND);
}
