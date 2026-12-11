import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { ErrorNegocio } from '../comun/errores';
import { LimitePeticiones } from '../comun/limite';
import { esquemaMensaje, MensajesService } from './mensajes.service';

/** Mensajes entre paciente y médico: desde la primera cita confirmada entre ambos. */
@Controller()
export class MensajesController {
  /** Freno contra el envío masivo: 30 mensajes por minuto y usuario. */
  private readonly limite = new LimitePeticiones(30, 60_000);

  constructor(private readonly mensajes: MensajesService) {}

  @Roles('paciente', 'medico')
  @Get('conversaciones')
  lista(@Usuario() usuario: UsuarioSesion) {
    return this.mensajes.lista(usuario);
  }

  /** Mensajes y no leídos de mensajes y avisos, para la insignia del menú. */
  @Get('bandeja/no-leidos')
  noLeidos(@Usuario() usuario: UsuarioSesion) {
    return this.mensajes.noLeidos(usuario);
  }

  @Roles('paciente', 'medico')
  @Get('conversaciones/:contraparteId')
  conversacion(@Usuario() usuario: UsuarioSesion, @Param('contraparteId', ParseUUIDPipe) contraparteId: string) {
    return this.mensajes.conversacion(usuario, contraparteId);
  }

  @Roles('paciente', 'medico')
  @Post('conversaciones/:contraparteId/mensajes')
  enviar(
    @Usuario() usuario: UsuarioSesion,
    @Param('contraparteId', ParseUUIDPipe) contraparteId: string,
    @Body() cuerpo: unknown,
  ) {
    if (!this.limite.permitir(usuario.id)) {
      throw new ErrorNegocio('demasiados_mensajes', 'Vas muy rápido. Espera un momento antes de enviar más mensajes.', HttpStatus.TOO_MANY_REQUESTS);
    }
    return this.mensajes.enviar(usuario, contraparteId, esquemaMensaje.parse(cuerpo));
  }

  @Roles('medico')
  @Post('conversaciones/:contraparteId/cerrar')
  @HttpCode(204)
  async cerrar(@Usuario() usuario: UsuarioSesion, @Param('contraparteId', ParseUUIDPipe) contraparteId: string) {
    await this.mensajes.cerrar(usuario, contraparteId, true);
  }

  @Roles('medico')
  @Post('conversaciones/:contraparteId/reabrir')
  @HttpCode(204)
  async reabrir(@Usuario() usuario: UsuarioSesion, @Param('contraparteId', ParseUUIDPipe) contraparteId: string) {
    await this.mensajes.cerrar(usuario, contraparteId, false);
  }
}
