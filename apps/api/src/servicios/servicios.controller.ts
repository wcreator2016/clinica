import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { crearAviso } from '../citas/avisos';
import { ErrorNegocio } from '../comun/errores';
import { sqlHoyCaracas, sqlNegocioVigente } from '../comun/suscripcion';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';
import {
  CATEGORIAS,
  esquemaCancelar,
  esquemaElegir,
  esquemaPresupuesto,
  esquemaSolicitud,
  type Linea,
  MAXIMO_ABIERTAS,
  sqlSolicitudVigente,
} from './servicios';

const LINEA: Record<Linea, string> = { traslados: 'Sanu Traslados', tecnica: 'Sanu Técnica' };

const fechaHora = new Intl.DateTimeFormat('es-VE', {
  timeZone: ZONA_HORARIA,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: 'numeric',
  minute: '2-digit',
});

/** Proveedores aprobados y al día de la línea, cuya zona alcanza el punto `lugar` (expresión SQL). */
const sqlProveedorAlcanza = (pv: string, lugar: string) =>
  `(st_dwithin(${pv}.base, ${lugar}, ${pv}.radio_km * 1000)
    and exists (select 1 from negocio np where np.usuario_id = ${pv}.usuario_id and np.estado = 'aprobado'
                  and ${sqlNegocioVigente('np.usuario_id', sqlHoyCaracas())}))`;

const noEncontrada = () => new ErrorNegocio('solicitud_no_encontrada', 'No encontramos esa solicitud.', HttpStatus.NOT_FOUND);

/**
 * Lo que ve y hace quien pide un servicio (un paciente, un médico o una clínica, farmacia o
 * laboratorio): publicar la solicitud, ver los presupuestos que llegan y elegir uno.
 */
@Controller('servicios/solicitudes')
@Roles('paciente', 'medico', 'negocio')
export class SolicitudesController {
  constructor(private readonly base: BaseDatos) {}

