CREATE TYPE "public"."proveedor_acceso" AS ENUM('google', 'facebook');--> statement-breakpoint
CREATE TABLE "identidad_externa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"proveedor" "proveedor_acceso" NOT NULL,
	"sujeto" text NOT NULL,
	"correo" text,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "usuario" ALTER COLUMN "clave_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "identidad_externa" ADD CONSTRAINT "identidad_externa_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "identidad_externa_unica" ON "identidad_externa" USING btree ("proveedor","sujeto");--> statement-breakpoint
CREATE INDEX "identidad_externa_usuario" ON "identidad_externa" USING btree ("usuario_id");