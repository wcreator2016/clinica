import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { crearAviso } from '../citas/avisos';
import { Almacen } from '../comun/almacen';
import { ErrorNegocio } from '../comun/errores';
import { sqlHoyCaracas } from '../comun/suscripcion';
import { BaseDatos } from '../db/db.module';
import { DIAS_PRUEBA, conPunto } from './admin.controller';
import { LINEA_NEGOCIO, TIPOS_NEGOCIO, type TipoNegocio, esProveedor, sincronizarFicha } from './negocios';
import {
  type EstadoRegistro,
  consultaListado,
  esquemaListado,
  esquemaOpciones,
  sinInternas,
  sqlDigitos,
  sqlNormalizar,
  sqlSituaciones,
  totalesPorEstado,
} from './listado';
import { esquemaPago, listarPagos, registrarPagoSuscripcion, sqlPagadoHasta } from './pagos';

const esquemaLista = esquemaListado.extend({ tipo: z.enum(TIPOS_NEGOCIO).optional() });
const esquemaMotivo = z.object({ motivo: z.string().trim().min(5, 'Explica el motivo: el negocio lo verá.').max(500) });

const COLUMNAS = `
  u.id, u.nombre as responsable, u.correo, u.telefono, u.creado_en as "registradoEn",
  n.tipo, n.estado, n.rif, n.documento is not null as documento, n.motivo_estado as motivo, n.revisado_en as "revisadoEn",
  to_char(n.prueba_hasta, 'YYYY-MM-DD') as "pruebaHasta",
  coalesce(cl.nombre, e.nombre, pv.nombre) as nombre, coalesce(cl.slug, e.slug, '') as slug,
  coalesce(cl.telefono, e.telefono, pv.telefono) as "telefonoNegocio", coalesce(cl.whatsapp, e.whatsapp, pv.whatsapp) as whatsapp,
  coalesce(cl.descripcion, e.descripcion, pv.descripcion) as descripcion, e.horario,
  coalesce(e.ciudad, pv.ciudad, (select min(co.ciudad) from consultorio co where co.clinica_id = n.clinica_id)) as ciudad,
  pv.radio_km as "radioKm",
  case when n.clinica_id is not null then (select count(*)::int from consultorio co where co.clinica_id = n.clinica_id) else 1 end as lugares,
  to_char(${sqlPagadoHasta('negocio_id', 'n.usuario_id')}, 'YYYY-MM-DD') as "pagadoHasta",
  to_char(greatest(n.prueba_hasta, ${sqlPagadoHasta('negocio_id', 'n.usuario_id')}), 'YYYY-MM-DD') as "cubiertoHasta",
  case when n.clinica_id is not null then
    array(select distinct co.ciudad from consultorio co where co.clinica_id = n.clinica_id and co.ciudad is not null order by co.ciudad)
  else array_remove(array[coalesce(e.ciudad, pv.ciudad)], null) end as ciudades`;

const DESDE = `
  from negocio n join usuario u on u.id = n.usuario_id
  left join clinica cl on cl.id = n.clinica_id
  left join establecimiento e on e.id = n.establecimiento_id
  left join proveedor pv on pv.usuario_id = n.usuario_id`;

/** Lo que encuentra el buscador: nombre del negocio, responsable, correo, RIF y teléfonos. */
const BUSQUEDA = `
  ${sqlNormalizar(`concat_ws(' ', cl.nombre, e.nombre, pv.nombre, u.nombre, u.correo, n.rif, u.telefono, cl.telefono, e.telefono, pv.telefono)`)} as _texto,
  ${sqlDigitos('n.rif', 'u.telefono', 'cl.telefono', 'e.telefono', 'pv.telefono')} as _digitos`;

/**
 * Revisión de los negocios (Sanu Clínica, Farma y Lab): aprobar, rechazar o suspender con motivo, y
 * llevar sus pagos de suscripción. Mismas reglas que con los profesionales.
 */
@Controller('admin/negocios')
@Roles('admin')
export class AdminNegociosController {
  constructor(
    private readonly base: BaseDatos,
    private readonly almacen: Almacen,
  ) {}

  @Get()
  async lista(@Query() consulta: unknown) {
    const f = esquemaLista.parse(consulta);
    const interna = `select ${COLUMNAS}, ${BUSQUEDA} ${DESDE} where n.estado = $1 and ($2::tipo_negocio is null or n.tipo = $2)`;
    const c = consultaListado(interna, [f.estado, f.tipo ?? null], f);
    const [lista, total, cuentas] = await Promise.all([
      this.base.pool.query(c.sql, c.valores),
      this.base.pool.query<{ total: number }>(c.sqlTotal, c.valoresTotal),
      this.base.pool.query<{ estado: EstadoRegistro; n: number }>(`select estado, count(*)::int as n from negocio group by estado`),
    ]);
    return { filas: sinInternas(lista.rows), total: total.rows[0].total, pagina: f.pagina, porPagina: f.porPagina, orden: c.orden, totales: totalesPorEstado(cuentas.rows) };
  }