  @Post()
  async crear(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaSolicitud.parse(cuerpo);
    const id = await this.base.transaccion(async (c) => {
      await exigirQuePuedePedir(c, usuario);
      // Bloquea al usuario: dos solicitudes a la vez no se saltan el límite.
      await c.query(`select 1 from usuario where id = $1 for update`, [usuario.id]);
      const { rows: abiertas } = await c.query<{ n: number }>(
        `select count(*)::int as n from solicitud s where s.solicitante_id = $1 and ${sqlSolicitudVigente('s')}`,
        [usuario.id],
      );
      if (abiertas[0].n >= MAXIMO_ABIERTAS) {
        throw new ErrorNegocio(
          'demasiadas_solicitudes',
          `Tienes ${MAXIMO_ABIERTAS} solicitudes abiertas. Elige un presupuesto o cancela alguna antes de pedir otra.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      const { rows } = await c.query<{ id: string }>(
        `insert into solicitud (linea, solicitante_id, categoria, descripcion, direccion, ciudad, ubicacion,
                                destino_direccion, destino_ciudad, destino_ubicacion, ida_y_vuelta, fecha_deseada, telefono)
         values ($1, $2, $3, $4, $5, $6, st_makepoint($7, $8)::geography,
                 $9, $10, case when $11::float8 is null then null else st_makepoint($11, $12)::geography end, $13, $14, $15)
         returning id`,
        [
          d.linea,
          usuario.id,
          d.categoria,
          d.descripcion,
          d.lugar.direccion,
          d.lugar.ciudad,
          d.lugar.lng,
          d.lugar.lat,
          d.linea === 'traslados' ? d.destino!.direccion : null,
          d.linea === 'traslados' ? d.destino!.ciudad : null,
          d.linea === 'traslados' ? d.destino!.lng : null,
          d.linea === 'traslados' ? d.destino!.lat : null,
          d.linea === 'traslados' && d.idaYVuelta,
          d.fechaDeseada ?? null,
          d.telefono,
        ],
      );
      const id = rows[0].id;
      // Aviso a los proveedores de la zona (los más cercanos primero).
      const { rows: proveedores } = await c.query<{ usuario_id: string }>(
        `select pv.usuario_id from proveedor pv join negocio n on n.usuario_id = pv.usuario_id
          where n.tipo::text = $1 and pv.usuario_id <> $2
            and ${sqlProveedorAlcanza('pv', '(select ubicacion from solicitud where id = $3)')}
          order by st_distance(pv.base, (select ubicacion from solicitud where id = $3))
          limit 100`,
        [d.linea, usuario.id, id],
      );
      const que = CATEGORIAS[d.linea][d.categoria];
      for (const p of proveedores) {
        await crearAviso(c, {
          usuarioId: p.usuario_id,
          claveEvento: `solicitud:${id}`,
          tipo: 'servicio',
          destino: 'servicio',
          titulo: 'Nueva solicitud en tu zona',
          cuerpo:
            d.linea === 'traslados'
              ? `${que} de ${d.lugar.ciudad} a ${d.destino!.ciudad}, el ${fechaHora.format(new Date(d.fechaDeseada!))}. Envía tu presupuesto.`
              : `${que} en ${d.lugar.ciudad}. Envía tu presupuesto.`,
        });
      }
      return id;
    });
    return this.detalle(usuario, id);
  }

  @Get()
  async lista(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select s.id, s.linea, s.categoria, s.ciudad, s.destino_ciudad as "destinoCiudad", s.fecha_deseada as "fechaDeseada",
              s.creado_en as "creadoEn",
              case when s.estado = 'abierta' and not ${sqlSolicitudVigente('s')} then 'vencida' else s.estado::text end as estado,
              (select count(*)::int from presupuesto p where p.solicitud_id = s.id and p.estado in ('enviado', 'elegido')) as presupuestos
         from solicitud s
        where s.solicitante_id = $1
        order by s.creado_en desc
        limit 100`,
      [usuario.id],
    );
    return rows;
  }

  @Get(':id')
  async detalle(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    const { rows } = await this.base.pool.query(
      `select s.id, s.linea, s.categoria, s.descripcion, s.direccion, s.ciudad,
              st_y(s.ubicacion::geometry) as lat, st_x(s.ubicacion::geometry) as lng,
              s.destino_direccion as "destinoDireccion", s.destino_ciudad as "destinoCiudad",
              st_y(s.destino_ubicacion::geometry) as "destinoLat", st_x(s.destino_ubicacion::geometry) as "destinoLng",
              s.ida_y_vuelta as "idaYVuelta", s.fecha_deseada as "fechaDeseada", s.telefono, s.creado_en as "creadoEn",
              s.cerrada_en as "cerradaEn", s.motivo_cierre as "motivoCierre",
              case when s.estado = 'abierta' and not ${sqlSolicitudVigente('s')} then 'vencida' else s.estado::text end as estado,
              coalesce((
                select json_agg(json_build_object(
                         'id', p.id, 'monto', p.monto::float8, 'moneda', p.moneda, 'mensaje', p.mensaje, 'estado', p.estado,
                         'enviadoEn', p.actualizado_en,
                         'proveedor', json_build_object('nombre', pv.nombre, 'ciudad', pv.ciudad, 'descripcion', pv.descripcion),
                         'contacto', case when p.estado = 'elegido'
                                          then json_build_object('telefono', coalesce(pv.telefono, u.telefono), 'whatsapp', pv.whatsapp, 'correo', u.correo)
                                     end)
                       order by p.estado = 'elegido' desc, p.monto)
                  from presupuesto p join proveedor pv on pv.usuario_id = p.proveedor_id join usuario u on u.id = pv.usuario_id
                 where p.solicitud_id = s.id and p.estado in ('enviado', 'elegido')), '[]') as presupuestos
         from solicitud s
        where s.id = $1 and s.solicitante_id = $2`,
      [id, usuario.id],
    );
    if (!rows[0]) throw noEncontrada();
    return rows[0];
  }

  /** Elige un presupuesto: la solicitud se cierra y ambos reciben el contacto del otro. */
  @Post(':id/elegir')
  @HttpCode(200)
  async elegir(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const { presupuestoId } = esquemaElegir.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const s = await bloquearMia(c, id, usuario.id);
      if (s.estado !== 'abierta') throw new ErrorNegocio('solicitud_cerrada', 'Esta solicitud ya no está abierta.', HttpStatus.CONFLICT);
      const { rows } = await c.query<{ proveedor_id: string }>(
        `update presupuesto set estado = 'elegido', actualizado_en = now()
          where id = $1 and solicitud_id = $2 and estado = 'enviado' returning proveedor_id`,
        [presupuestoId, id],
      );
      if (!rows[0]) throw new ErrorNegocio('presupuesto_no_valido', 'Ese presupuesto ya no está disponible.', HttpStatus.CONFLICT);
      const { rows: descartados } = await c.query<{ proveedor_id: string }>(
        `update presupuesto set estado = 'descartado', actualizado_en = now()
          where solicitud_id = $1 and estado = 'enviado' returning proveedor_id`,
        [id],
      );
      await c.query(`update solicitud set estado = 'asignada', cerrada_en = now() where id = $1`, [id]);
      const que = CATEGORIAS[s.linea][s.categoria];
      await crearAviso(c, {
        usuarioId: rows[0].proveedor_id,
        claveEvento: `solicitud:${id}:elegido`,
        tipo: 'servicio',
        destino: 'servicio',
        titulo: '¡Eligieron tu presupuesto!',
        cuerpo: `${que} en ${s.ciudad}: ya tienes la dirección y el teléfono de contacto. Coordina el servicio con ${usuario.nombre}.`,
      });
      for (const d of descartados) {
        await crearAviso(c, {
          usuarioId: d.proveedor_id,
          claveEvento: `solicitud:${id}:descartado`,
          tipo: 'servicio',
          destino: 'servicio',
          titulo: 'Eligieron otro presupuesto',
          cuerpo: `${que} en ${s.ciudad}: esta vez eligieron otro presupuesto. Gracias por responder.`,
        });
      }
    });
    return this.detalle(usuario, id);
  }

  /**
   * Cancela una solicitud abierta o, con motivo, una ya asignada: en ese caso se avisa al proveedor
   * elegido y deja de ver la dirección y el teléfono.
   */
  @Post(':id/cancelar')
  @HttpCode(200)
  async cancelar(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const { motivo } = esquemaCancelar.parse(cuerpo ?? {});
    await this.base.transaccion(async (c) => {
      const s = await bloquearMia(c, id, usuario.id);
      if (s.estado === 'asignada') {
        if (!motivo || motivo.length < 5) {
          throw new ErrorNegocio('motivo_requerido', 'Cuéntale al proveedor por qué cancelas: al menos 5 caracteres.', HttpStatus.BAD_REQUEST);
        }
        await c.query(`update solicitud set estado = 'cancelada', cerrada_en = now(), motivo_cierre = $2 where id = $1`, [id, motivo]);
        const elegido = await proveedorElegido(c, id);
        if (elegido) {
          await crearAviso(c, {
            usuarioId: elegido,
            claveEvento: `solicitud:${id}:cancelada-asignada`,
            tipo: 'servicio',
            destino: 'servicio',
            titulo: 'Cancelaron un servicio que te habían asignado',
            cuerpo: `${CATEGORIAS[s.linea][s.categoria]} en ${s.ciudad}: ${usuario.nombre} lo canceló. Motivo: ${motivo}`,
          });
        }
        return;
      }
      if (s.estado !== 'abierta') throw new ErrorNegocio('solicitud_cerrada', 'Esta solicitud ya no está abierta.', HttpStatus.CONFLICT);
      await c.query(`update solicitud set estado = 'cancelada', cerrada_en = now(), motivo_cierre = $2 where id = $1`, [id, motivo || null]);
      const { rows } = await c.query<{ proveedor_id: string }>(
        `update presupuesto set estado = 'descartado', actualizado_en = now()
          where solicitud_id = $1 and estado = 'enviado' returning proveedor_id`,
        [id],
      );
      for (const p of rows) {
        await crearAviso(c, {
          usuarioId: p.proveedor_id,
          claveEvento: `solicitud:${id}:cancelada`,
          tipo: 'servicio',
          destino: 'servicio',
          titulo: 'Cancelaron una solicitud',
          cuerpo: `${CATEGORIAS[s.linea][s.categoria]} en ${s.ciudad}: quien la pidió la canceló.`,
        });
      }
    });
    return this.detalle(usuario, id);
  }

  /** Quien pidió confirma que el proveedor elegido hizo el servicio: así se mide el cumplimiento. */
  @Post(':id/cumplida')
  @HttpCode(200)
  async cumplida(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.base.transaccion(async (c) => {
      const s = await bloquearMia(c, id, usuario.id);
      if (s.estado !== 'asignada') {
        throw new ErrorNegocio('solicitud_no_asignada', 'Solo se marca como cumplido un servicio con proveedor elegido.', HttpStatus.CONFLICT);
      }
      await c.query(`update solicitud set estado = 'cumplida', cerrada_en = now() where id = $1`, [id]);
      const elegido = await proveedorElegido(c, id);
      if (elegido) {
        await crearAviso(c, {
          usuarioId: elegido,
          claveEvento: `solicitud:${id}:cumplida`,
          tipo: 'servicio',
          destino: 'servicio',
          titulo: 'Servicio marcado como cumplido',
          cuerpo: `${CATEGORIAS[s.linea][s.categoria]} en ${s.ciudad}: ${usuario.nombre} confirmó que lo hiciste. ¡Gracias!`,
        });
      }
    });
    return this.detalle(usuario, id);
  }
}

async function proveedorElegido(c: PoolClient, solicitudId: string) {
  const { rows } = await c.query<{ proveedor_id: string }>(
    `select proveedor_id from presupuesto where solicitud_id = $1 and estado = 'elegido'`,
    [solicitudId],
  );
  return rows[0]?.proveedor_id ?? null;
}

/** Quien puede pedir: pacientes, médicos y negocios que no son proveedores. */
async function exigirQuePuedePedir(c: PoolClient, usuario: UsuarioSesion) {
  if (usuario.rol !== 'negocio') return;
  const { rows } = await c.query<{ tipo: string }>(`select tipo from negocio where usuario_id = $1`, [usuario.id]);
  if (rows[0]?.tipo === 'traslados' || rows[0]?.tipo === 'tecnica') {
    throw new ErrorNegocio('sin_permiso', 'Las cuentas de proveedor no publican solicitudes.', HttpStatus.FORBIDDEN);
  }
}

async function bloquearMia(c: PoolClient, id: string, usuarioId: string) {
  const { rows } = await c.query<{ estado: string; linea: Linea; categoria: string; ciudad: string }>(
    `select s.linea, s.categoria, s.ciudad,
            case when s.estado = 'abierta' and not ${sqlSolicitudVigente('s')} then 'vencida' else s.estado::text end as estado
       from solicitud s where s.id = $1 and s.solicitante_id = $2 for update`,
    [id, usuarioId],
  );
  if (!rows[0]) throw noEncontrada();
  return rows[0];
}

/**
 * Lo que ve y hace un proveedor de Traslados o de Técnica: las solicitudes abiertas que alcanza su
 * zona (sin la dirección exacta ni el contacto) y sus presupuestos. Al ser elegido, ve el contacto.
 */
@Controller('proveedor')
@Roles('negocio')
export class ProveedorController {
  constructor(private readonly base: BaseDatos) {}

