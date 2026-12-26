CREATE TABLE "envio_mensaje" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dispositivo_id" uuid NOT NULL,
	"contraparte_id" uuid NOT NULL,
	"estado" "estado_envio" DEFAULT 'pendiente' NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"ultimo_intento_en" timestamp with time zone,
	"error" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dispositivo" ADD COLUMN "sesion_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "envio_mensaje" ADD CONSTRAINT "envio_mensaje_dispositivo_id_dispositivo_id_fk" FOREIGN KEY ("dispositivo_id") REFERENCES "public"."dispositivo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "envio_mensaje_pendiente" ON "envio_mensaje" USING btree ("dispositivo_id","contraparte_id") WHERE "envio_mensaje"."estado" = 'pendiente';--> statement-breakpoint
CREATE INDEX "envio_mensaje_por_enviar" ON "envio_mensaje" USING btree ("estado") WHERE "envio_mensaje"."estado" in ('pendiente', 'enviando');--> statement-breakpoint
ALTER TABLE "dispositivo" ADD CONSTRAINT "dispositivo_sesion_id_sesion_id_fk" FOREIGN KEY ("sesion_id") REFERENCES "public"."sesion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dispositivo_usuario" ON "dispositivo" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "dispositivo_sesion" ON "dispositivo" USING btree ("sesion_id");