  /** Con qué se puede filtrar la lista de un estado: tipos, ciudades y situación de la suscripción. */
  @Get('opciones')
  async opciones(@Query() consulta: unknown) {
    const { estado } = esquemaOpciones.parse(consulta);
    const [tipos, ciudades, situaciones] = await Promise.all([
      this.base.pool.query<{ valor: TipoNegocio; n: number }>(
        `select tipo::text as valor, count(*)::int as n from negocio where estado = $1 group by tipo order by tipo`,
        [estado],
      ),
      this.base.pool.query(
        `select c as valor, c as texto, count(*)::int as n
           from (select unnest(ciudades) as c from (select ${COLUMNAS} ${DESDE} where n.estado = $1) t) x
          group by c order by n desc, c limit 100`,
        [estado],
      ),
      this.base.pool.query<{ situacion: string; n: number }>(sqlSituaciones(`select ${COLUMNAS} ${DESDE} where n.estado = $1`), [estado]),
    ]);
    return {
      tipos: tipos.rows,
      ciudades: ciudades.rows,
      situaciones: Object.fromEntries(situaciones.rows.map((r) => [r.situacion, r.n])),
    };
  }

  @Get(':id')
  async detalle(@Param('id', new ParseUUIDPipe()) id: string) {
    const { rows } = await this.base.pool.query(
      `select ${COLUMNAS},
              case when n.clinica_id is not null then
                coalesce((select json_agg(json_build_object('nombre', co.nombre, 'direccion', co.direccion, 'ciudad', co.ciudad,
                                   'lat', st_y(co.ubicacion::geometry), 'lng', st_x(co.ubicacion::geometry)) order by co.nombre)
                            from consultorio co where co.clinica_id = n.clinica_id), '[]')
              when pv.usuario_id is not null then
                json_build_array(json_build_object('nombre', 'Zona de ' || pv.radio_km || ' km', 'direccion', null, 'ciudad', pv.ciudad,
                                   'lat', st_y(pv.base::geometry), 'lng', st_x(pv.base::geometry)))
              else json_build_array(json_build_object('nombre', e.nombre, 'direccion', e.direccion, 'ciudad', e.ciudad,
                                   'lat', st_y(e.ubicacion::geometry), 'lng', st_x(e.ubicacion::geometry)))
              end as sedes
         ${DESDE}
        where n.usuario_id = $1`,
      [id],
    );
    if (!rows[0]) throw noEncontrado();
    return rows[0];
  }

