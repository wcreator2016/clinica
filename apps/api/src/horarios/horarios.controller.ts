import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { esquemaBloque, esquemaBloqueo, esquemaDia, esquemaRango, HorariosService } from './horarios.service';

const fecha = (texto: string) => z.iso.date({ message: 'Fecha inválida (AAAA-MM-DD).' }).parse(texto);

/** Horarios del médico (8.3): su semana por consultorio y los tramos en que no atiende. */
@Controller('medico')
@Roles('medico')
export class HorariosController {
  constructor(private readonly horarios: HorariosService) {}

  @Get('horarios')
  consultorios(@Usuario() usuario: UsuarioSesion) {
    return this.horarios.consultorios(usuario.id);
  }

  @Post('horarios')
  crear(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    return this.horarios.crearBloque(usuario.id, esquemaBloque.parse(cuerpo));
  }

  @Put('horarios/:id')
  cambiar(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown) {
    return this.horarios.cambiarBloque(usuario.id, id, esquemaBloque.parse(cuerpo));
  }

  @Delete('horarios/:id')
  @HttpCode(204)
  async borrar(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string) {
    await this.horarios.borrarBloque(usuario.id, id);
  }

  /** Reemplaza la plantilla de un día de la semana (0 = domingo). */
  @Put('plantilla/:diaSemana')
  @HttpCode(204)
  async plantillaDia(@Usuario() usuario: UsuarioSesion, @Param('diaSemana', ParseIntPipe) diaSemana: number, @Body() cuerpo: unknown) {
    await this.horarios.cambiarPlantillaDia(usuario.id, z.number().int().min(0).max(6).parse(diaSemana), esquemaDia.parse(cuerpo));
  }

  /** Días ajustados y citas activas de un rango (`?desde=AAAA-MM-DD&hasta=AAAA-MM-DD`). */
  @Get('calendario')
  calendario(@Usuario() usuario: UsuarioSesion, @Query() consulta: unknown) {
    return this.horarios.calendario(usuario.id, esquemaRango.parse(consulta));
  }

  /** Fija los bloques de una fecha; `{ bloques: [] }` cierra ese día. */
  @Put('calendario/:fecha')
  @HttpCode(204)
  async ajustarDia(@Usuario() usuario: UsuarioSesion, @Param('fecha') dia: string, @Body() cuerpo: unknown) {
    await this.horarios.ajustarDia(usuario.id, fecha(dia), esquemaDia.parse(cuerpo));
  }

  /** El día vuelve a seguir la plantilla semanal. */
  @Delete('calendario/:fecha')
  @HttpCode(204)
  async restaurarDia(@Usuario() usuario: UsuarioSesion, @Param('fecha') dia: string) {
    await this.horarios.restaurarDia(usuario.id, fecha(dia));
  }

  @Get('bloqueos')
  bloqueos(@Usuario() usuario: UsuarioSesion) {
    return this.horarios.bloqueos(usuario.id);
  }

  /** Si hay citas en el tramo responde 409 `citas_en_el_tramo` con la lista en `detalle`. */
  @Post('bloqueos')
  bloquear(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    return this.horarios.crearBloqueo(usuario.id, esquemaBloqueo.parse(cuerpo));
  }

  @Delete('bloqueos/:id')
  @HttpCode(204)
  async desbloquear(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string) {
    await this.horarios.borrarBloqueo(usuario.id, id);
  }
}
