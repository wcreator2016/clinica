import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Publica, Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { validarClave, Resultado } from '../comun/idempotencia';
import { CitasService, esquemaCancelacion, esquemaDisponibilidad, esquemaReserva } from './citas.service';
import {
  esquemaAgenda,
  esquemaCancelarMedico,
  esquemaDeclinar,
  esquemaProponer,
  esquemaResultado,
  RespuestasService,
} from './respuestas.service';

function responder<T>(respuesta: FastifyReply, resultado: Resultado<T>) {
  respuesta.status(resultado.estadoHttp);
  if (resultado.repetida) respuesta.header('Idempotent-Replayed', 'true');
  return resultado.cuerpo;
}

@Controller()
export class CitasController {
  constructor(
    private readonly citas: CitasService,
    private readonly respuestas: RespuestasService,
  ) {}

  /** Turnos libres de un médico en un consultorio. */
  @Publica()
  @Get('consultorios-medico/:id/disponibilidad')
  disponibilidad(@Param('id', ParseUUIDPipe) id: string, @Query() consulta: unknown) {
    return this.citas.disponibilidad(id, esquemaDisponibilidad.parse(consulta));
  }

  /** Reservar una hora automática o solicitar una flexible. Requiere `Idempotency-Key`. */
  @Roles('paciente')
  @Post('citas')
  async reservar(
    @Usuario() usuario: UsuarioSesion,
    @Headers('idempotency-key') clave: string | undefined,
    @Body() cuerpo: unknown,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    const resultado = await this.citas.reservar(usuario.id, validarClave(clave), esquemaReserva.parse(cuerpo));
    return responder(respuesta, resultado);
  }

  @Roles('paciente')
  @Get('citas/mias')
  mias(@Usuario() usuario: UsuarioSesion) {
    return this.citas.misCitas(usuario.id);
  }

  @Roles('paciente')
  @Post('citas/:id/cancelar')
  async cancelar(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Body() cuerpo: unknown,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    const resultado = await this.citas.cancelarPorPaciente(
      usuario.id,
      id,
      validarClave(clave),
      esquemaCancelacion.parse(cuerpo ?? {}),
    );
    return responder(respuesta, resultado);
  }

  // -------------------------------------------------------------------------
  // Cambio de hora: respuesta del paciente (10.2)
  // -------------------------------------------------------------------------

  @Roles('paciente')
  @Post('citas/:id/aceptar-cambio')
  async aceptarCambio(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    return responder(respuesta, await this.respuestas.aceptarCambio(usuario.id, id, validarClave(clave)));
  }

  @Roles('paciente')
  @Post('citas/:id/rechazar-cambio')
  async rechazarCambio(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    return responder(respuesta, await this.respuestas.rechazarCambio(usuario.id, id, validarClave(clave)));
  }

  // -------------------------------------------------------------------------
  // Médico: solicitudes de horas flexibles (4.1, 8.3)
  // -------------------------------------------------------------------------

  /** Solicitudes por responder, cambios esperando al paciente y próximas citas. */
  @Roles('medico')
  @Get('medico/citas')
  citasDelMedico(@Usuario() usuario: UsuarioSesion) {
    return this.respuestas.citasDelMedico(usuario.id);
  }

  /** Horas libres del médico para proponer un cambio (de todos sus consultorios). */
  @Roles('medico')
  @Get('medico/horas-libres')
  horasParaProponer(@Usuario() usuario: UsuarioSesion, @Query() consulta: unknown) {
    return this.citas.horasParaProponer(usuario.id, esquemaDisponibilidad.parse(consulta));
  }

  @Roles('medico')
  @Post('citas/:id/aceptar')
  async aceptar(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    return responder(respuesta, await this.respuestas.aceptarSolicitud(usuario.id, id, validarClave(clave)));
  }

  @Roles('medico')
  @Post('citas/:id/declinar')
  async declinar(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Body() cuerpo: unknown,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    const datos = esquemaDeclinar.parse(cuerpo ?? {});
    return responder(respuesta, await this.respuestas.declinarSolicitud(usuario.id, id, validarClave(clave), datos));
  }

  @Roles('medico')
  @Post('citas/:id/proponer')
  async proponer(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Body() cuerpo: unknown,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    const datos = esquemaProponer.parse(cuerpo);
    return responder(respuesta, await this.respuestas.proponerHora(usuario.id, id, validarClave(clave), datos));
  }

  /** Agenda por días del médico (hora de Caracas). */
  @Roles('medico')
  @Get('medico/agenda')
  agenda(@Usuario() usuario: UsuarioSesion, @Query() consulta: unknown) {
    return this.respuestas.agenda(usuario.id, esquemaAgenda.parse(consulta));
  }

  /** El médico cancela una cita, siempre con motivo. */
  @Roles('medico')
  @Post('citas/:id/cancelar-medico')
  async cancelarMedico(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Body() cuerpo: unknown,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    const datos = esquemaCancelarMedico.parse(cuerpo ?? {});
    return responder(respuesta, await this.respuestas.cancelarPorMedico(usuario.id, id, validarClave(clave), datos));
  }

  /** El médico marca la cita como atendida o no asistió. */
  @Roles('medico')
  @Post('citas/:id/resultado')
  async resultado(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') clave: string | undefined,
    @Body() cuerpo: unknown,
    @Res({ passthrough: true }) respuesta: FastifyReply,
  ) {
    const datos = esquemaResultado.parse(cuerpo ?? {});
    return responder(respuesta, await this.respuestas.marcarResultado(usuario.id, id, validarClave(clave), datos));
  }
}
