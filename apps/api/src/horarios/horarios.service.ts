import { HttpStatus, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { fechaHora } from '../citas/avisos';
import { liberarCaducadasQueSolapan } from '../citas/vencimientos';
import { codigoPg, ErrorNegocio, PG_EXCLUSION } from '../comun/errores';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Usa el formato HH:MM.');

const campos = {
  medicoConsultorioId: z.uuid(),
  inicio: hora,
  fin: hora,
  duracionMinutos: z.number().int().min(10, 'Cada cita dura al menos 10 minutos.').max(240, 'Cada cita dura como máximo 4 horas.'),
  /**
   * Todas las horas se confirman al instante: el médico ya dijo que tiene ese tiempo libre.
   * Se acepta el campo por compatibilidad con versiones viejas de la app, pero se guarda siempre «automatica».
   */
  tipo: z
    .enum(['automatica', 'flexible'])
    .optional()
    .transform(() => 'automatica' as const),
};

/** Las horas tienen sentido y cabe al menos una cita. */
function conHorasValidas<T extends z.ZodType<{ inicio: string; fin: string; duracionMinutos: number }>>(esquema: T) {
  return esquema
    .refine((b) => b.fin > b.inicio, { message: 'La hora de fin debe ser posterior a la de inicio.', path: ['fin'] })
    .refine((b) => minutos(b.fin) - minutos(b.inicio) >= b.duracionMinutos, {
      message: 'En ese tramo no cabe ni una cita de esa duración.',
      path: ['duracionMinutos'],
    });
}

/** Un bloque de la plantilla semanal. */
export const esquemaBloque = conHorasValidas(
  z.object({
    ...campos,
    /** 0 = domingo … 6 = sábado. */
    diaSemana: z.number().int().min(0).max(6),
  }),
);

const esquemaTramo = conHorasValidas(z.object(campos));
type Tramo = z.infer<typeof esquemaTramo>;

/** Todos los bloques de un día (de la plantilla o de una fecha). Sin bloques = no atiende. */
export const esquemaDia = z.object({ bloques: z.array(esquemaTramo).max(12, 'Como máximo 12 bloques por día.') });

export const esquemaRango = z.object({ desde: z.iso.date(), hasta: z.iso.date() });

export const esquemaBloqueo = z
  .object({
    desde: z.iso.datetime({ offset: true }),
    hasta: z.iso.datetime({ offset: true }),
    motivo: z.string().trim().max(200).optional(),
  })
  .refine((b) => new Date(b.hasta) > new Date(b.desde), { message: 'El final debe ser posterior al inicio.', path: ['hasta'] })
  .refine((b) => new Date(b.hasta).getTime() - new Date(b.desde).getTime() <= 90 * 86_400_000, {
    message: 'Un bloqueo dura como máximo 90 días.',
    path: ['hasta'],
  });

function minutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const recortar = (t: string) => t.slice(0, 5);

export interface BloqueHorario {
  id: string;
  diaSemana: number;
  inicio: string;
  fin: string;
  duracionMinutos: number;
  tipo: 'automatica' | 'flexible';
}

/**
 * Horarios del médico (8.3): bloques semanales por consultorio y bloqueos (vacaciones, quirófano, guardias…).
 * Los turnos libres se calculan al vuelo desde los bloques; los bloqueos ocupan la agenda como una cita.
 */
@Injectable()
export class HorariosService {
  constructor(private readonly base: BaseDatos) {}

  /** Consultorios del médico con sus bloques semanales. */
  async consultorios(medicoId: string) {
    const { rows } = await this.base.pool.query<{
      medicoConsultorioId: string;
      nombre: string;
      direccion: string;
      activo: boolean;
      bloques: (BloqueHorario & { inicio: string; fin: string })[];
    }>(
      `select mc.id as "medicoConsultorioId", co.nombre, co.direccion, mc.activo,
              coalesce(json_agg(json_build_object(
                'id', h.id, 'diaSemana', h.dia_semana, 'inicio', to_char(h.inicio, 'HH24:MI'), 'fin', to_char(h.fin, 'HH24:MI'),
                'duracionMinutos', h.duracion_minutos, 'tipo', h.tipo) order by h.dia_semana, h.inicio)
                filter (where h.id is not null), '[]') as bloques
         from medico_consultorio mc
         join consultorio co on co.id = mc.consultorio_id
         left join horario h on h.medico_consultorio_id = mc.id
        where mc.medico_id = $1
        group by mc.id, co.nombre, co.direccion, mc.activo
        order by mc.activo desc, co.nombre`,
      [medicoId],
    );
    return rows;
  }

  async crearBloque(medicoId: string, datos: z.infer<typeof esquemaBloque>): Promise<BloqueHorario> {
    return this.base.transaccion(async (c) => {
      await this.comprobarConsultorio(c, medicoId, datos.medicoConsultorioId);
      await this.comprobarSolape(c, medicoId, datos, null);
      const { rows } = await c.query<BloqueHorario>(
        `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo)
         values ($1, $2, $3, $4, $5, $6)
         returning id, dia_semana as "diaSemana", to_char(inicio, 'HH24:MI') as inicio, to_char(fin, 'HH24:MI') as fin,
                   duracion_minutos as "duracionMinutos", tipo`,
        [datos.medicoConsultorioId, datos.diaSemana, datos.inicio, datos.fin, datos.duracionMinutos, datos.tipo],
      );
      return rows[0];
    });
  }

  async cambiarBloque(medicoId: string, id: string, datos: z.infer<typeof esquemaBloque>): Promise<BloqueHorario> {
    return this.base.transaccion(async (c) => {
      await this.bloqueDelMedico(c, medicoId, id);
      await this.comprobarConsultorio(c, medicoId, datos.medicoConsultorioId);
      await this.comprobarSolape(c, medicoId, datos, id);
      const { rows } = await c.query<BloqueHorario>(
        `update horario set medico_consultorio_id = $2, dia_semana = $3, inicio = $4, fin = $5, duracion_minutos = $6, tipo = $7
          where id = $1
         returning id, dia_semana as "diaSemana", to_char(inicio, 'HH24:MI') as inicio, to_char(fin, 'HH24:MI') as fin,
                   duracion_minutos as "duracionMinutos", tipo`,
        [id, datos.medicoConsultorioId, datos.diaSemana, datos.inicio, datos.fin, datos.duracionMinutos, datos.tipo],
      );
      return rows[0];
    });
  }

  /** Quitar un bloque no toca las citas ya reservadas: solo deja de ofrecer horas nuevas. */
  async borrarBloque(medicoId: string, id: string): Promise<void> {
    await this.base.transaccion(async (c) => {
      await this.bloqueDelMedico(c, medicoId, id);
      await c.query(`delete from horario where id = $1`, [id]);
    });
  }

  // -------------------------------------------------------------------------
  // Calendario: la plantilla semanal y los días ajustados a mano
  // -------------------------------------------------------------------------

  /** Reemplaza la plantilla de un día de la semana (p. ej. «todos los martes») en todos sus consultorios. */
  async cambiarPlantillaDia(medicoId: string, diaSemana: number, datos: z.infer<typeof esquemaDia>) {
    await this.base.transaccion(async (c) => {
      await this.bloquearMedico(c, medicoId);
      await this.comprobarTramos(c, medicoId, datos.bloques, DIAS[diaSemana]);
      await c.query(
        `delete from horario h using medico_consultorio mc
          where mc.id = h.medico_consultorio_id and mc.medico_id = $1 and h.dia_semana = $2`,
        [medicoId, diaSemana],
      );
      for (const b of datos.bloques) {
        await c.query(
          `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo) values ($1, $2, $3, $4, $5, $6)`,
          [b.medicoConsultorioId, diaSemana, b.inicio, b.fin, b.duracionMinutos, b.tipo],
        );
      }
    });
  }

  /** Días ajustados y citas activas entre dos fechas (ambas incluidas), para pintar el calendario. */
  async calendario(medicoId: string, { desde, hasta }: z.infer<typeof esquemaRango>) {
    if (hasta < desde || (new Date(hasta).getTime() - new Date(desde).getTime()) / 86_400_000 > 62) {
      throw new ErrorNegocio('rango_invalido', 'Pide como máximo dos meses.', HttpStatus.BAD_REQUEST);
    }
    const [ajustes, citas] = await Promise.all([
      this.base.pool.query<{ fecha: string; bloques: (Tramo & { id: string })[] }>(
        `select to_char(da.fecha, 'YYYY-MM-DD') as fecha,
                coalesce(json_agg(json_build_object(
                  'id', hf.id, 'medicoConsultorioId', hf.medico_consultorio_id, 'inicio', to_char(hf.inicio, 'HH24:MI'),
                  'fin', to_char(hf.fin, 'HH24:MI'), 'duracionMinutos', hf.duracion_minutos, 'tipo', hf.tipo) order by hf.inicio)
                  filter (where hf.id is not null), '[]') as bloques
           from dia_ajustado da
           left join horario_fecha hf on hf.medico_id = da.medico_id and hf.fecha = da.fecha
          where da.medico_id = $1 and da.fecha between $2 and $3
          group by da.fecha
          order by da.fecha`,
        [medicoId, desde, hasta],
      ),
      this.base.pool.query<{ id: string; inicio: Date; fin: Date; estado: string; pacienteNombre: string; medicoConsultorioId: string }>(
        `select ci.id, ci.inicio, ci.fin, ci.estado, coalesce(f.nombre, u.nombre) as "pacienteNombre",
                ci.medico_consultorio_id as "medicoConsultorioId"
           from cita ci
           join usuario u on u.id = ci.paciente_id
           left join familiar f on f.id = ci.familiar_id
          where ci.medico_id = $1 and ci.estado in ('pendiente', 'confirmada', 'cambio_propuesto')
            and (ci.estado <> 'pendiente' or ci.vence_en > now())
            and (ci.inicio at time zone '${ZONA_HORARIA}')::date between $2 and $3
          order by ci.inicio`,
        [medicoId, desde, hasta],
      ),
    ]);
    return { ajustes: ajustes.rows, citas: citas.rows };
  }

  /**
   * Fija los bloques de una fecha concreta, sin tocar la plantilla. Sin bloques, ese día no atiende.
   * Las citas ya reservadas se mantienen: el calendario las muestra para que el médico las mueva.
   */
  async ajustarDia(medicoId: string, fecha: string, datos: z.infer<typeof esquemaDia>) {
    await this.base.transaccion(async (c) => {
      await this.comprobarFecha(c, fecha);
      await this.bloquearMedico(c, medicoId);
      await this.comprobarTramos(c, medicoId, datos.bloques, 'ese día');
      await c.query(`insert into dia_ajustado (medico_id, fecha) values ($1, $2) on conflict do nothing`, [medicoId, fecha]);
      await c.query(`delete from horario_fecha where medico_id = $1 and fecha = $2`, [medicoId, fecha]);
      for (const b of datos.bloques) {
        await c.query(
          `insert into horario_fecha (medico_id, fecha, medico_consultorio_id, inicio, fin, duracion_minutos, tipo)
           values ($1, $2, $3, $4, $5, $6, $7)`,
          [medicoId, fecha, b.medicoConsultorioId, b.inicio, b.fin, b.duracionMinutos, b.tipo],
        );
      }
    });
  }

  /** Quita el ajuste: ese día vuelve a seguir la plantilla semanal. */
  async restaurarDia(medicoId: string, fecha: string): Promise<void> {
    await this.base.pool.query(`delete from dia_ajustado where medico_id = $1 and fecha = $2`, [medicoId, fecha]);
  }

  private async comprobarFecha(c: Pick<BaseDatos['pool'], 'query'>, fecha: string) {
    const { rows } = await c.query<{ pasada: boolean; lejana: boolean }>(
      `select $1::date < (now() at time zone '${ZONA_HORARIA}')::date as pasada,
              $1::date > (now() at time zone '${ZONA_HORARIA}')::date + 400 as lejana`,
      [fecha],
    );
    if (rows[0].pasada) throw new ErrorNegocio('fecha_pasada', 'Ese día ya pasó.', HttpStatus.BAD_REQUEST);
    if (rows[0].lejana) throw new ErrorNegocio('fecha_lejana', 'Solo puedes ajustar los próximos 13 meses.', HttpStatus.BAD_REQUEST);
  }

  /** Serializa los cambios de horario de un médico. */
  private async bloquearMedico(c: Pick<BaseDatos['pool'], 'query'>, medicoId: string) {
    await c.query(`select usuario_id from medico where usuario_id = $1 for update`, [medicoId]);
  }

  /** Los consultorios son del médico y los bloques del día no se cruzan entre sí. */
  private async comprobarTramos(c: Pick<BaseDatos['pool'], 'query'>, medicoId: string, bloques: Tramo[], dia: string) {
    const ids = [...new Set(bloques.map((b) => b.medicoConsultorioId))];
    const { rows } = await c.query<{ id: string; nombre: string }>(
      `select mc.id, co.nombre from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
        where mc.id = any($1::uuid[]) and mc.medico_id = $2`,
      [ids, medicoId],
    );
    if (rows.length !== ids.length) throw new ErrorNegocio('consultorio_ajeno', 'Ese consultorio no es tuyo.', HttpStatus.NOT_FOUND);
    const nombre = new Map(rows.map((r) => [r.id, r.nombre]));
    const orden = [...bloques].sort((a, b) => a.inicio.localeCompare(b.inicio));
    for (let i = 1; i < orden.length; i++) {
      const [a, b] = [orden[i - 1], orden[i]];
      if (b.inicio < a.fin) {
        throw new ErrorNegocio(
          'horario_solapado',
          `El bloque de ${b.inicio} a ${b.fin} se cruza con el de ${a.inicio} a ${a.fin} en ${nombre.get(a.medicoConsultorioId)} ${dia}.`,
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // Bloqueos
  // -------------------------------------------------------------------------

  /** Bloqueos que aún no terminaron, del más próximo al más lejano. */
  async bloqueos(medicoId: string) {
    const { rows } = await this.base.pool.query<{ id: string; desde: Date; hasta: Date; motivo: string | null }>(
      `select id, desde, hasta, motivo from bloqueo where medico_id = $1 and hasta > now() order by desde`,
      [medicoId],
    );
    return rows;
  }

  /**
   * Bloquea un tramo de la agenda. Si ya hay citas en ese tramo, no bloquea nada y devuelve la lista
   * para que el médico las resuelva antes (10.1). Un inicio ya pasado empieza ahora.
   */
  async crearBloqueo(medicoId: string, datos: z.infer<typeof esquemaBloqueo>) {
    return this.base.transaccion(async (c) => {
      const { rows: ahoraFila } = await c.query<{ ahora: Date }>(`select clock_timestamp() as ahora`);
      const ahora = ahoraFila[0].ahora;
      const desde = new Date(Math.max(new Date(datos.desde).getTime(), ahora.getTime()));
      const hasta = new Date(datos.hasta);
      if (hasta <= desde) {
        throw new ErrorNegocio('bloqueo_pasado', 'Ese tramo ya pasó.', HttpStatus.BAD_REQUEST);
      }

      // Las solicitudes y propuestas ya caducadas no cuentan: se vencen ahora.
      await liberarCaducadasQueSolapan(c, medicoId, desde, hasta);
      const choques = await this.citasEnTramo(c, medicoId, desde, hasta);
      if (choques.length > 0) throw this.errorChoques(choques);

      const { rows } = await c.query<{ id: string; desde: Date; hasta: Date; motivo: string | null }>(
        `insert into bloqueo (medico_id, desde, hasta, motivo) values ($1, $2, $3, $4) returning id, desde, hasta, motivo`,
        [medicoId, desde, hasta, datos.motivo || null],
      );
      await c.query('savepoint ocupar');
      try {
        await c.query(`insert into ocupacion_agenda (medico_id, intervalo, bloqueo_id) values ($1, tstzrange($2, $3, '[)'), $4)`, [
          medicoId,
          desde,
          hasta,
          rows[0].id,
        ]);
      } catch (error) {
        if (codigoPg(error) !== PG_EXCLUSION) throw error;
        await c.query('rollback to savepoint ocupar');
        // Otro bloqueo que se solapa, o una cita que entró justo ahora.
        const otras = await this.citasEnTramo(c, medicoId, desde, hasta);
        if (otras.length > 0) throw this.errorChoques(otras);
        throw new ErrorNegocio('bloqueo_solapado', 'Ya tienes un bloqueo que se cruza con ese tramo. Revísalo en la lista.');
      }
      return rows[0];
    });
  }

  async borrarBloqueo(medicoId: string, id: string): Promise<void> {
    const { rowCount } = await this.base.pool.query(`delete from bloqueo where id = $1 and medico_id = $2`, [id, medicoId]);
    if (!rowCount) throw new ErrorNegocio('bloqueo_no_encontrado', 'Ese bloqueo ya no existe.', HttpStatus.NOT_FOUND);
  }

  // -------------------------------------------------------------------------

  private async citasEnTramo(c: Pick<BaseDatos['pool'], 'query'>, medicoId: string, desde: Date, hasta: Date) {
    const { rows } = await c.query<{ id: string; inicio: Date; estado: string; pacienteNombre: string; consultorioNombre: string }>(
      `select ci.id, ci.inicio, ci.estado, coalesce(f.nombre, u.nombre) as "pacienteNombre", co.nombre as "consultorioNombre"
         from ocupacion_agenda o
         join cita ci on ci.id = o.cita_id
         join usuario u on u.id = ci.paciente_id
         left join familiar f on f.id = ci.familiar_id
         join medico_consultorio mc on mc.id = ci.medico_consultorio_id
         join consultorio co on co.id = mc.consultorio_id
        where o.medico_id = $1 and o.intervalo && tstzrange($2, $3, '[)')
        order by ci.inicio`,
      [medicoId, desde, hasta],
    );
    return rows;
  }

  private errorChoques(citas: { id: string; inicio: Date; estado: string; pacienteNombre: string; consultorioNombre: string }[]) {
    const texto =
      citas.length === 1
        ? 'Tienes 1 cita en ese tramo. Muévela o cancélala antes de bloquearlo.'
        : `Tienes ${citas.length} citas en ese tramo. Muévelas o cancélalas antes de bloquearlo.`;
    return new ErrorNegocio(
      'citas_en_el_tramo',
      texto,
      HttpStatus.CONFLICT,
      citas.map((ci) => ({ ...ci, inicio: ci.inicio.toISOString(), cuando: fechaHora(ci.inicio) })),
    );
  }

  private async comprobarConsultorio(c: Pick<BaseDatos['pool'], 'query'>, medicoId: string, mcId: string) {
    const { rowCount } = await c.query(`select 1 from medico_consultorio where id = $1 and medico_id = $2`, [mcId, medicoId]);
    if (!rowCount) throw new ErrorNegocio('consultorio_ajeno', 'Ese consultorio no es tuyo.', HttpStatus.NOT_FOUND);
  }

  private async bloqueDelMedico(c: Pick<BaseDatos['pool'], 'query'>, medicoId: string, id: string) {
    const { rowCount } = await c.query(
      `select 1 from horario h join medico_consultorio mc on mc.id = h.medico_consultorio_id
        where h.id = $1 and mc.medico_id = $2 for update of h`,
      [id, medicoId],
    );
    if (!rowCount) throw new ErrorNegocio('horario_no_encontrado', 'Ese bloque de horario ya no existe.', HttpStatus.NOT_FOUND);
  }

  /** Un médico no puede estar en dos consultorios a la vez: los bloques del mismo día no se cruzan. */
  private async comprobarSolape(
    c: Pick<BaseDatos['pool'], 'query'>,
    medicoId: string,
    b: z.infer<typeof esquemaBloque>,
    excepto: string | null,
  ) {
    // Bloquea los bloques del médico para que dos cambios simultáneos no se crucen.
    await c.query(`select id from medico_consultorio where medico_id = $1 for update`, [medicoId]);
    const { rows } = await c.query<{ inicio: string; fin: string; nombre: string }>(
      `select h.inicio::text, h.fin::text, co.nombre
         from horario h
         join medico_consultorio mc on mc.id = h.medico_consultorio_id
         join consultorio co on co.id = mc.consultorio_id
        where mc.medico_id = $1 and h.dia_semana = $2 and h.inicio < $4::time and h.fin > $3::time
          and ($5::uuid is null or h.id <> $5::uuid)
        limit 1`,
      [medicoId, b.diaSemana, b.inicio, b.fin, excepto],
    );
    if (rows[0]) {
      const o = rows[0];
      throw new ErrorNegocio(
        'horario_solapado',
        `Se cruza con tu horario del ${DIAS[b.diaSemana]} de ${recortar(o.inicio)} a ${recortar(o.fin)} en ${o.nombre}.`,
      );
    }
  }
}
