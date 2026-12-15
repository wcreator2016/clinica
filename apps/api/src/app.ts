import 'reflect-metadata';
import type { IncomingMessage } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { idDePeticion, instalarObservabilidad } from './comun/observabilidad';
import { MAXIMO_FOTO } from './perfil/perfil.controller';

export async function crearApp(databaseUrl: string): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule.con(databaseUrl), new FastifyAdapter({ genReqId: (p: { headers: IncomingMessage['headers'] }) => idDePeticion(p.headers['x-request-id']) }), {
    logger: ['error', 'warn'],
  });
  // Los métodos se listan: por defecto Fastify no acepta DELETE ni PUT en el preflight (cerrar sesión, tasa BCV).
  app.enableCors({ origin: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  // Fotos de perfil: llegan como JPEG en crudo (sin multipart) y con su propio límite de tamaño.
  app
    .getHttpAdapter()
    .getInstance()
    .addContentTypeParser('image/jpeg', { parseAs: 'buffer', bodyLimit: MAXIMO_FOTO }, (_peticion, cuerpo, listo) =>
      listo(null, cuerpo),
    );
  instalarObservabilidad(app.getHttpAdapter().getInstance());
  app.enableShutdownHooks();
  return app;
}
