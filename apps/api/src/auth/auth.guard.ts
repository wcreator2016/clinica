import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { ErrorNegocio } from '../comun/errores';
import { AuthService, UsuarioSesion } from './auth.service';

const ROLES = 'roles';
const PUBLICA = 'publica';

/** Ruta accesible sin sesión. */
export const Publica = () => SetMetadata(PUBLICA, true);
/** Restringe la ruta a uno o varios roles. */
export const Roles = (...roles: UsuarioSesion['rol'][]) => SetMetadata(ROLES, roles);

type PeticionConUsuario = FastifyRequest & { usuario?: UsuarioSesion; token?: string };

export function tokenDe(peticion: FastifyRequest): string | undefined {
  const cabecera = peticion.headers.authorization;
  if (!cabecera?.startsWith('Bearer ')) return undefined;
  return cabecera.slice('Bearer '.length).trim() || undefined;
}

/** Exige sesión en todas las rutas salvo las marcadas con `@Publica()`. */
@Injectable()
export class GuardiaSesion implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const objetivos = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLICA, objetivos)) return true;

    const peticion = contexto.switchToHttp().getRequest<PeticionConUsuario>();
    const token = tokenDe(peticion);
    const usuario = token ? await this.auth.usuarioDeToken(token) : null;
    if (!usuario) {
      throw new ErrorNegocio('sin_sesion', 'Inicia sesión para continuar.', HttpStatus.UNAUTHORIZED);
    }

    const roles = this.reflector.getAllAndOverride<UsuarioSesion['rol'][] | undefined>(ROLES, objetivos);
    if (roles && !roles.includes(usuario.rol)) {
      throw new ErrorNegocio('sin_permiso', 'Tu cuenta no tiene acceso a esta función.', HttpStatus.FORBIDDEN);
    }

    peticion.usuario = usuario;
    peticion.token = token;
    return true;
  }
}

/** Usuario de la sesión actual. */
export const Usuario = createParamDecorator((_dato: unknown, contexto: ExecutionContext) => {
  return contexto.switchToHttp().getRequest<PeticionConUsuario>().usuario as UsuarioSesion;
});
