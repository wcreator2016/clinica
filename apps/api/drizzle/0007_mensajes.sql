CREATE TABLE "conversacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"paciente_id" uuid NOT NULL,
	"medico_id" uuid NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_mensaje_en" timestamp with time zone,
	"leido_paciente_en" timestamp with time zone,
	"leido_medico_en" timestamp with time zone,
	"cerrada_en" timestamp with time zone,
	CONSTRAINT "conversacion_pareja_unica" UNIQUE("paciente_id","medico_id"),
	CONSTRAINT "conversacion_partes_distintas" CHECK ("conversacion"."paciente_id" <> "conversacion"."medico_id")
);
--> statement-breakpoint
CREATE TABLE "mensaje" (
	"id" uuid PRIMARY KEY NOT NULL,
	"conversacion_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"contenido_cifrado" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversacion" ADD CONSTRAINT "conversacion_paciente_id_usuario_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversacion" ADD CONSTRAINT "conversacion_medico_id_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensaje" ADD CONSTRAINT "mensaje_conversacion_id_conversacion_id_fk" FOREIGN KEY ("conversacion_id") REFERENCES "public"."conversacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensaje" ADD CONSTRAINT "mensaje_autor_id_usuario_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversacion_medico" ON "conversacion" USING btree ("medico_id","ultimo_mensaje_en");--> statement-breakpoint
CREATE INDEX "mensaje_conversacion" ON "mensaje" USING btree ("conversacion_id","creado_en");