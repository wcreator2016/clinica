import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { ErrorNegocio } from '../comun/errores';
import { LimitePeticiones } from '../comun/limite';
import { esquemaMensaje, MensajesService, type ResumenConversacion } from './mensajes.service';
import { EQUIPO_ID, SoporteService } from './soporte.service';

const conCitas = (u: UsuarioSesion) => u.rol === 'paciente' || u.rol === 'medico';

/**
 * Bandeja de mensajes. Pacientes y médicos se escriben desde la primera cita confirmada entre ambos; además,
 * todos (también los negocios) tienen una conversación con el equipo de Sanu (`EQUIPO_ID`). El administrador
 * ve aquí las conversaciones de soporte de todos, nunca las de pacientes con médicos.
 */
@Controller()
export class MensajesController {
  /** Freno contra el envío masivo: 30 mensajes por minuto y usuario. */
  private readonly limite = new LimitePeticiones(30, 60_000);

  constructor(
    private readonly mensajes: MensajesService,
    private readonly soporte: SoporteService,
  ) {}

  @Get('conversaciones')
  async lista(@Usuario() usuario: UsuarioSesion): Promise<ResumenConversacion[]> {
    if (usuario.rol === 'admin') return this.soporte.listaEquipo();
    const conEquipo = await this.soporte.resumenUsuario(usuario);
    const otras = conCitas(usuario) ? await this.mensajes.lista(usuario) : [];
    // El equipo va en su sitio por fecha si ya hay mensajes; si no, al final.
    if (!conEquipo.ultimoMensaje) return [...otras, conEquipo];
    const fecha = (c: ResumenConversacion) => c.ultimoMensaje?.creadoEn ?? '';
    const i = otras.findIndex((c) => fecha(c) < conEquipo.ultimoMensaje!.creadoEn);
    return i === -1 ? [...otras, conEquipo] : [...otras.slice(0, i), conEquipo, ...otras.slice(i)];
  }

  /** Mensajes y no leídos de mensajes y avisos, para la insignia del menú. */
  @Get('bandeja/no-leidos')
  async noLeidos(@Usuario() usuario: UsuarioSesion) {
    const [cuenta, deSoporte] = await Promise.all([this.mensajes.noLeidos(usuario), this.soporte.noLeidos(usuario)]);
    return { mensajes: cuenta.mensajes + deSoporte, avisos: cuenta.avisos };
  }

  @Get('conversaciones/:contraparteId')
  conversacion(@Usuario() usuario: UsuarioSesion, @Param('contraparteId', ParseUUIDPipe) contraparteId: string) {
    if (usuario.rol === 'admin') return this.soporte.conversacionEquipo(usuario, contraparteId);
    if (contraparteId === EQUIPO_ID) return this.soporte.conversacionUsuario(usuario);
    if (!conCitas(usuario)) throw this.sinMensajes();
    return this.mensajes.conversacion(usuario, contraparteId);
  }

  @Post('conversaciones/:contraparteId/mensajes')
  enviar(
    @Usuario() usuario: UsuarioSesion,
    @Param('contraparteId', ParseUUIDPipe) contraparteId: string,
    @Body() cuerpo: unknown,
  ) {
    if (!this.limite.permitir(usuario.id)) {
      throw new ErrorNegocio('demasiados_mensajes', 'Vas muy rápido. Espera un momento antes de enviar más mensajes.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const datos = esquemaMensaje.parse(cuerpo);
    if (usuario.rol === 'admin') return this.soporte.enviarEquipo(usuario, contraparteId, datos);
    if (contraparteId === EQUIPO_ID) return this.soporte.enviarUsuario(usuario, datos);
    if (!conCitas(usuario)) throw this.sinMensajes();
    return this.mensajes.enviar(usuario, contraparteId, datos);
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

  private sinMensajes() {
    return new ErrorNegocio('sin_mensajes', 'Los mensajes son entre pacientes y médicos.', HttpStatus.FORBIDDEN);
  }
}
