import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

export async function crearApp(databaseUrl: string): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule.con(databaseUrl), new FastifyAdapter(), {
    logger: ['error', 'warn'],
  });
  app.enableCors({ origin: true });
  app.enableShutdownHooks();
  return app;
}
