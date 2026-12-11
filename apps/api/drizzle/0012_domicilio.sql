CREATE TYPE "public"."modalidad" AS ENUM('consultorio', 'domicilio');--> statement-breakpoint
CREATE TABLE "direccion_paciente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"paciente_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"direccion" text NOT NULL,
	"referencia" text NOT NULL,
	"ciudad" text,
	"ubicacion" geography(Point,4326) NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cita" ADD COLUMN "domicilio_direccion" text;--> statement-breakpoint
ALTER TABLE "cita" ADD COLUMN "domicilio_referencia" text;--> statement-breakpoint
ALTER TABLE "cita" ADD COLUMN "domicilio_ubicacion" geography(Point,4326);--> statement-breakpoint
ALTER TABLE "consultorio" ADD COLUMN "modalidad" "modalidad" DEFAULT 'consultorio' NOT NULL;--> statement-breakpoint
ALTER TABLE "consultorio" ADD COLUMN "radio_km" smallint;--> statement-breakpoint
ALTER TABLE "medico_consultorio" ADD COLUMN "margen_minutos" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "direccion_paciente" ADD CONSTRAINT "direccion_paciente_paciente_id_paciente_usuario_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."paciente"("usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "direccion_por_paciente" ON "direccion_paciente" USING btree ("paciente_id");--> statement-breakpoint
ALTER TABLE "cita" ADD CONSTRAINT "cita_domicilio_completo" CHECK (num_nonnulls("cita"."domicilio_direccion", "cita"."domicilio_referencia", "cita"."domicilio_ubicacion") in (0, 3));--> statement-breakpoint
ALTER TABLE "consultorio" ADD CONSTRAINT "consultorio_domicilio_con_radio" CHECK (("consultorio"."modalidad" = 'domicilio') = ("consultorio"."radio_km" is not null) and ("consultorio"."modalidad" = 'consultorio' or "consultorio"."clinica_id" is null));--> statement-breakpoint
ALTER TABLE "consultorio" ADD CONSTRAINT "consultorio_radio_valido" CHECK ("consultorio"."radio_km" is null or "consultorio"."radio_km" between 1 and 100);--> statement-breakpoint
ALTER TABLE "medico_consultorio" ADD CONSTRAINT "medico_consultorio_margen_valido" CHECK ("medico_consultorio"."margen_minutos" between 0 and 180);