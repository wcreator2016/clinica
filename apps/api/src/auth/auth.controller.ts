import { Body, Controller, Delete, Get, HttpCode, Post, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AuthService, esquemaFacebook, esquemaGoogle, esquemaInicio, esquemaRegistro, esquemaRegistroProfesional } from './auth.service';
import { VerificadorProveedores } from './proveedores';
import type { UsuarioSesion } from './auth.service';
import { Publica, tokenDe, Usuario } from './auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly proveedores: VerificadorProveedores,
  ) {}

  /** Crea una cuenta de paciente y devuelve la sesión. */
  @Publica()
  @Post('registro')
  registrar(@Body() cuerpo: unknown) {
    return this.auth.registrarPaciente(esquemaRegistro.parse(cuerpo));
  }

  /** Crea una cuenta de profesional pendiente de aprobación y devuelve la sesión. */
  @Publica()
  @Post('registro-profesional')
  registrarProfesional(@Body() cuerpo: unknown) {
    return this.auth.registrarProfesional(esquemaRegistroProfesional.parse(cuerpo));
  }

  @Publica()
  @Post('sesion')
  @HttpCode(200)
  iniciar(@Body() cuerpo: unknown) {
    return this.auth.iniciarSesion(esquemaInicio.parse(cuerpo));
  }

  /** Entrar o registrarse con Google (`id_token` del cliente). */
  @Publica()
  @Post('google')
  @HttpCode(200)
  async google(@Body() cuerpo: unknown) {
    const { idToken } = esquemaGoogle.parse(cuerpo);
    return this.auth.accesoExterno(await this.proveedores.google(idToken));
  }

  /** Entrar o registrarse con Facebook (token de acceso del cliente). */
  @Publica()
  @Post('facebook')
  @HttpCode(200)
  async facebook(@Body() cuerpo: unknown) {
    const { accessToken } = esquemaFacebook.parse(cuerpo);
    return this.auth.accesoExterno(await this.proveedores.facebook(accessToken));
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