  @Get('solicitudes')
  async solicitudes(@Usuario() usuario: UsuarioSesion) {
    const yo = await this.yo(usuario.id);
    const { rows } = await this.base.pool.query(
      `select s.id, s.linea, s.categoria, s.descripcion, s.ciudad, s.destino_ciudad as "destinoCiudad",
              s.ida_y_vuelta as "idaYVuelta", s.fecha_deseada as "fechaDeseada", s.creado_en as "creadoEn",
              round((st_distance(s.ubicacion, pv.base) / 1000)::numeric, 1)::float8 as "distanciaKm",
              case when s.destino_ubicacion is null then null
                   else round((st_distance(s.ubicacion, s.destino_ubicacion) / 1000)::numeric, 1)::float8 end as "trayectoKm",
              case when ${sqlSolicitudVigente('s')} then 'abierta' when s.estado = 'abierta' then 'vencida' else s.estado::text end as estado,
              (select count(*)::int from presupuesto o where o.solicitud_id = s.id and o.estado in ('enviado', 'elegido')) as presupuestos,
              case when p.id is null then null
                   else json_build_object('id', p.id, 'monto', p.monto::float8, 'moneda', p.moneda, 'mensaje', p.mensaje, 'estado', p.estado) end as "miPresupuesto",
              case when p.estado = 'elegido' and s.estado = 'cancelada' then s.motivo_cierre end as "motivoCancelacion",
              case when p.estado = 'elegido' and s.estado <> 'cancelada' then json_build_object(
                     'nombre', u.nombre, 'telefono', s.telefono, 'direccion', s.direccion,
                     'lat', st_y(s.ubicacion::geometry), 'lng', st_x(s.ubicacion::geometry),
                     'destinoDireccion', s.destino_direccion,
                     'destinoLat', st_y(s.destino_ubicacion::geometry), 'destinoLng', st_x(s.destino_ubicacion::geometry)) end as contacto
         from proveedor pv
         join solicitud s on s.linea::text = $2
         join usuario u on u.id = s.solicitante_id
         left join presupuesto p on p.solicitud_id = s.id and p.proveedor_id = pv.usuario_id
        where pv.usuario_id = $1 and s.solicitante_id <> $1
          and ((p.id is null and $3::boolean and ${sqlSolicitudVigente('s')} and st_dwithin(s.ubicacion, pv.base, pv.radio_km * 1000))
               or (p.id is not null and p.estado <> 'retirado' and s.creado_en > now() - interval '90 days')
               or (p.estado = 'retirado' and ${sqlSolicitudVigente('s')}))
        order by (p.estado = 'elegido') desc, (case when ${sqlSolicitudVigente('s')} then 0 else 1 end), s.fecha_deseada nulls last, s.creado_en desc
        limit 200`,
      [usuario.id, yo.tipo, yo.activo],
    );
    return { activo: yo.activo, solicitudes: rows };
  }

