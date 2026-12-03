CREATE TYPE "public"."estado_alta" AS ENUM('pendiente', 'aprobado', 'rechazado', 'suspendido');--> statement-breakpoint
CREATE TYPE "public"."tipo_establecimiento" AS ENUM('farmacia', 'laboratorio');--> statement-breakpoint
CREATE TABLE "ajuste" (
	"clave" text PRIMARY KEY NOT NULL,
	"valor" jsonb NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_por" uuid
);
--> statement-breakpoint
CREATE TABLE "clinica" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"telefono" text,
	"whatsapp" text,
	"estado" "estado_alta" DEFAULT 'pendiente' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clinica_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "establecimiento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" "tipo_establecimiento" NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"telefono" text,
	"whatsapp" text,
	"horario" text,
	"direccion" text NOT NULL,
	"estado_region" text,
	"ciudad" text,
	"ubicacion" geography(Point,4326) NOT NULL,
	"estado" "estado_alta" DEFAULT 'pendiente' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "establecimiento_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "familiar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"paciente_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"parentesco" text NOT NULL,
	"cedula" text,
	"fecha_nacimiento" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "familiar_id_paciente" UNIQUE("id","paciente_id")
);
--> statement-breakpoint
ALTER TABLE "cita" ADD COLUMN "familiar_id" uuid;--> statement-breakpoint
ALTER TABLE "consultorio" ADD COLUMN "estado_region" text;--> statement-breakpoint
ALTER TABLE "consultorio" ADD COLUMN "ciudad" text;--> statement-breakpoint
ALTER TABLE "consultorio" ADD COLUMN "clinica_id" uuid;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "profesion" text DEFAULT 'Médico' NOT NULL;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "cedula" text;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "matricula" text;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "presentacion" text;--> statement-breakpoint
ALTER TABLE "medico_consultorio" ADD COLUMN "precio_consulta_usd" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "paciente" ADD COLUMN "estado_region" text;--> statement-breakpoint
ALTER TABLE "paciente" ADD COLUMN "ciudad" text;--> statement-breakpoint
ALTER TABLE "ajuste" ADD CONSTRAINT "ajuste_actualizado_por_usuario_id_fk" FOREIGN KEY ("actualizado_por") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "familiar" ADD CONSTRAINT "familiar_paciente_id_paciente_usuario_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."paciente"("usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "establecimiento_por_tipo" ON "establecimiento" USING btree ("tipo","estado");--> statement-breakpoint
CREATE INDEX "familiar_por_paciente" ON "familiar" USING btree ("paciente_id");--> statement-breakpoint
ALTER TABLE "cita" ADD CONSTRAINT "cita_familiar_del_paciente" FOREIGN KEY ("familiar_id","paciente_id") REFERENCES "public"."familiar"("id","paciente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consultorio" ADD CONSTRAINT "consultorio_clinica_id_clinica_id_fk" FOREIGN KEY ("clinica_id") REFERENCES "public"."clinica"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "consultorio_por_clinica" ON "consultorio" USING btree ("clinica_id");--> statement-breakpoint
ALTER TABLE "medico_consultorio" ADD CONSTRAINT "medico_consultorio_precio_positivo" CHECK ("medico_consultorio"."precio_consulta_usd" is null or "medico_consultorio"."precio_consulta_usd" > 0);