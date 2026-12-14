CREATE TYPE "public"."estado_presupuesto" AS ENUM('enviado', 'elegido', 'descartado', 'retirado');--> statement-breakpoint
CREATE TYPE "public"."estado_solicitud" AS ENUM('abierta', 'asignada', 'cancelada');--> statement-breakpoint
CREATE TYPE "public"."linea_servicio" AS ENUM('traslados', 'tecnica');--> statement-breakpoint
ALTER TYPE "public"."destino_aviso" ADD VALUE 'servicio';--> statement-breakpoint
ALTER TYPE "public"."tipo_aviso" ADD VALUE 'servicio';--> statement-breakpoint
ALTER TYPE "public"."tipo_negocio" ADD VALUE 'traslados';--> statement-breakpoint
ALTER TYPE "public"."tipo_negocio" ADD VALUE 'tecnica';--> statement-breakpoint
CREATE TABLE "presupuesto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"solicitud_id" uuid NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"monto" numeric(12, 2) NOT NULL,
	"moneda" "moneda" NOT NULL,
	"mensaje" text,
	"estado" "estado_presupuesto" DEFAULT 'enviado' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "presupuesto_uno_por_proveedor" UNIQUE("solicitud_id","proveedor_id"),
	CONSTRAINT "presupuesto_monto" CHECK ("presupuesto"."monto" > 0)
);
--> statement-breakpoint
CREATE TABLE "proveedor" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"telefono" text,
	"whatsapp" text,
	"ciudad" text NOT NULL,
	"base" geography(Point,4326) NOT NULL,
	"radio_km" integer NOT NULL,
	CONSTRAINT "proveedor_radio" CHECK ("proveedor"."radio_km" between 5 and 500)
);
--> statement-breakpoint
CREATE TABLE "solicitud" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"linea" "linea_servicio" NOT NULL,
	"solicitante_id" uuid NOT NULL,
	"categoria" text NOT NULL,
	"descripcion" text NOT NULL,
	"direccion" text NOT NULL,
	"ciudad" text NOT NULL,
	"ubicacion" geography(Point,4326) NOT NULL,
	"destino_direccion" text,
	"destino_ciudad" text,
	"destino_ubicacion" geography(Point,4326),
	"ida_y_vuelta" boolean DEFAULT false NOT NULL,
	"fecha_deseada" timestamp with time zone,
	"telefono" text NOT NULL,
	"estado" "estado_solicitud" DEFAULT 'abierta' NOT NULL,
	"cerrada_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "solicitud_destino_segun_linea" CHECK (("solicitud"."linea"::text = 'traslados') = ("solicitud"."destino_ubicacion" is not null and "solicitud"."destino_direccion" is not null))
);
--> statement-breakpoint
ALTER TABLE "negocio" DROP CONSTRAINT "negocio_ficha_segun_tipo";--> statement-breakpoint
ALTER TABLE "presupuesto" ADD CONSTRAINT "presupuesto_solicitud_id_solicitud_id_fk" FOREIGN KEY ("solicitud_id") REFERENCES "public"."solicitud"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuesto" ADD CONSTRAINT "presupuesto_proveedor_id_proveedor_usuario_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proveedor" ADD CONSTRAINT "proveedor_usuario_id_negocio_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."negocio"("usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_solicitante_id_usuario_id_fk" FOREIGN KEY ("solicitante_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "presupuesto_por_proveedor" ON "presupuesto" USING btree ("proveedor_id","creado_en");--> statement-breakpoint
CREATE INDEX "solicitud_abiertas" ON "solicitud" USING btree ("linea","estado","creado_en");--> statement-breakpoint
CREATE INDEX "solicitud_por_solicitante" ON "solicitud" USING btree ("solicitante_id","creado_en");--> statement-breakpoint
ALTER TABLE "negocio" ADD CONSTRAINT "negocio_ficha_segun_tipo" CHECK (("negocio"."tipo"::text = 'clinica') = ("negocio"."clinica_id" is not null) and ("negocio"."tipo"::text in ('farmacia', 'laboratorio', 'imagen')) = ("negocio"."establecimiento_id" is not null));--> statement-breakpoint
-- A mano: un solo presupuesto elegido por solicitud, y búsqueda por zona.
CREATE UNIQUE INDEX "presupuesto_un_elegido" ON "presupuesto" ("solicitud_id") WHERE "estado" = 'elegido';--> statement-breakpoint
CREATE INDEX "solicitud_ubicacion" ON "solicitud" USING gist ("ubicacion");
