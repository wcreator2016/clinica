import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

export async function crearApp(databaseUrl: string): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule.con(databaseUrl), new FastifyAdapter(), {
    logger: ['error', 'warn'],
  });
  // Los métodos se listan: por defecto Fastify no acepta DELETE ni PUT en el preflight (cerrar sesión, tasa BCV).
  app.enableCors({ origin: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  app.enableShutdownHooks();
  return app;
}
