import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Ip, Param, Post, Put, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  AuthService,
  esquemaFacebook,
  esquemaGoogle,
  esquemaInicio,
  esquemaNuevaClave,
  esquemaOlvido,
  esquemaRegistro,
  esquemaRegistroNegocio,
  esquemaRegistroProfesional,
  esquemaTelefono,
} from './auth.service';
import { ErrorNegocio } from '../comun/errores';
import { LimitePeticiones } from '../comun/limite';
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

  /** Crea la cuenta de un negocio (Sanu Clínica, Farma o Lab) pendiente de revisión y devuelve la sesión. */
  @Publica()
  @Post('registro-negocio')
  registrarNegocio(@Body() cuerpo: unknown) {
    return this.auth.registrarNegocio(esquemaRegistroNegocio.parse(cuerpo));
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

  private readonly limiteOlvidoIp = new LimitePeticiones(5, 15 * 60_000);
  private readonly limiteOlvidoCorreo = new LimitePeticiones(3, 60 * 60_000);

  /** «Olvidé mi contraseña»: manda un enlace si el correo es de una cuenta (responde igual si no). */
  @Publica()
  @Post('clave/olvido')
  @HttpCode(HttpStatus.ACCEPTED)
  async olvido(@Body() cuerpo: unknown, @Ip() ip: string) {
    const { correo } = esquemaOlvido.parse(cuerpo);
    if (!this.limiteOlvidoIp.permitir(ip) || !this.limiteOlvidoCorreo.permitir(correo.toLowerCase())) {
      throw new ErrorNegocio('demasiados_intentos', 'Ya te enviamos varios enlaces. Revisa tu correo o espera un rato.', HttpStatus.TOO_MANY_REQUESTS);
    }
    await this.auth.pedirEnlaceClave(correo);
    return { recibido: true };
  }

  /** Revisa un enlace de contraseña antes de mostrar el formulario. */
  @Publica()
  @Get('clave/:token')
  revisarEnlace(@Param('token') token: string) {
    return this.auth.revisarEnlaceClave(esquemaNuevaClave.shape.token.parse(token));
  }

  /** Elige la contraseña con el enlace y entra. */
  @Publica()
  @Post('clave')
  @HttpCode(200)
  fijarClave(@Body() cuerpo: unknown) {
    return this.auth.fijarClave(esquemaNuevaClave.parse(cuerpo));
  }

  @Delete('sesion')
  @HttpCode(204)
  async cerrar(@Req() peticion: FastifyRequest) {
    const token = tokenDe(peticion);
    if (token) await this.auth.cerrarSesion(token);
  }

  /** El teléfono de esta sesión recibe los avisos (4.4). Se puede repetir sin efecto. */
  @Put('telefono')
  @HttpCode(204)
  async telefono(@Req() peticion: FastifyRequest, @Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    await this.auth.registrarTelefono(tokenDe(peticion)!, usuario.id, esquemaTelefono.parse(cuerpo));
  }

  @Get('yo')
  yo(@Usuario() usuario: UsuarioSesion) {
    return usuario;
  }
}
