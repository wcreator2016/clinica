ALTER TABLE "paciente" ADD COLUMN "sexo" text;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "foto" text;--> statement-breakpoint
ALTER TABLE "medico" DROP COLUMN "foto_url";--> statement-breakpoint
ALTER TABLE "paciente" ADD CONSTRAINT "paciente_sexo_valido" CHECK ("paciente"."sexo" is null or "paciente"."sexo" in ('femenino', 'masculino'));