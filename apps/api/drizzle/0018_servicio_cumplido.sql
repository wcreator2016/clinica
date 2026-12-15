ALTER TYPE "public"."estado_solicitud" ADD VALUE 'cumplida';--> statement-breakpoint
ALTER TABLE "solicitud" ADD COLUMN "motivo_cierre" text;