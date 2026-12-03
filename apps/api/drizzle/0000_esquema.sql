CREATE EXTENSION IF NOT EXISTS postgis;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
CREATE TYPE "public"."actor" AS ENUM('paciente', 'medico', 'sistema');--> statement-breakpoint
CREATE TYPE "public"."canal_aviso" AS ENUM('app', 'correo');--> statement-breakpoint
CREATE TYPE "public"."concepto_pago" AS ENUM('suscripcion', 'anticipo');--> statement-breakpoint
CREATE TYPE "public"."destino_aviso" AS ENUM('cita', 'perfil', 'suscripcion');--> statement-breakpoint
CREATE TYPE "public"."estado_adjunto" AS ENUM('subiendo', 'listo', 'fallido');--> statement-breakpoint
CREATE TYPE "public"."estado_cambio" AS ENUM('pendiente', 'aceptado', 'rechazado', 'vencido', 'retirado');--> statement-breakpoint
CREATE TYPE "public"."estado_cita" AS ENUM('pendiente', 'confirmada', 'cambio_propuesto', 'rechazada', 'vencida', 'cancelada', 'atendida', 'no_asistio');--> statement-breakpoint
CREATE TYPE "public"."estado_envio" AS ENUM('pendiente', 'enviando', 'enviado', 'fallido', 'descartado');--> statement-breakpoint
CREATE TYPE "public"."estado_medico" AS ENUM('pendiente', 'aprobado', 'rechazado', 'suspendido');--> statement-breakpoint
CREATE TYPE "public"."estado_nota" AS ENUM('borrador', 'firmada');--> statement-breakpoint
CREATE TYPE "public"."metodo_pago" AS ENUM('pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro');--> statement-breakpoint
CREATE TYPE "public"."moneda" AS ENUM('VES', 'USD');--> statement-breakpoint
CREATE TYPE "public"."origen_pago" AS ENUM('manual', 'pasarela');--> statement-breakpoint
CREATE TYPE "public"."plataforma" AS ENUM('android', 'ios', 'web');--> statement-breakpoint
CREATE TYPE "public"."resultado_acceso" AS ENUM('permitido', 'denegado');--> statement-breakpoint
CREATE TYPE "public"."rol_usuario" AS ENUM('paciente', 'medico', 'admin');--> statement-breakpoint
CREATE TYPE "public"."tipo_acceso" AS ENUM('resumen_paciente', 'nota', 'adjunto');--> statement-breakpoint
CREATE TYPE "public"."tipo_aviso" AS ENUM('cita', 'cuenta_medico', 'suscripcion');--> statement-breakpoint
CREATE TYPE "public"."tipo_hora" AS ENUM('automatica', 'flexible');--> statement-breakpoint
CREATE TABLE "acceso_historial" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo_acceso" "tipo_acceso" NOT NULL,
	"recurso_solicitado_id" uuid NOT NULL,
	"resultado" "resultado_acceso" NOT NULL,
	"paciente_id" uuid,
	"nota_id" uuid,
	"adjunto_id" uuid,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "adjunto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nota_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"tamano" integer NOT NULL,
	"estado" "estado_adjunto" DEFAULT 'subiendo' NOT NULL,
	"sha256" text,
	"ruta" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "adjunto_tipo_permitido" CHECK ("adjunto"."tipo" in ('application/pdf', 'image/jpeg', 'image/png')),
	CONSTRAINT "adjunto_tamano_maximo" CHECK ("adjunto"."tamano" > 0 and "adjunto"."tamano" <= 10485760)
);
--> statement-breakpoint
CREATE TABLE "aviso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"clave_evento" text NOT NULL,
	"tipo" "tipo_aviso" NOT NULL,
	"destino" "destino_aviso" NOT NULL,
	"cita_id" uuid,
	"version_cita" integer,
	"titulo" text NOT NULL,
	"cuerpo" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"leido_en" timestamp with time zone,
	CONSTRAINT "aviso_unico_por_evento" UNIQUE("usuario_id","clave_evento")
);
--> statement-breakpoint
CREATE TABLE "bloqueo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medico_id" uuid NOT NULL,
	"desde" timestamp with time zone NOT NULL,
	"hasta" timestamp with time zone NOT NULL,
	"motivo" text,
	CONSTRAINT "bloqueo_id_medico" UNIQUE("id","medico_id"),
	CONSTRAINT "bloqueo_hasta_tras_desde" CHECK ("bloqueo"."hasta" > "bloqueo"."desde")
);
--> statement-breakpoint
CREATE TABLE "cambio_cita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cita_id" uuid NOT NULL,
	"medico_id" uuid NOT NULL,
	"inicio_anterior" timestamp with time zone NOT NULL,
	"fin_anterior" timestamp with time zone NOT NULL,
	"medico_consultorio_anterior_id" uuid NOT NULL,
	"inicio_propuesto" timestamp with time zone NOT NULL,
	"fin_propuesto" timestamp with time zone NOT NULL,
	"medico_consultorio_propuesto_id" uuid NOT NULL,
	"motivo" text,
	"estado" "estado_cambio" DEFAULT 'pendiente' NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"respondido_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "cita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"paciente_id" uuid NOT NULL,
	"medico_id" uuid NOT NULL,
	"medico_consultorio_id" uuid NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone NOT NULL,
	"tipo" "tipo_hora" NOT NULL,
	"estado" "estado_cita" NOT NULL,
	"vence_en" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"motivo_consulta" text,
	"actor_final" "actor",
	"motivo_final" text,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizada_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cita_id_medico" UNIQUE("id","medico_id"),
	CONSTRAINT "cita_id_medico_paciente" UNIQUE("id","medico_id","paciente_id"),
	CONSTRAINT "cita_fin_tras_inicio" CHECK ("cita"."fin" > "cita"."inicio"),
	CONSTRAINT "cita_pendiente_con_plazo" CHECK ("cita"."estado" <> 'pendiente' or "cita"."vence_en" is not null)
);
--> statement-breakpoint
CREATE TABLE "consultorio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"direccion" text NOT NULL,
	"ubicacion" geography(Point,4326) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dispositivo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"plataforma" "plataforma" NOT NULL,
	"token_push" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dispositivo_tokenPush_unique" UNIQUE("token_push")
);
--> statement-breakpoint
CREATE TABLE "envio_aviso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aviso_id" uuid NOT NULL,
	"dispositivo_id" uuid,
	"canal" "canal_aviso" NOT NULL,
	"estado" "estado_envio" DEFAULT 'pendiente' NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"ultimo_intento_en" timestamp with time zone,
	"error" text,
	CONSTRAINT "envio_unico" UNIQUE NULLS NOT DISTINCT("aviso_id","canal","dispositivo_id")
);
--> statement-breakpoint
CREATE TABLE "especialidad" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	CONSTRAINT "especialidad_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "horario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medico_consultorio_id" uuid NOT NULL,
	"dia_semana" smallint NOT NULL,
	"inicio" time NOT NULL,
	"fin" time NOT NULL,
	"duracion_minutos" integer NOT NULL,
	"tipo" "tipo_hora" NOT NULL,
	CONSTRAINT "horario_dia_valido" CHECK ("horario"."dia_semana" between 0 and 6),
	CONSTRAINT "horario_fin_tras_inicio" CHECK ("horario"."fin" > "horario"."inicio"),
	CONSTRAINT "horario_duracion_valida" CHECK ("horario"."duracion_minutos" between 5 and 480)
);
--> statement-breakpoint
CREATE TABLE "idempotencia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"clave" text NOT NULL,
	"operacion" text NOT NULL,
	"huella_peticion" text NOT NULL,
	"estado_http" integer,
	"respuesta" jsonb,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotencia_clave_por_usuario" UNIQUE("usuario_id","clave")
);
--> statement-breakpoint
CREATE TABLE "medico" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"estado" "estado_medico" DEFAULT 'pendiente' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medico_consultorio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medico_id" uuid NOT NULL,
	"consultorio_id" uuid NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "medico_consultorio_par_unico" UNIQUE("medico_id","consultorio_id"),
	CONSTRAINT "medico_consultorio_id_medico" UNIQUE("id","medico_id")
);
--> statement-breakpoint
CREATE TABLE "medico_especialidad" (
	"medico_id" uuid NOT NULL,
	"especialidad_id" uuid NOT NULL,
	CONSTRAINT "medico_especialidad_medico_id_especialidad_id_pk" PRIMARY KEY("medico_id","especialidad_id")
);
--> statement-breakpoint
CREATE TABLE "nota_clinica" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cita_id" uuid NOT NULL,
	"medico_id" uuid NOT NULL,
	"paciente_id" uuid NOT NULL,
	"contenido_cifrado" text NOT NULL,
	"estado" "estado_nota" DEFAULT 'borrador' NOT NULL,
	"firmada_en" timestamp with time zone,
	"corrige_a" uuid,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "nota_firmada_con_fecha" CHECK ("nota_clinica"."estado" <> 'firmada' or "nota_clinica"."firmada_en" is not null)
);
--> statement-breakpoint
CREATE TABLE "ocupacion_agenda" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medico_id" uuid NOT NULL,
	"intervalo" "tstzrange" NOT NULL,
	"cita_id" uuid,
	"bloqueo_id" uuid,
	CONSTRAINT "ocupacion_una_por_cita" UNIQUE("cita_id"),
	CONSTRAINT "ocupacion_una_por_bloqueo" UNIQUE("bloqueo_id"),
	CONSTRAINT "ocupacion_un_origen" CHECK (num_nonnulls("ocupacion_agenda"."cita_id", "ocupacion_agenda"."bloqueo_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "paciente" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"cedula" text,
	"fecha_nacimiento" date
);
--> statement-breakpoint
CREATE TABLE "pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medico_id" uuid NOT NULL,
	"registrado_por" uuid,
	"concepto" "concepto_pago" NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"moneda" "moneda" NOT NULL,
	"metodo" "metodo_pago" NOT NULL,
	"origen" "origen_pago" DEFAULT 'manual' NOT NULL,
	"referencia" text,
	"fecha_pago" date NOT NULL,
	"periodo_desde" date NOT NULL,
	"periodo_hasta" date NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pago_monto_positivo" CHECK ("pago"."monto" > 0),
	CONSTRAINT "pago_periodo_valido" CHECK ("pago"."periodo_hasta" >= "pago"."periodo_desde"),
	CONSTRAINT "pago_anulacion_completa" CHECK (("pago"."anulado_en" is null) = ("pago"."anulado_por" is null) and ("pago"."anulado_en" is null) = ("pago"."motivo_anulacion" is null))
);
--> statement-breakpoint
CREATE TABLE "sesion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"revocada_en" timestamp with time zone,
	CONSTRAINT "sesion_tokenHash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "usuario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rol" "rol_usuario" NOT NULL,
	"nombre" text NOT NULL,
	"correo" text NOT NULL,
	"telefono" text,
	"clave_hash" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "acceso_historial" ADD CONSTRAINT "acceso_historial_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acceso_historial" ADD CONSTRAINT "acceso_historial_paciente_id_paciente_usuario_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."paciente"("usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acceso_historial" ADD CONSTRAINT "acceso_historial_nota_id_nota_clinica_id_fk" FOREIGN KEY ("nota_id") REFERENCES "public"."nota_clinica"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acceso_historial" ADD CONSTRAINT "acceso_historial_adjunto_id_adjunto_id_fk" FOREIGN KEY ("adjunto_id") REFERENCES "public"."adjunto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjunto" ADD CONSTRAINT "adjunto_nota_id_nota_clinica_id_fk" FOREIGN KEY ("nota_id") REFERENCES "public"."nota_clinica"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_cita_id_cita_id_fk" FOREIGN KEY ("cita_id") REFERENCES "public"."cita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloqueo" ADD CONSTRAINT "bloqueo_medico_id_medico_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cambio_cita" ADD CONSTRAINT "cambio_cita_coherente" FOREIGN KEY ("cita_id","medico_id") REFERENCES "public"."cita"("id","medico_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cambio_cita" ADD CONSTRAINT "cambio_consultorio_propuesto_coherente" FOREIGN KEY ("medico_consultorio_propuesto_id","medico_id") REFERENCES "public"."medico_consultorio"("id","medico_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cambio_cita" ADD CONSTRAINT "cambio_consultorio_anterior_coherente" FOREIGN KEY ("medico_consultorio_anterior_id","medico_id") REFERENCES "public"."medico_consultorio"("id","medico_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cita" ADD CONSTRAINT "cita_paciente_id_paciente_usuario_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."paciente"("usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cita" ADD CONSTRAINT "cita_medico_coherente" FOREIGN KEY ("medico_consultorio_id","medico_id") REFERENCES "public"."medico_consultorio"("id","medico_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispositivo" ADD CONSTRAINT "dispositivo_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "envio_aviso" ADD CONSTRAINT "envio_aviso_aviso_id_aviso_id_fk" FOREIGN KEY ("aviso_id") REFERENCES "public"."aviso"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "envio_aviso" ADD CONSTRAINT "envio_aviso_dispositivo_id_dispositivo_id_fk" FOREIGN KEY ("dispositivo_id") REFERENCES "public"."dispositivo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "horario" ADD CONSTRAINT "horario_medico_consultorio_id_medico_consultorio_id_fk" FOREIGN KEY ("medico_consultorio_id") REFERENCES "public"."medico_consultorio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idempotencia" ADD CONSTRAINT "idempotencia_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico" ADD CONSTRAINT "medico_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico_consultorio" ADD CONSTRAINT "medico_consultorio_medico_id_medico_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico_consultorio" ADD CONSTRAINT "medico_consultorio_consultorio_id_consultorio_id_fk" FOREIGN KEY ("consultorio_id") REFERENCES "public"."consultorio"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico_especialidad" ADD CONSTRAINT "medico_especialidad_medico_id_medico_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico_especialidad" ADD CONSTRAINT "medico_especialidad_especialidad_id_especialidad_id_fk" FOREIGN KEY ("especialidad_id") REFERENCES "public"."especialidad"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nota_clinica" ADD CONSTRAINT "nota_cita_coherente" FOREIGN KEY ("cita_id","medico_id","paciente_id") REFERENCES "public"."cita"("id","medico_id","paciente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nota_clinica" ADD CONSTRAINT "nota_corrige_a" FOREIGN KEY ("corrige_a") REFERENCES "public"."nota_clinica"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocupacion_agenda" ADD CONSTRAINT "ocupacion_cita_coherente" FOREIGN KEY ("cita_id","medico_id") REFERENCES "public"."cita"("id","medico_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocupacion_agenda" ADD CONSTRAINT "ocupacion_bloqueo_coherente" FOREIGN KEY ("bloqueo_id","medico_id") REFERENCES "public"."bloqueo"("id","medico_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paciente" ADD CONSTRAINT "paciente_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_medico_id_medico_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_registrado_por_usuario_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_anulado_por_usuario_id_fk" FOREIGN KEY ("anulado_por") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aviso_bandeja" ON "aviso" USING btree ("usuario_id","creado_en");--> statement-breakpoint
CREATE UNIQUE INDEX "cambio_una_pendiente_por_cita" ON "cambio_cita" USING btree ("cita_id") WHERE "cambio_cita"."estado" = 'pendiente';--> statement-breakpoint
CREATE INDEX "cita_por_paciente" ON "cita" USING btree ("paciente_id","estado");--> statement-breakpoint
CREATE INDEX "cita_por_medico" ON "cita" USING btree ("medico_id","inicio");--> statement-breakpoint
CREATE INDEX "horario_por_consultorio" ON "horario" USING btree ("medico_consultorio_id","dia_semana");--> statement-breakpoint
CREATE INDEX "sesion_usuario" ON "sesion" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "usuario_correo_unico" ON "usuario" USING btree (lower("correo"));