import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Publica, Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { validarClave, Resultado } from '../comun/idempotencia';
import { CitasService, esquemaCancelacion, esquemaDisponibilidad, esquemaReserva } from './citas.service';

function responder<T>(respuesta: FastifyReply, resultado: Resultado<T>) {
  respuesta.status(resultado.estadoHttp);
  if (resultado.repetida) respuesta.header('Idempotent-Replayed', 'true');
  return resultado.cuerpo;
}

@Controller()
export class CitasController {
  constructor(private readonly citas: CitasService) {}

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
}