  /** Envía o cambia su presupuesto mientras la solicitud siga abierta. */
  @Put('solicitudes/:id/presupuesto')
  async presupuesto(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const d = esquemaPresupuesto.parse(cuerpo);
    const yo = await this.yo(usuario.id);
    if (!yo.activo) {
      throw new ErrorNegocio('cuenta_no_activa', 'Tu cuenta debe estar aprobada y al día para enviar presupuestos.', HttpStatus.FORBIDDEN);
    }
    await this.base.transaccion(async (c) => {
      const { rows } = await c.query<{ solicitante_id: string; categoria: string; linea: Linea }>(
        `select s.solicitante_id, s.categoria, s.linea from solicitud s join proveedor pv on pv.usuario_id = $2
          where s.id = $1 and s.linea::text = $3 and s.solicitante_id <> $2 and ${sqlSolicitudVigente('s')}
            and st_dwithin(s.ubicacion, pv.base, pv.radio_km * 1000)
          for update of s`,
        [id, usuario.id, yo.tipo],
      );
      if (!rows[0]) throw new ErrorNegocio('solicitud_no_disponible', 'Esta solicitud ya no recibe presupuestos.', HttpStatus.CONFLICT);
      const { rows: hecho } = await c.query<{ id: string; nuevo: boolean }>(
        `insert into presupuesto (solicitud_id, proveedor_id, monto, moneda, mensaje)
         values ($1, $2, $3, $4, $5)
         on conflict (solicitud_id, proveedor_id) do update
            set monto = excluded.monto, moneda = excluded.moneda, mensaje = excluded.mensaje, estado = 'enviado', actualizado_en = now()
          where presupuesto.estado in ('enviado', 'retirado')
         returning id, (xmax = 0) as nuevo`,
        [id, usuario.id, d.monto, d.moneda, d.mensaje || null],
      );
      if (!hecho[0]) throw new ErrorNegocio('presupuesto_cerrado', 'Tu presupuesto ya no se puede cambiar.', HttpStatus.CONFLICT);
      if (hecho[0].nuevo) {
        await crearAviso(c, {
          usuarioId: rows[0].solicitante_id,
          claveEvento: `presupuesto:${hecho[0].id}`,
          tipo: 'servicio',
          destino: 'servicio',
          titulo: 'Nuevo presupuesto',
          cuerpo: `${yo.nombre} te envió un presupuesto para tu solicitud de ${CATEGORIAS[rows[0].linea][rows[0].categoria].toLowerCase()}.`,
        });
      }
    });
    return this.solicitudes(usuario);
  }

