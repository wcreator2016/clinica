import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Publica, Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { CitasService } from '../citas/citas.service';
import { Almacen } from '../comun/almacen';
import { pruebasVisibles, sqlCuentaVisible, sqlFichaVisible, verPruebas } from '../comun/pruebas';
import { sqlHoyCaracas, sqlSuscripcionVigente, sqlFichaAlDia } from '../comun/suscripcion';
import { ErrorNegocio } from '../comun/errores';
import { BaseDatos } from '../db/db.module';
import { TasaBcvServicio } from './tasa-bcv';

const esquemaBusqueda = z.object({
  q: z.string().trim().max(100).optional(),
  especialidad: z.uuid().optional(),
  /** Slug de la profesión: `fisioterapia`, `enfermeria`… */
  profesion: z.string().regex(/^[a-z-]{1,40}$/).optional(),
  /** Área de salud (`consulta`, `terapias`…): todas sus profesiones a la vez. */
  area: z.enum(['consulta', 'terapias', 'enfermeria', 'diagnostico', 'traslados', 'biomedica']).optional(),
  /** `domicilio`: solo quienes atienden en casa (y, con lat/lng, solo si la zona llega hasta ese punto). */
  modalidad: z.enum(['consultorio', 'domicilio']).optional(),
  ciudad: z.string().trim().max(80).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

const esquemaEstablecimientos = z.object({
  /** `diagnostico`: laboratorios y centros de imagen juntos. */
  tipo: z.enum(['farmacia', 'laboratorio', 'imagen', 'diagnostico']).optional(),
  q: z.string().trim().max(100).optional(),
  ciudad: z.string().trim().max(80).optional(),
});

const esquemaSlug = z.string().regex(/^[a-z0-9-]{1,80}$/, 'Dirección no válida.');

const esquemaTasa = z.object({
  valor: z.number().positive('La tasa debe ser mayor que cero.').max(1e9),
  fecha: z.iso.date('Fecha no válida.'),
});

const esquemaEspecialidades = z.object({
  profesion: z.string().regex(/^[a-z-]{1,40}$/).optional(),
});

/**
 * Condición SQL: el profesional `m` aparece en el directorio (aprobado, de una
 * profesión ya abierta y con la suscripción, o la prueba gratis, vigente hoy en Caracas; 4.2).
 * Los de prueba solo salen con `conPruebas` (ver `comun/pruebas.ts`).
 */
export const sqlMedicoVisible = (m: string, conPruebas = pruebasVisibles()) => `
  ${m}.estado = 'aprobado'
  and exists (select 1 from profesion pf where pf.id = ${m}.profesion_id and pf.activa)
  and ${sqlSuscripcionVigente(`${m}.usuario_id`, sqlHoyCaracas())}
  and ${sqlCuentaVisible(`${m}.usuario_id`, conPruebas)}`;

/** Condición SQL: la ficha de la clínica `cl` aparece en el directorio. */
const sqlClinicaVisible = (cl: string, conPruebas: boolean) =>
  `${cl}.estado = 'aprobado' and ${sqlFichaAlDia('clinica_id', `${cl}.id`)} and ${sqlFichaVisible('clinica', cl, conPruebas)}`;

/** Condición SQL: la ficha del establecimiento `e` aparece en el directorio. */
const sqlEstablecimientoVisible = (e: string, conPruebas: boolean) =>
  `${e}.estado = 'aprobado' and ${sqlFichaAlDia('establecimiento_id', `${e}.id`)} and ${sqlFichaVisible('establecimiento', e, conPruebas)}`;

/** Columnas de una fila «médico en un consultorio» para las tarjetas. */
const sqlColumnasTarjeta = (conUbicacion: boolean) => `
  mc.id as "medicoConsultorioId", u.id as "medicoId", u.nombre, m.profesion, u.foto,
  pf.slug as "profesionSlug", pf.nombre as "disciplina", pf.area,
  co.id as "consultorioId", co.nombre as "consultorioNombre", co.direccion, co.ciudad, co.estado_region as "estadoRegion",
  st_y(co.ubicacion::geometry) as lat, st_x(co.ubicacion::geometry) as lng,
  co.modalidad, co.radio_km as "radioKm",
  mc.precio_consulta_usd::float8 as "precioUsd",
  cl.slug as "clinicaSlug", cl.nombre as "clinicaNombre",
  ${
    conUbicacion
      ? // A domicilio, la distancia es la que falta hasta el borde de la zona (0 si ya llega).
        `round(greatest(0, st_distance(co.ubicacion, st_makepoint($LNG, $LAT)::geography) - coalesce(co.radio_km, 0) * 1000))::int`
      : 'null::int'
  } as "distanciaMetros",
  coalesce((select array_agg(e.nombre order by e.nombre)
              from medico_especialidad me join especialidad e on e.id = me.especialidad_id
             where me.medico_id = u.id), '{}') as especialidades`;

interface FilaTarjeta {
  medicoConsultorioId: string;
  medicoId: string;
  nombre: string;
  profesion: string;
  profesionSlug: string;
  disciplina: string;
  area: string;
  foto: string | null;
  consultorioId: string;
  consultorioNombre: string;
  direccion: string;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
  modalidad: 'consultorio' | 'domicilio';
  radioKm: number | null;
  precioUsd: number | null;
  clinicaSlug: string | null;
  clinicaNombre: string | null;
  distanciaMetros: number | null;
  especialidades: string[];
}

/**
 * Directorio público: médicos, clínicas, farmacias, laboratorios y mapa.
 * Nunca devuelve datos de pacientes ni de citas: solo lo que el propio
 * profesional o establecimiento publica.
 */
@Controller()
export class DirectorioController {
  constructor(
    private readonly base: BaseDatos,
    private readonly citas: CitasService,
    private readonly almacen: Almacen,
    private readonly tasa: TasaBcvServicio,
  ) {}

  /** Profesiones abiertas en el directorio, en el orden en que se muestran. */
  @Publica()
  @Get('profesiones')
  async profesiones() {
    const { rows } = await this.base.pool.query(
      `select slug, nombre, plural, area from profesion where activa order by orden`,
    );
    return rows;
  }

  /** Especialidades o servicios de las profesiones abiertas; con `profesion`, solo los de esa. */
  @Publica()
  @Get('especialidades')
  async especialidades(@Query() consulta: unknown) {
    const { profesion } = esquemaEspecialidades.parse(consulta);
    const { rows } = await this.base.pool.query(
      `select e.id, e.nombre, p.slug as profesion
         from especialidad e join profesion p on p.id = e.profesion_id
        where p.activa and ($1::text is null or p.slug = $1)
        order by e.nombre`,
      [profesion ?? null],
    );
    return rows;
  }

  /** Ciudades con algún consultorio o establecimiento visible, para el filtro. */
  @Publica()
  @Get('ciudades')
  async ciudades(@Req() peticion: FastifyRequest) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const { rows } = await this.base.pool.query<{ ciudad: string }>(
      `select distinct ciudad from (
         select co.ciudad from consultorio co
           join medico_consultorio mc on mc.consultorio_id = co.id and mc.activo
           join medico m on m.usuario_id = mc.medico_id
          where ${sqlMedicoVisible('m', pruebas)}
         union
         select ciudad from establecimiento e where ${sqlEstablecimientoVisible('e', pruebas)}
       ) c where ciudad is not null order by ciudad`,
    );
    return rows.map((r) => r.ciudad);
  }

  /** Qué filtros tienen hoy algún resultado: los que no, la web y la app no los enseñan. */
  @Publica()
  @Get('inventario')
  async inventario(@Req() peticion: FastifyRequest) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const { rows } = await this.base.pool.query<{ domicilio: boolean; rayosDomicilio: boolean; imagen: boolean }>(
      `with a_domicilio as (
         select pf.slug from medico m
           join profesion pf on pf.id = m.profesion_id
           join medico_consultorio mc on mc.medico_id = m.usuario_id and mc.activo
           join consultorio co on co.id = mc.consultorio_id and co.modalidad = 'domicilio'
          where ${sqlMedicoVisible('m', pruebas)}
       )
       select exists (select 1 from a_domicilio) as domicilio,
              exists (select 1 from a_domicilio where slug = 'radiologia') as "rayosDomicilio",
              exists (select 1 from establecimiento e where tipo = 'imagen' and ${sqlEstablecimientoVisible('e', pruebas)}) as imagen`,
    );
    return rows[0];
  }

  /**
   * Una tarjeta por médico: el consultorio más cercano si hay ubicación, si no
   * el que tenga antes una hora libre.
   */
  @Publica()
  @Get('medicos')
  async medicos(@Req() peticion: FastifyRequest, @Query() consulta: unknown) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const { q, especialidad, profesion, area, modalidad, ciudad, lat, lng } = esquemaBusqueda.parse(consulta);
    const conUbicacion = lat !== undefined && lng !== undefined;
    const columnas = sqlColumnasTarjeta(conUbicacion).replace('$LNG', '$7').replace('$LAT', '$8');
    const { rows } = await this.base.pool.query<FilaTarjeta>(
      `select ${columnas}
         from medico m
         join profesion pf on pf.id = m.profesion_id
         join usuario u on u.id = m.usuario_id
         join medico_consultorio mc on mc.medico_id = m.usuario_id and mc.activo
         join consultorio co on co.id = mc.consultorio_id
         left join clinica cl on cl.id = co.clinica_id and ${sqlClinicaVisible('cl', pruebas)}
        where ${sqlMedicoVisible('m', pruebas)}
          and ($1::text is null or u.nombre ilike '%' || $1 || '%' or m.profesion ilike '%' || $1 || '%'
               or pf.nombre ilike '%' || $1 || '%' or pf.plural ilike '%' || $1 || '%'
               or exists (select 1 from medico_especialidad me join especialidad e on e.id = me.especialidad_id
                           where me.medico_id = u.id and e.nombre ilike '%' || $1 || '%'))
          and ($2::uuid is null or exists (select 1 from medico_especialidad me
                                            where me.medico_id = u.id and me.especialidad_id = $2))
          and ($3::text is null or co.ciudad = $3)
          and ($4::text is null or pf.slug = $4)
          and ($5::modalidad is null or co.modalidad = $5)
          and ($6::area_salud is null or pf.area = $6)
          ${
            conUbicacion && modalidad === 'domicilio'
              ? `and st_dwithin(co.ubicacion, st_makepoint($7, $8)::geography, co.radio_km * 1000)`
              : ''
          }
        order by u.nombre
        limit 300`,
      conUbicacion
        ? [q ?? null, especialidad ?? null, ciudad ?? null, profesion ?? null, modalidad ?? null, area ?? null, lng, lat]
        : [q ?? null, especialidad ?? null, ciudad ?? null, profesion ?? null, modalidad ?? null, area ?? null],
    );
    const resultado = await this.agruparPorMedico(rows, conUbicacion);
    // Para las métricas del piloto: solo cuando la persona buscó algo, y sin el texto ni la ubicación.
    if (q || especialidad || profesion || area || modalidad || ciudad) {
      this.base.pool
        .query(
          `insert into busqueda (ciudad, profesion, area, modalidad, con_texto, resultados, con_hora) values ($1, $2, $3, $4, $5, $6, $7)`,
          [ciudad ?? null, profesion ?? null, area ?? null, modalidad ?? null, Boolean(q), resultado.length, resultado.filter((r) => r.proximaHora).length],
        )
        .catch(() => undefined);
    }
    return resultado;
  }

  /** Perfil público del médico con todos sus consultorios. */
  @Publica()
  @Get('medicos/:id')
  async perfilMedico(@Req() peticion: FastifyRequest, @Param('id', ParseUUIDPipe) id: string) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const { rows } = await this.base.pool.query<
      FilaTarjeta & {
        presentacion: string | null;
        habilidades: string[];
        idiomas: string[];
        formacion: { titulo: string; institucion: string; anio: number | null }[];
        ejerceDesde: number | null;
      }
    >(
      `select ${sqlColumnasTarjeta(false)}, m.presentacion, m.habilidades, m.idiomas, m.formacion, m.ejerce_desde as "ejerceDesde"
         from medico m
         join profesion pf on pf.id = m.profesion_id
         join usuario u on u.id = m.usuario_id
         join medico_consultorio mc on mc.medico_id = m.usuario_id and mc.activo
         join consultorio co on co.id = mc.consultorio_id
         left join clinica cl on cl.id = co.clinica_id and ${sqlClinicaVisible('cl', pruebas)}
        where m.usuario_id = $1 and ${sqlMedicoVisible('m', pruebas)}
        order by co.nombre`,
      [id],
    );
    if (rows.length === 0) {
      throw new ErrorNegocio('medico_no_encontrado', 'Este profesional no está disponible en el directorio.', HttpStatus.NOT_FOUND);
    }
    const proximas = await this.citas.proximasHoras(rows.map((r) => r.medicoConsultorioId));
    const primero = rows[0];
    return {
      medicoId: primero.medicoId,
      nombre: primero.nombre,
      profesion: primero.profesion,
      profesionSlug: primero.profesionSlug,
      disciplina: primero.disciplina,
      area: primero.area,
      fotoUrl: primero.foto ? this.almacen.url(primero.foto) : null,
      presentacion: primero.presentacion,
      habilidades: primero.habilidades,
      idiomas: primero.idiomas,
      formacion: primero.formacion,
      ejerceDesde: primero.ejerceDesde,
      especialidades: primero.especialidades,
      consultorios: rows.map((r) => ({
        medicoConsultorioId: r.medicoConsultorioId,
        consultorioId: r.consultorioId,
        nombre: r.consultorioNombre,
        direccion: r.direccion,
        ciudad: r.ciudad,
        estadoRegion: r.estadoRegion,
        lat: r.lat,
        lng: r.lng,
        modalidad: r.modalidad,
        radioKm: r.radioKm,
        precioUsd: r.precioUsd,
        clinicaSlug: r.clinicaSlug,
        clinicaNombre: r.clinicaNombre,
        proximaHora: proximas.get(r.medicoConsultorioId) ?? null,
      })),
    };
  }

  @Publica()
  @Get('clinicas')
  async clinicas(@Req() peticion: FastifyRequest, @Query() consulta: unknown) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const { q, ciudad } = esquemaBusqueda.parse(consulta);
    const { rows } = await this.base.pool.query(
      `select cl.slug, cl.nombre, cl.descripcion, cl.telefono, cl.whatsapp, cl.foto_url as "fotoUrl",
              count(distinct co.id)::int as sedes,
              json_agg(json_build_object('direccion', co.direccion, 'ciudad', co.ciudad,
                                         'lat', st_y(co.ubicacion::geometry), 'lng', st_x(co.ubicacion::geometry))
                       order by co.nombre) as puntos,
              array_remove(array_agg(distinct co.ciudad), null) as ciudades,
              (select count(distinct mc.medico_id)::int
                 from medico_consultorio mc join consultorio c2 on c2.id = mc.consultorio_id
                 join medico m on m.usuario_id = mc.medico_id
                where c2.clinica_id = cl.id and mc.activo and ${sqlMedicoVisible('m', pruebas)}) as medicos
         from clinica cl
         join consultorio co on co.clinica_id = cl.id
        where ${sqlClinicaVisible('cl', pruebas)}
          and ($1::text is null or cl.nombre ilike '%' || $1 || '%')
          and ($2::text is null or co.ciudad = $2)
        group by cl.id
        order by cl.nombre`,
      [q ?? null, ciudad ?? null],
    );
    return rows;
  }

  @Publica()
  @Get('clinicas/:slug')
  async perfilClinica(@Req() peticion: FastifyRequest, @Param('slug') slugCrudo: string) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const slug = esquemaSlug.parse(slugCrudo);
    const { rows } = await this.base.pool.query<{ id: string; slug: string; nombre: string }>(
      `select id, slug, nombre, descripcion, telefono, whatsapp, foto_url as "fotoUrl"
         from clinica cl where slug = $1 and ${sqlClinicaVisible('cl', pruebas)}`,
      [slug],
    );
    const clinica = rows[0];
    if (!clinica) throw new ErrorNegocio('clinica_no_encontrada', 'Esta clínica no está en el directorio.', HttpStatus.NOT_FOUND);
    const sedes = await this.base.pool.query(
      `select id, nombre, direccion, ciudad, estado_region as "estadoRegion",
              st_y(ubicacion::geometry) as lat, st_x(ubicacion::geometry) as lng
         from consultorio where clinica_id = $1 order by nombre`,
      [clinica.id],
    );
    const medicos = await this.base.pool.query<FilaTarjeta>(
      `select ${sqlColumnasTarjeta(false)}
         from medico m
         join profesion pf on pf.id = m.profesion_id
         join usuario u on u.id = m.usuario_id
         join medico_consultorio mc on mc.medico_id = m.usuario_id and mc.activo
         join consultorio co on co.id = mc.consultorio_id and co.clinica_id = $1
         left join clinica cl on cl.id = co.clinica_id
        where ${sqlMedicoVisible('m', pruebas)}
        order by u.nombre`,
      [clinica.id],
    );
    const { id: _id, ...publica } = clinica;
    return { ...publica, sedes: sedes.rows, medicos: await this.agruparPorMedico(medicos.rows, false) };
  }

  @Publica()
  @Get('establecimientos')
  async establecimientos(@Req() peticion: FastifyRequest, @Query() consulta: unknown) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const { tipo, q, ciudad } = esquemaEstablecimientos.parse(consulta);
    const { rows } = await this.base.pool.query(
      `select slug, tipo, nombre, descripcion, telefono, whatsapp, horario, foto_url as "fotoUrl", direccion, ciudad, estado_region as "estadoRegion",
              st_y(ubicacion::geometry) as lat, st_x(ubicacion::geometry) as lng
         from establecimiento e
        where ${sqlEstablecimientoVisible('e', pruebas)}
          and ($1::text is null or tipo::text = $1 or ($1 = 'diagnostico' and tipo in ('laboratorio', 'imagen')))
          and ($2::text is null or nombre ilike '%' || $2 || '%')
          and ($3::text is null or ciudad = $3)
        order by nombre
        limit 200`,
      [tipo ?? null, q ?? null, ciudad ?? null],
    );
    return rows;
  }

  @Publica()
  @Get('establecimientos/:slug')
  async perfilEstablecimiento(@Req() peticion: FastifyRequest, @Param('slug') slugCrudo: string) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const slug = esquemaSlug.parse(slugCrudo);
    const { rows } = await this.base.pool.query(
      `select slug, tipo, nombre, descripcion, telefono, whatsapp, horario, foto_url as "fotoUrl", direccion, ciudad, estado_region as "estadoRegion",
              st_y(ubicacion::geometry) as lat, st_x(ubicacion::geometry) as lng
         from establecimiento e where slug = $1 and ${sqlEstablecimientoVisible('e', pruebas)}`,
      [slug],
    );
    if (!rows[0]) throw new ErrorNegocio('establecimiento_no_encontrado', 'No está en el directorio.', HttpStatus.NOT_FOUND);
    return rows[0];
  }

  /** Puntos del mapa: consultorios con médicos visibles, farmacias y laboratorios. */
  @Publica()
  @Get('mapa')
  async mapa(@Req() peticion: FastifyRequest) {
    const pruebas = await verPruebas(this.base.pool, peticion);
    const consultorios = await this.base.pool.query(
      `select co.id, co.nombre, co.direccion, co.ciudad,
              st_y(co.ubicacion::geometry) as lat, st_x(co.ubicacion::geometry) as lng,
              cl.slug as "clinicaSlug", cl.nombre as "clinicaNombre", cl.foto_url as "clinicaFotoUrl",
              json_agg(json_build_object(
                'medicoId', u.id, 'nombre', u.nombre, 'profesion', m.profesion,
                'profesionSlug', (select slug from profesion where id = m.profesion_id),
                'especialidades', coalesce((select array_agg(e.nombre order by e.nombre)
                                              from medico_especialidad me join especialidad e on e.id = me.especialidad_id
                                             where me.medico_id = u.id), '{}')
              ) order by u.nombre) as medicos
         from consultorio co
         join medico_consultorio mc on mc.consultorio_id = co.id and mc.activo
         join medico m on m.usuario_id = mc.medico_id
         join usuario u on u.id = m.usuario_id
         left join clinica cl on cl.id = co.clinica_id and ${sqlClinicaVisible('cl', pruebas)}
        where ${sqlMedicoVisible('m', pruebas)}
          and co.modalidad = 'consultorio' -- una zona a domicilio no es un lugar al que ir
        group by co.id, cl.slug, cl.nombre, cl.foto_url`,
    );
    const establecimientos = await this.establecimientos(peticion, {});
    return { consultorios: consultorios.rows, establecimientos };
  }

  /** Tasa BCV del día. Sin una reciente responde null, y la app solo muestra dólares. */
  @Publica()
  @Get('tasa-bcv')
  async tasaBcv() {
    return this.tasa.vigente();
  }

  /** Escribirla a mano, si la fuente falla. Manda hasta que se publique una de un día posterior. */
  @Roles('admin')
  @Put('admin/tasa-bcv')
  async fijarTasaBcv(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const datos = esquemaTasa.parse(cuerpo);
    await this.tasa.guardar(datos, usuario.id);
    return datos;
  }

  /** Bandeja de avisos: la fuente de verdad en las tres plataformas (4.4). */
  @Get('avisos')
  async avisos(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select id, tipo, destino, cita_id as "citaId", titulo, cuerpo, creado_en as "creadoEn", leido_en as "leidoEn"
         from aviso where usuario_id = $1 order by creado_en desc limit 100`,
      [usuario.id],
    );
    return rows;
  }

  @Post('avisos/:id/leido')
  @HttpCode(204)
  async marcarLeido(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string) {
    await this.base.pool.query(
      `update aviso set leido_en = coalesce(leido_en, now()) where id = $1 and usuario_id = $2`,
      [id, usuario.id],
    );
  }

  /** Agrupa las filas por médico y añade la próxima hora libre. */
  private async agruparPorMedico(filas: FilaTarjeta[], conUbicacion: boolean) {
    const proximas = await this.citas.proximasHoras(filas.map((f) => f.medicoConsultorioId));
    const porMedico = new Map<string, { fila: FilaTarjeta; consultorios: number; aDomicilio: boolean }>();
    const mejor = (a: FilaTarjeta, b: FilaTarjeta) => {
      if (conUbicacion) return (a.distanciaMetros ?? Infinity) <= (b.distanciaMetros ?? Infinity);
      const ha = proximas.get(a.medicoConsultorioId)?.inicio ?? '9999';
      const hb = proximas.get(b.medicoConsultorioId)?.inicio ?? '9999';
      return ha <= hb;
    };
    for (const f of filas) {
      const actual = porMedico.get(f.medicoId);
      if (!actual) porMedico.set(f.medicoId, { fila: f, consultorios: 1, aDomicilio: f.modalidad === 'domicilio' });
      else {
        actual.consultorios += 1;
        if (f.modalidad === 'domicilio') actual.aDomicilio = true;
        if (!mejor(actual.fila, f)) actual.fila = f;
      }
    }
    const lista = [...porMedico.values()].map(({ fila: { foto, ...fila }, consultorios, aDomicilio }) => ({
      ...fila,
      fotoUrl: foto ? this.almacen.url(foto) : null,
      consultorios,
      /** Atiende también a domicilio (aunque la tarjeta muestre un consultorio). */
      aDomicilio,
      proximaHora: proximas.get(fila.medicoConsultorioId) ?? null,
    }));
    if (conUbicacion) lista.sort((a, b) => (a.distanciaMetros ?? Infinity) - (b.distanciaMetros ?? Infinity));
    return lista.slice(0, 60);
  }
}
