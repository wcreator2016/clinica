import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { crearAviso } from '../citas/avisos';
import { ErrorNegocio } from '../comun/errores';
import { BaseDatos } from '../db/db.module';
import { MAXIMO_CONSULTORIOS } from './cuenta.controller';

const esquemaInvitacion = z.object({
  correo: z.email('Escribe el correo con el que el médico entra en Sanu.').trim().max(200),
});

interface Invitacion {
  id: string;
  consultorio_id: string;
  medico_id: string;
  estado: string;
  sede: string;
  clinica: string;
  negocio_id: string | null;
  medico: string;
}

/**
 * Médicos en las sedes de una clínica. La clínica invita a un médico por su correo; él acepta o rechaza
 * desde Horarios, y al aceptar la sede pasa a ser uno de sus consultorios. La clínica puede retirar una
 * invitación pendiente o quitar a un médico de la sede: deja de ofrecer horas ahí, pero las citas ya
 * reservadas se mantienen.
 */
@Controller()
export class SedesController {
  constructor(private readonly base: BaseDatos) {}

  // ------------------------------------------------------------------------
  // La clínica
  // ------------------------------------------------------------------------

  /** Por sede: los médicos que atienden ahí y las invitaciones pendientes. */
  @Get('negocio/sedes/equipo')
  @Roles('negocio')
  async equipo(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select co.id as "sedeId",
              coalesce((select json_agg(json_build_object(
                         'medicoConsultorioId', mc.id, 'medicoId', u.id, 'nombre', u.nombre, 'profesion', m.profesion,
                         'activo', mc.activo, 'quitado', mc.quitado_en is not null) order by mc.quitado_en nulls first, u.nombre)
                          from medico_consultorio mc join medico m on m.usuario_id = mc.medico_id join usuario u on u.id = mc.medico_id
                         where mc.consultorio_id = co.id), '[]') as medicos,
              coalesce((select json_agg(json_build_object('id', i.id, 'nombre', u.nombre, 'correo', u.correo, 'creadaEn', i.creada_en)
                                        order by i.creada_en desc)
                          from invitacion_sede i join usuario u on u.id = i.medico_id
                         where i.consultorio_id = co.id and i.estado = 'pendiente'), '[]') as invitaciones
         from negocio n join consultorio co on co.clinica_id = n.clinica_id
        where n.usuario_id = $1
        order by co.nombre`,
      [usuario.id],
    );
    return rows;
  }

  @Post('negocio/sedes/:id/invitaciones')
  @Roles('negocio')
  async invitar(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) sedeId: string, @Body() cuerpo: unknown) {
    const { correo } = esquemaInvitacion.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const sede = await this.sedePropia(c, usuario.id, sedeId);
      if (sede.estado === 'suspendido' || sede.estado === 'rechazado') {
        throw new ErrorNegocio('clinica_no_activa', 'Tu clínica no puede invitar médicos mientras su cuenta no esté activa.', HttpStatus.CONFLICT);
      }
      const { rows: medicos } = await c.query<{ id: string; nombre: string }>(
        `select u.id, u.nombre from usuario u join medico m on m.usuario_id = u.id where lower(u.correo) = lower($1) and u.rol = 'medico'`,
        [correo],
      );
      const medico = medicos[0];
      if (!medico) {
        throw new ErrorNegocio(
          'medico_no_encontrado',
          'No encontramos un profesional de Sanu con ese correo. Pídele que se registre en Sanu Pro y vuelve a invitarlo.',
          HttpStatus.NOT_FOUND,
        );
      }
      const { rows: ya } = await c.query<{ activo: boolean; quitado: boolean }>(
        `select activo, quitado_en is not null as quitado from medico_consultorio where medico_id = $1 and consultorio_id = $2`,
        [medico.id, sedeId],
      );
      if (ya[0] && !ya[0].quitado) {
        throw new ErrorNegocio('ya_atiende', `${medico.nombre} ya atiende en esta sede.`, HttpStatus.CONFLICT);
      }
      const { rows } = await c.query<{ id: string }>(
        `insert into invitacion_sede (consultorio_id, medico_id, invitada_por) values ($1, $2, $3)
         on conflict (consultorio_id, medico_id) where estado = 'pendiente' do nothing returning id`,
        [sedeId, medico.id, usuario.id],
      );
      if (!rows[0]) return; // Ya había una pendiente: no se le avisa dos veces.
      await crearAviso(c, {
        usuarioId: medico.id,
        claveEvento: `invitacion:${rows[0].id}`,
        tipo: 'sede',
        destino: 'horarios',
        titulo: `${sede.clinica} te invita a atender en su sede`,
        cuerpo: `${sede.clinica} quiere añadirte a su sede ${sede.nombre}. Acepta o rechaza la invitación en Horarios.`,
      });
    });
    return this.equipo(usuario);
  }

  @Post('negocio/invitaciones/:id/retirar')
  @Roles('negocio')
  async retirar(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    const { rowCount } = await this.base.pool.query(
      `update invitacion_sede i set estado = 'retirada', respondida_en = now()
         from consultorio co, negocio n
        where i.id = $1 and i.estado = 'pendiente' and co.id = i.consultorio_id and n.clinica_id = co.clinica_id and n.usuario_id = $2`,
      [id, usuario.id],
    );
    if (!rowCount) throw new ErrorNegocio('invitacion_no_encontrada', 'Esa invitación ya no está pendiente.', HttpStatus.NOT_FOUND);
    return this.equipo(usuario);
  }

  /** Quita a un médico de una sede: deja de ofrecer horas ahí; sus citas ya reservadas se mantienen. */
  @Post('negocio/sedes/:id/medicos/:mc/quitar')
  @Roles('negocio')
  async quitar(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', new ParseUUIDPipe()) sedeId: string,
    @Param('mc', new ParseUUIDPipe()) medicoConsultorioId: string,
  ) {
    await this.base.transaccion(async (c) => {
      const sede = await this.sedePropia(c, usuario.id, sedeId);
      const { rows } = await c.query<{ medico_id: string }>(
        `update medico_consultorio set activo = false, quitado_en = now()
          where id = $1 and consultorio_id = $2 and quitado_en is null returning medico_id`,
        [medicoConsultorioId, sedeId],
      );
      if (!rows[0]) throw new ErrorNegocio('medico_no_encontrado', 'Ese médico ya no atiende en esta sede.', HttpStatus.NOT_FOUND);
      await crearAviso(c, {
        usuarioId: rows[0].medico_id,
        claveEvento: `quitado:${medicoConsultorioId}:${Date.now()}`,
        tipo: 'sede',
        destino: 'horarios',
        titulo: `${sede.clinica} te quitó de una sede`,
        cuerpo: `Ya no ofreces horas en ${sede.nombre}. Las citas que ya tenías reservadas ahí se mantienen.`,
      });
    });
    return this.equipo(usuario);
  }

  // ------------------------------------------------------------------------
  // El médico
  // ------------------------------------------------------------------------

  @Get('medico/invitaciones')
  @Roles('medico')
  async invitaciones(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select i.id, cl.nombre as clinica, co.nombre as sede, co.direccion, co.ciudad, i.creada_en as "creadaEn"
         from invitacion_sede i join consultorio co on co.id = i.consultorio_id join clinica cl on cl.id = co.clinica_id
        where i.medico_id = $1 and i.estado = 'pendiente'
        order by i.creada_en desc`,
      [usuario.id],
    );
    return rows;
  }

  /** Acepta: la sede pasa a ser uno de sus consultorios (o vuelve a serlo, si la clínica lo había quitado). */
  @Post('medico/invitaciones/:id/aceptar')
  @Roles('medico')
  @HttpCode(HttpStatus.OK)
  async aceptar(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.base.transaccion(async (c) => {
      await c.query(`select 1 from medico where usuario_id = $1 for update`, [usuario.id]);
      const i = await this.invitacionPropia(c, usuario.id, id);
      const { rows: existente } = await c.query<{ id: string }>(
        `select id from medico_consultorio where medico_id = $1 and consultorio_id = $2`,
        [usuario.id, i.consultorio_id],
      );
      if (existente[0]) {
        await c.query(`update medico_consultorio set activo = true, quitado_en = null where id = $1`, [existente[0].id]);
      } else {
        const { rows } = await c.query<{ n: number }>(
          `select count(*)::int as n from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
            where mc.medico_id = $1 and co.modalidad = 'consultorio'`,
          [usuario.id],
        );
        if (rows[0].n >= MAXIMO_CONSULTORIOS) {
          throw new ErrorNegocio(
            'demasiados_consultorios',
            `Puedes tener hasta ${MAXIMO_CONSULTORIOS} consultorios. Desactiva o quita uno antes de aceptar.`,
          );
        }
        await c.query(`insert into medico_consultorio (medico_id, consultorio_id) values ($1, $2)`, [usuario.id, i.consultorio_id]);
      }
      await c.query(`update invitacion_sede set estado = 'aceptada', respondida_en = now() where id = $1`, [id]);
      await this.avisarClinica(c, i, true);
    });
    return this.invitaciones(usuario);
  }

  @Post('medico/invitaciones/:id/rechazar')
  @Roles('medico')
  @HttpCode(HttpStatus.OK)
  async rechazar(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.base.transaccion(async (c) => {
      const i = await this.invitacionPropia(c, usuario.id, id);
      await c.query(`update invitacion_sede set estado = 'rechazada', respondida_en = now() where id = $1`, [id]);
      await this.avisarClinica(c, i, false);
    });
    return this.invitaciones(usuario);
  }

  // ------------------------------------------------------------------------

  private async sedePropia(c: PoolClient, negocioId: string, sedeId: string) {
    const { rows } = await c.query<{ nombre: string; clinica: string; estado: string }>(
      `select co.nombre, cl.nombre as clinica, n.estado::text as estado
         from negocio n join consultorio co on co.clinica_id = n.clinica_id join clinica cl on cl.id = n.clinica_id
        where n.usuario_id = $1 and co.id = $2
        for update of n`,
      [negocioId, sedeId],
    );
    if (!rows[0]) throw new ErrorNegocio('sede_no_encontrada', 'No encontramos esa sede.', HttpStatus.NOT_FOUND);
    return rows[0];
  }

  private async invitacionPropia(c: PoolClient, medicoId: string, id: string): Promise<Invitacion> {
    const { rows } = await c.query<Invitacion>(
      `select i.id, i.consultorio_id, i.medico_id, i.estado::text as estado, co.nombre as sede, cl.nombre as clinica,
              n.usuario_id as negocio_id, u.nombre as medico
         from invitacion_sede i
         join consultorio co on co.id = i.consultorio_id
         join clinica cl on cl.id = co.clinica_id
         left join negocio n on n.clinica_id = cl.id
         join usuario u on u.id = i.medico_id
        where i.id = $1 and i.medico_id = $2
        for update of i`,
      [id, medicoId],
    );
    const i = rows[0];
    if (!i || i.estado !== 'pendiente') {
      throw new ErrorNegocio('invitacion_no_encontrada', 'Esa invitación ya no está pendiente.', HttpStatus.NOT_FOUND);
    }
    return i;
  }

  private async avisarClinica(c: PoolClient, i: Invitacion, acepto: boolean) {
    if (!i.negocio_id) return;
    await crearAviso(c, {
      usuarioId: i.negocio_id,
      claveEvento: `invitacion:${i.id}:${acepto ? 'aceptada' : 'rechazada'}`,
      tipo: 'sede',
      destino: 'perfil',
      titulo: acepto ? `${i.medico} ya atiende en ${i.sede}` : `${i.medico} no aceptó tu invitación`,
      cuerpo: acepto
        ? `Aceptó tu invitación: cuando publique sus horarios en ${i.sede}, aparecerá en la ficha de tu clínica.`
        : `${i.medico} rechazó la invitación para atender en ${i.sede}.`,
    });
  }
}