  @Delete('solicitudes/:id/presupuesto')
  async retirar(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    const { rowCount } = await this.base.pool.query(
      `update presupuesto set estado = 'retirado', actualizado_en = now()
        where solicitud_id = $1 and proveedor_id = $2 and estado = 'enviado'`,
      [id, usuario.id],
    );
    if (!rowCount) throw new ErrorNegocio('presupuesto_cerrado', 'Ese presupuesto ya no se puede retirar.', HttpStatus.CONFLICT);
    return this.solicitudes(usuario);
  }

  /** El proveedor que hace la petición: su línea, su nombre y si puede presupuestar hoy. */
  private async yo(usuarioId: string) {
    const { rows } = await this.base.pool.query<{ tipo: Linea; nombre: string; activo: boolean }>(
      `select n.tipo::text as tipo, pv.nombre,
              (n.estado = 'aprobado' and ${sqlNegocioVigente('n.usuario_id', sqlHoyCaracas())}) as activo
         from negocio n join proveedor pv on pv.usuario_id = n.usuario_id
        where n.usuario_id = $1`,
      [usuarioId],
    );
    if (!rows[0]) throw new ErrorNegocio('no_es_proveedor', 'Esta sección es para proveedores de Traslados y Técnica.', HttpStatus.FORBIDDEN);
    return rows[0];
  }
}
