import { Body, Controller, Delete, Get, HttpCode, Post, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AuthService, esquemaInicio, esquemaRegistro } from './auth.service';
import type { UsuarioSesion } from './auth.service';
import { Publica, tokenDe, Usuario } from './auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Crea una cuenta de paciente y devuelve la sesión. */
  @Publica()
  @Post('registro')
  registrar(@Body() cuerpo: unknown) {
    return this.auth.registrarPaciente(esquemaRegistro.parse(cuerpo));
  }

  @Publica()
  @Post('sesion')
  @HttpCode(200)
  iniciar(@Body() cuerpo: unknown) {
    return this.auth.iniciarSesion(esquemaInicio.parse(cuerpo));
  }

  @Delete('sesion')
  @HttpCode(204)
  async cerrar(@Req() peticion: FastifyRequest) {
    const token = tokenDe(peticion);
    if (token) await this.auth.cerrarSesion(token);
  }

  @Get('yo')
  yo(@Usuario() usuario: UsuarioSesion) {
    return usuario;
  }
}
