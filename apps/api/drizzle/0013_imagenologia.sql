ALTER TYPE "public"."tipo_establecimiento" ADD VALUE 'imagen';--> statement-breakpoint
-- Fase 3 (imagenología): se abren los técnicos radiólogos, que pueden ir a domicilio con equipo portátil.
UPDATE "profesion" SET "nombre" = 'Radiología e imagen', "plural" = 'Técnicos radiólogos', "activa" = true WHERE "slug" = 'radiologia';--> statement-breakpoint
INSERT INTO "especialidad" ("nombre", "profesion_id")
SELECT s."nombre", p."id"
  FROM (VALUES
    ('radiologia', 'Radiografía de tórax'),
    ('radiologia', 'Radiografía de huesos y articulaciones'),
    ('radiologia', 'Radiografía dental panorámica'),
    ('radiologia', 'Ecografía abdominal'),
    ('radiologia', 'Ecografía obstétrica')
  ) AS s("profesion", "nombre")
  JOIN "profesion" p ON p."slug" = s."profesion"
ON CONFLICT ("nombre") DO UPDATE SET "profesion_id" = excluded."profesion_id";