  /** La foto del RIF o del permiso, solo para el administrador y sin guardarse en cachés. */
  @Get(':id/documento')
  async documento(@Param('id', new ParseUUIDPipe()) id: string, @Res() respuesta: FastifyReply) {
    const { rows } = await this.base.pool.query<{ documento: string | null }>(`select documento from negocio where usuario_id = $1`, [id]);
    const datos = rows[0]?.documento ? await this.almacen.leerPrivado(rows[0].documento) : null;
    if (!datos) return respuesta.status(404).send({ error: 'no_encontrado', mensaje: 'Este negocio aún no ha subido su documento.' });
    return respuesta
      .header('content-type', 'image/jpeg')
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'private, no-store')
      .send(datos);
  }

  /** Aprueba el negocio y publica su ficha. La primera vez recibe la prueba gratis. */
  @Post(':id/aprobar')
  @HttpCode(200)
  async aprobar(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.base.transaccion(async (c) => {
      const { rows } = await c.query<{
        tipo: TipoNegocio;
        estado: string;
        documento: string | null;
        prueba_hasta: string | null;
        pagos: number;
        lugares: number;
      }>(
        `select n.tipo, n.estado, n.documento, n.prueba_hasta,
                (select count(*)::int from pago pa where pa.negocio_id = n.usuario_id and pa.anulado_en is null) as pagos,
                case when n.clinica_id is not null then (select count(*)::int from consultorio co where co.clinica_id = n.clinica_id) else 1 end as lugares
           from negocio n where n.usuario_id = $1 for update`,
        [id],
      );
      const n = rows[0];
      if (!n) throw noEncontrado();
      if (n.estado === 'aprobado') throw new ErrorNegocio('ya_aprobado', 'Este negocio ya está aprobado.', HttpStatus.CONFLICT);
      if (!n.documento) {
        throw new ErrorNegocio('sin_documento', 'Aún no ha subido la foto de su RIF o permiso: no se puede verificar.', HttpStatus.CONFLICT);
      }
      if (n.lugares === 0) {
        throw new ErrorNegocio('sin_sedes', 'La clínica aún no tiene sedes: no saldría en el mapa ni en el directorio.', HttpStatus.CONFLICT);
      }
      const primeraVez = n.prueba_hasta === null && n.pagos === 0;
      const { rows: hecho } = await c.query<{ prueba: string | null }>(
        `update negocio
            set estado = 'aprobado', motivo_estado = null, revisado_en = now(), revisado_por = $2,
                prueba_hasta = case when $3::boolean then ${sqlHoyCaracas()} + $4::int else prueba_hasta end
          where usuario_id = $1
          returning to_char(prueba_hasta, 'DD/MM/YYYY') as prueba`,
        [id, admin.id, primeraVez, DIAS_PRUEBA],
      );
      await sincronizarFicha(c, id);
      await crearAviso(c, {
        usuarioId: id,
        claveEvento: `negocio:aprobado:${Date.now()}`,
        tipo: 'cuenta_medico',
        destino: 'perfil',
        titulo: 'Tu negocio fue aprobado',
        cuerpo: `${esProveedor(n.tipo) ? 'Ya recibes las solicitudes de tu zona.' : primeraVez ? 'Tu ficha ya aparece en el directorio de Sanu.' : 'Tu ficha aparece de nuevo en el directorio de Sanu.'}${
          primeraVez && hecho[0].prueba ? ` Tienes ${LINEA_NEGOCIO[n.tipo]} gratis hasta el ${hecho[0].prueba}.` : ''
        }`,
      });
    });
    return this.detalle(id);
  }

  @Post(':id/rechazar')
  @HttpCode(200)
  async rechazar(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const { motivo } = esquemaMotivo.parse(cuerpo);
    await this.cambiarEstado(admin, id, 'pendiente', 'rechazado', motivo, {
      titulo: 'Necesitamos revisar tu negocio',
      cuerpo: `No pudimos aprobar tu negocio: ${conPunto(motivo)} Corrígelo desde tu panel y lo revisaremos de nuevo.`,
    });
    return this.detalle(id);
  }

  @Post(':id/suspender')
  @HttpCode(200)
  async suspender(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const { motivo } = esquemaMotivo.parse(cuerpo);
    await this.cambiarEstado(admin, id, 'aprobado', 'suspendido', motivo, {
      titulo: 'Tu negocio está suspendido',
      cuerpo: `Tu ficha ya no aparece en el directorio: ${conPunto(motivo)} Escríbenos desde Contacto si necesitas aclararlo.`,
    });
    return this.detalle(id);
  }

  @Get(':id/pagos')
  pagos(@Param('id', new ParseUUIDPipe()) id: string) {
    return listarPagos(this.base.pool, 'negocio_id', id);
  }

  @Post(':id/pagos')
  async registrarPago(@Usuario() admin: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const d = esquemaPago.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const n = await bloquear(c, id);
      if (n.estado === 'rechazado') {
        throw new ErrorNegocio('estado_no_valido', 'Su registro está rechazado: apruébalo antes de registrar pagos.', HttpStatus.CONFLICT);
      }
      await registrarPagoSuscripcion(c, { columna: 'negocio_id', id, linea: LINEA_NEGOCIO[n.tipo] }, admin.id, d);
    });
    return this.pagos(id);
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
      const n = await bloquear(c, id);
      if (n.estado !== desde) {
        throw new ErrorNegocio(
          'estado_no_valido',
          hasta === 'rechazado' ? 'Solo se puede rechazar un registro pendiente.' : 'Solo se puede suspender un negocio aprobado.',
          HttpStatus.CONFLICT,
        );
      }
      await c.query(`update negocio set estado = $2, motivo_estado = $3, revisado_en = now(), revisado_por = $4 where usuario_id = $1`, [
        id,
        hasta,
        motivo,
        admin.id,
      ]);
      await sincronizarFicha(c, id);
      await crearAviso(c, { usuarioId: id, claveEvento: `negocio:${hasta}:${Date.now()}`, tipo: 'cuenta_medico', destino: 'perfil', ...aviso });
    });
  }
}

async function bloquear(c: PoolClient, id: string) {
  const { rows } = await c.query<{ tipo: TipoNegocio; estado: string }>(`select tipo, estado from negocio where usuario_id = $1 for update`, [id]);
  if (!rows[0]) throw noEncontrado();
  return rows[0];
}

function noEncontrado() {
  return new ErrorNegocio('negocio_no_encontrado', 'No encontramos ese negocio.', HttpStatus.NOT_FOUND);
}
