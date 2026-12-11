CREATE TYPE "public"."area_salud" AS ENUM('consulta', 'terapias', 'enfermeria', 'diagnostico', 'traslados', 'biomedica');--> statement-breakpoint
CREATE TABLE "profesion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"plural" text NOT NULL,
	"area" "area_salud" NOT NULL,
	"orden" smallint DEFAULT 0 NOT NULL,
	"activa" boolean DEFAULT false NOT NULL,
	CONSTRAINT "profesion_slug_unique" UNIQUE("slug"),
	CONSTRAINT "profesion_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
ALTER TABLE "especialidad" ADD COLUMN "profesion_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "profesion_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
-- Catálogo de profesiones (propuesta v3). Medicina lleva el id fijo que usan los valores por defecto.
-- Las inactivas esperan a su fase: imagenología (3), traslados (4) e ingeniería biomédica (5).
INSERT INTO "profesion" ("id", "slug", "nombre", "plural", "area", "orden", "activa") VALUES
  ('00000000-0000-4000-8000-000000000001', 'medicina', 'Medicina', 'Médicos', 'consulta', 1, true),
  (gen_random_uuid(), 'odontologia', 'Odontología', 'Odontólogos', 'consulta', 2, true),
  (gen_random_uuid(), 'psicologia', 'Psicología', 'Psicólogos', 'terapias', 3, true),
  (gen_random_uuid(), 'fisioterapia', 'Fisioterapia', 'Fisioterapeutas', 'terapias', 4, true),
  (gen_random_uuid(), 'terapia-ocupacional', 'Terapia ocupacional', 'Terapeutas ocupacionales', 'terapias', 5, true),
  (gen_random_uuid(), 'enfermeria', 'Enfermería', 'Enfermeros', 'enfermeria', 6, true),
  (gen_random_uuid(), 'radiologia', 'Radiología e imagen', 'Técnicos radiólogos', 'diagnostico', 7, false),
  (gen_random_uuid(), 'paramedicos', 'Paramédicos y ambulancias', 'Paramédicos', 'traslados', 8, false),
  (gen_random_uuid(), 'ingenieria-biomedica', 'Ingeniería biomédica', 'Ingenieros biomédicos', 'biomedica', 9, false);--> statement-breakpoint
UPDATE "especialidad" SET "profesion_id" = (SELECT "id" FROM "profesion" WHERE "slug" = 'psicologia') WHERE "nombre" = 'Psicología';--> statement-breakpoint
UPDATE "especialidad" SET "profesion_id" = (SELECT "id" FROM "profesion" WHERE "slug" = 'odontologia') WHERE "nombre" = 'Odontología';--> statement-breakpoint
UPDATE "medico" SET "profesion_id" = (SELECT "id" FROM "profesion" WHERE "slug" = 'psicologia') WHERE "profesion" ILIKE 'psic%';--> statement-breakpoint
UPDATE "medico" SET "profesion_id" = (SELECT "id" FROM "profesion" WHERE "slug" = 'odontologia') WHERE "profesion" ILIKE 'odont%';--> statement-breakpoint
-- Servicios de las profesiones nuevas.
INSERT INTO "especialidad" ("nombre", "profesion_id")
SELECT s."nombre", p."id"
  FROM (VALUES
    ('fisioterapia', 'Fisioterapia traumatológica'),
    ('fisioterapia', 'Fisioterapia deportiva'),
    ('fisioterapia', 'Fisioterapia neurológica'),
    ('fisioterapia', 'Fisioterapia respiratoria'),
    ('fisioterapia', 'Fisioterapia pediátrica'),
    ('fisioterapia', 'Rehabilitación geriátrica'),
    ('fisioterapia', 'Drenaje linfático'),
    ('terapia-ocupacional', 'Terapia ocupacional pediátrica'),
    ('terapia-ocupacional', 'Integración sensorial'),
    ('terapia-ocupacional', 'Rehabilitación de la mano'),
    ('terapia-ocupacional', 'Terapia ocupacional geriátrica'),
    ('terapia-ocupacional', 'Actividades de la vida diaria'),
    ('enfermeria', 'Curas y heridas'),
    ('enfermeria', 'Inyecciones y vacunas'),
    ('enfermeria', 'Sueros e hidratación'),
    ('enfermeria', 'Cuidado del adulto mayor'),
    ('enfermeria', 'Cuidados postoperatorios'),
    ('enfermeria', 'Toma de muestras'),
    ('enfermeria', 'Control de tensión y glucosa'),
    ('radiologia', 'Rayos X'),
    ('radiologia', 'Rayos X portátil'),
    ('radiologia', 'Ecografía')
  ) AS s("profesion", "nombre")
  JOIN "profesion" p ON p."slug" = s."profesion"
ON CONFLICT ("nombre") DO UPDATE SET "profesion_id" = excluded."profesion_id";--> statement-breakpoint
ALTER TABLE "especialidad" ADD CONSTRAINT "especialidad_profesion_id_profesion_id_fk" FOREIGN KEY ("profesion_id") REFERENCES "public"."profesion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico" ADD CONSTRAINT "medico_profesion_id_profesion_id_fk" FOREIGN KEY ("profesion_id") REFERENCES "public"."profesion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "especialidad_por_profesion" ON "especialidad" USING btree ("profesion_id");