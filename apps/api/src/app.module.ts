import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AsistenteController } from './asistente/asistente.controller';
import { ContactoController } from './asistente/contacto.controller';
import { AuthController } from './auth/auth.controller';
import { GuardiaSesion } from './auth/auth.guard';
import { AuthService } from './auth/auth.service';
import { VerificadorProveedores } from './auth/proveedores';
import { CitasController } from './citas/citas.controller';
import { CitasService } from './citas/citas.service';
import { RespuestasService } from './citas/respuestas.service';
import { TareaCorreos } from './citas/tarea-correos';
import { TareaTelefono } from './citas/tarea-telefono';
import { TareaVencimientos } from './citas/tarea-vencimientos';
import { Telefono } from './comun/telefono';
import { Correo } from './comun/correo';
import { NegocioController } from './registro/negocio.controller';
import { ProveedorController, SolicitudesController } from './servicios/servicios.controller';
import { AdminNegociosController } from './registro/admin-negocios.controller';
import { Almacen } from './comun/almacen';
import { FiltroErrores } from './comun/errores';
import { DbModule } from './db/db.module';
import { DirectorioController } from './directorio/directorio.controller';
import { TasaBcvServicio } from './directorio/tasa-bcv';
import { DomicilioController } from './domicilio/domicilio.controller';
import { HorariosController } from './horarios/horarios.controller';
import { HorariosService } from './horarios/horarios.service';
import { MensajesController } from './mensajes/mensajes.controller';
import { EquipoController } from './mensajes/equipo.controller';
import { MensajesService } from './mensajes/mensajes.service';
import { SoporteService } from './mensajes/soporte.service';
import { PerfilController } from './perfil/perfil.controller';
import { ResumenMedicoController } from './perfil/resumen-medico.controller';
import { AdminController } from './registro/admin.controller';
import { MetricasController } from './registro/metricas.controller';
import { CuentaController } from './registro/cuenta.controller';
import { SedesController } from './registro/sedes.controller';
import { SaludController } from './salud.controller';

@Module({})
export class AppModule {
  static con(databaseUrl: string): DynamicModule {
    return {
      module: AppModule,
      imports: [DbModule.con(databaseUrl)],
      controllers: [SaludController, AuthController, CitasController, DirectorioController, AsistenteController, ContactoController, PerfilController, MensajesController, HorariosController, ResumenMedicoController, DomicilioController, CuentaController, AdminController, NegocioController, AdminNegociosController, SolicitudesController, ProveedorController, MetricasController, EquipoController, SedesController],
      providers: [
        AuthService,
        Almacen,
        Correo,
        Telefono,
        VerificadorProveedores,
        CitasService,
        RespuestasService,
        TareaVencimientos,
        TareaCorreos,
        TareaTelefono,
        TasaBcvServicio,
        MensajesService,
        SoporteService,
        HorariosService,
        { provide: APP_GUARD, useClass: GuardiaSesion },
        { provide: APP_FILTER, useClass: FiltroErrores },
      ],
    };
  }
}
