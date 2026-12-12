CREATE TYPE "public"."motivo_enlace_clave" AS ENUM('recuperar', 'invitacion');--> statement-breakpoint
CREATE TABLE "enlace_clave" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"motivo" "motivo_enlace_clave" NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"usado_en" timestamp with time zone,
	CONSTRAINT "enlace_clave_tokenHash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "enlace_clave" ADD CONSTRAINT "enlace_clave_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "enlace_clave_usuario" ON "enlace_clave" USING btree ("usuario_id");