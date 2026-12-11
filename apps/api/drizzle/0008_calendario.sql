CREATE TABLE "dia_ajustado" (
	"medico_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dia_ajustado_medico_id_fecha_pk" PRIMARY KEY("medico_id","fecha")
);
--> statement-breakpoint
CREATE TABLE "horario_fecha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medico_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"medico_consultorio_id" uuid NOT NULL,
	"inicio" time NOT NULL,
	"fin" time NOT NULL,
	"duracion_minutos" integer NOT NULL,
	"tipo" "tipo_hora" NOT NULL,
	CONSTRAINT "horario_fecha_fin_tras_inicio" CHECK ("horario_fecha"."fin" > "horario_fecha"."inicio"),
	CONSTRAINT "horario_fecha_duracion_valida" CHECK ("horario_fecha"."duracion_minutos" between 5 and 480)
);
--> statement-breakpoint
ALTER TABLE "dia_ajustado" ADD CONSTRAINT "dia_ajustado_medico_id_medico_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "horario_fecha" ADD CONSTRAINT "horario_fecha_medico_consultorio_id_medico_consultorio_id_fk" FOREIGN KEY ("medico_consultorio_id") REFERENCES "public"."medico_consultorio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "horario_fecha" ADD CONSTRAINT "horario_fecha_medico_id_fecha_dia_ajustado_medico_id_fecha_fk" FOREIGN KEY ("medico_id","fecha") REFERENCES "public"."dia_ajustado"("medico_id","fecha") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "horario_fecha_por_consultorio" ON "horario_fecha" USING btree ("medico_consultorio_id","fecha");