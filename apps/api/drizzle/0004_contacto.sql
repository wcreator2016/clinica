CREATE TYPE "public"."motivo_contacto" AS ENUM('general', 'profesional', 'problema');--> statement-breakpoint
CREATE TABLE "mensaje_contacto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"motivo" "motivo_contacto" DEFAULT 'general' NOT NULL,
	"nombre" text NOT NULL,
	"correo" text NOT NULL,
	"mensaje" text NOT NULL,
	"atendido_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mensaje_contacto_largos" CHECK (length("mensaje_contacto"."nombre") <= 80 and length("mensaje_contacto"."correo") <= 120 and length("mensaje_contacto"."mensaje") <= 2000)
);
--> statement-breakpoint
ALTER TABLE "mensaje_contacto" ADD CONSTRAINT "mensaje_contacto_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mensaje_contacto_pendientes" ON "mensaje_contacto" USING btree ("creado_en") WHERE "mensaje_contacto"."atendido_en" is null;