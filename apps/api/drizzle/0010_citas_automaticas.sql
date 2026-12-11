ALTER TABLE "ocupacion_agenda" DROP CONSTRAINT "ocupacion_un_origen";--> statement-breakpoint
ALTER TABLE "cambio_cita" ADD COLUMN "conserva_original" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ocupacion_agenda" ADD COLUMN "cambio_id" uuid;--> statement-breakpoint
ALTER TABLE "cambio_cita" ADD CONSTRAINT "cambio_id_medico" UNIQUE("id","medico_id");--> statement-breakpoint
ALTER TABLE "ocupacion_agenda" ADD CONSTRAINT "ocupacion_cambio_coherente" FOREIGN KEY ("cambio_id","medico_id") REFERENCES "public"."cambio_cita"("id","medico_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocupacion_agenda" ADD CONSTRAINT "ocupacion_una_por_cambio" UNIQUE("cambio_id");--> statement-breakpoint
ALTER TABLE "ocupacion_agenda" ADD CONSTRAINT "ocupacion_un_origen" CHECK (num_nonnulls("ocupacion_agenda"."cita_id", "ocupacion_agenda"."bloqueo_id", "ocupacion_agenda"."cambio_id") = 1);--> statement-breakpoint
-- Todas las horas se confirman al instante: las que eran flexibles pasan a automáticas.
UPDATE "horario" SET "tipo" = 'automatica' WHERE "tipo" = 'flexible';--> statement-breakpoint
UPDATE "horario_fecha" SET "tipo" = 'automatica' WHERE "tipo" = 'flexible';
