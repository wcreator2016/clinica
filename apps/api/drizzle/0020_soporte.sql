CREATE TYPE "public"."destino_comunicado" AS ENUM('pacientes', 'profesionales', 'negocios', 'todos');--> statement-breakpoint
ALTER TYPE "public"."destino_aviso" ADD VALUE 'equipo';--> statement-breakpoint
ALTER TYPE "public"."tipo_aviso" ADD VALUE 'equipo';--> statement-breakpoint
CREATE TABLE "comunicado" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"autor_id" uuid,
	"destino" "destino_comunicado" NOT NULL,
	"ciudad" text,
	"titulo" text NOT NULL,
	"cuerpo" text NOT NULL,
	"enviados" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversacion_soporte" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_mensaje_en" timestamp with time zone,
	"leido_usuario_en" timestamp with time zone,
	"leido_equipo_en" timestamp with time zone,
	CONSTRAINT "conversacion_soporte_usuarioId_unique" UNIQUE("usuario_id")
);
--> statement-breakpoint
CREATE TABLE "mensaje_soporte" (
	"id" uuid PRIMARY KEY NOT NULL,
	"conversacion_id" uuid NOT NULL,
	"autor_id" uuid,
	"del_equipo" boolean NOT NULL,
	"contenido_cifrado" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comunicado" ADD CONSTRAINT "comunicado_autor_id_usuario_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversacion_soporte" ADD CONSTRAINT "conversacion_soporte_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensaje_soporte" ADD CONSTRAINT "mensaje_soporte_conversacion_id_conversacion_soporte_id_fk" FOREIGN KEY ("conversacion_id") REFERENCES "public"."conversacion_soporte"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensaje_soporte" ADD CONSTRAINT "mensaje_soporte_autor_id_usuario_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversacion_soporte_reciente" ON "conversacion_soporte" USING btree ("ultimo_mensaje_en");--> statement-breakpoint
CREATE INDEX "mensaje_soporte_conversacion" ON "mensaje_soporte" USING btree ("conversacion_id","creado_en");