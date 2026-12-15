CREATE TYPE "public"."estado_invitacion" AS ENUM('pendiente', 'aceptada', 'rechazada', 'retirada');--> statement-breakpoint
ALTER TYPE "public"."destino_aviso" ADD VALUE 'horarios';--> statement-breakpoint
ALTER TYPE "public"."tipo_aviso" ADD VALUE 'sede';--> statement-breakpoint
CREATE TABLE "invitacion_sede" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"consultorio_id" uuid NOT NULL,
	"medico_id" uuid NOT NULL,
	"invitada_por" uuid,
	"estado" "estado_invitacion" DEFAULT 'pendiente' NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"respondida_en" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "medico_consultorio" ADD COLUMN "quitado_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invitacion_sede" ADD CONSTRAINT "invitacion_sede_consultorio_id_consultorio_id_fk" FOREIGN KEY ("consultorio_id") REFERENCES "public"."consultorio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitacion_sede" ADD CONSTRAINT "invitacion_sede_medico_id_medico_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitacion_sede" ADD CONSTRAINT "invitacion_sede_invitada_por_usuario_id_fk" FOREIGN KEY ("invitada_por") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invitacion_sede_una_pendiente" ON "invitacion_sede" USING btree ("consultorio_id","medico_id") WHERE "invitacion_sede"."estado" = 'pendiente';--> statement-breakpoint
CREATE INDEX "invitacion_sede_por_medico" ON "invitacion_sede" USING btree ("medico_id","estado");--> statement-breakpoint
-- Ciudad de los pacientes que no la indicaron: la de su primera dirección a domicilio y, si no, la del
-- lugar donde más citas tuvieron (si coincide con el estado que dieron). Pueden cambiarla en su perfil.
UPDATE "paciente" p SET "ciudad" = d."ciudad"
  FROM (SELECT DISTINCT ON ("paciente_id") "paciente_id", trim("ciudad") AS "ciudad"
          FROM "direccion_paciente" WHERE nullif(trim("ciudad"), '') IS NOT NULL
         ORDER BY "paciente_id", "creada_en") d
 WHERE p."usuario_id" = d."paciente_id" AND nullif(trim(p."ciudad"), '') IS NULL;--> statement-breakpoint
UPDATE "paciente" p SET "ciudad" = x."ciudad", "estado_region" = coalesce(p."estado_region", x."estado_region")
  FROM (SELECT DISTINCT ON (ci."paciente_id") ci."paciente_id", co."ciudad", co."estado_region"
          FROM "cita" ci
          JOIN "medico_consultorio" mc ON mc."id" = ci."medico_consultorio_id"
          JOIN "consultorio" co ON co."id" = mc."consultorio_id"
         WHERE nullif(trim(co."ciudad"), '') IS NOT NULL
         GROUP BY ci."paciente_id", co."ciudad", co."estado_region"
         ORDER BY ci."paciente_id", count(*) DESC, max(ci."inicio") DESC) x
 WHERE p."usuario_id" = x."paciente_id" AND nullif(trim(p."ciudad"), '') IS NULL
   AND (p."estado_region" IS NULL OR lower(p."estado_region") = lower(coalesce(x."estado_region", p."estado_region")));
