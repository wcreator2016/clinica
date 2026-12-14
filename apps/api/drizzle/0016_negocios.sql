CREATE TYPE "public"."tipo_negocio" AS ENUM('clinica', 'farmacia', 'laboratorio', 'imagen');--> statement-breakpoint
ALTER TYPE "public"."rol_usuario" ADD VALUE 'negocio';--> statement-breakpoint
CREATE TABLE "negocio" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"tipo" "tipo_negocio" NOT NULL,
	"clinica_id" uuid,
	"establecimiento_id" uuid,
	"rif" text NOT NULL,
	"documento" text,
	"estado" "estado_alta" DEFAULT 'pendiente' NOT NULL,
	"motivo_estado" text,
	"revisado_en" timestamp with time zone,
	"revisado_por" uuid,
	"prueba_hasta" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "negocio_clinicaId_unique" UNIQUE("clinica_id"),
	CONSTRAINT "negocio_establecimientoId_unique" UNIQUE("establecimiento_id"),
	CONSTRAINT "negocio_ficha_segun_tipo" CHECK (("negocio"."tipo" = 'clinica') = ("negocio"."clinica_id" is not null) and ("negocio"."tipo" = 'clinica') = ("negocio"."establecimiento_id" is null))
);
--> statement-breakpoint
ALTER TABLE "pago" ALTER COLUMN "medico_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "pago" ADD COLUMN "negocio_id" uuid;--> statement-breakpoint
ALTER TABLE "negocio" ADD CONSTRAINT "negocio_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "negocio" ADD CONSTRAINT "negocio_clinica_id_clinica_id_fk" FOREIGN KEY ("clinica_id") REFERENCES "public"."clinica"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "negocio" ADD CONSTRAINT "negocio_establecimiento_id_establecimiento_id_fk" FOREIGN KEY ("establecimiento_id") REFERENCES "public"."establecimiento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "negocio" ADD CONSTRAINT "negocio_revisado_por_usuario_id_fk" FOREIGN KEY ("revisado_por") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "negocio_por_estado" ON "negocio" USING btree ("estado");--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_negocio_id_negocio_usuario_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocio"("usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_de_alguien" CHECK (num_nonnulls("pago"."medico_id", "pago"."negocio_id") = 1);--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_negocio_solo_suscripcion" CHECK ("pago"."negocio_id" is null or "pago"."concepto" = 'suscripcion');--> statement-breakpoint
-- Como en los profesionales: los períodos de suscripción de un negocio no se solapan.
ALTER TABLE "pago"
  ADD CONSTRAINT "pago_periodos_negocio_sin_solapes"
  EXCLUDE USING gist (
    "negocio_id" WITH =,
    daterange("periodo_desde", "periodo_hasta", '[]') WITH &&
  ) WHERE ("anulado_en" IS NULL AND "concepto" = 'suscripcion' AND "negocio_id" IS NOT NULL);
