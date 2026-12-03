-- Reglas que Drizzle no sabe expresar (docs/proyecto.md, secciones 4.5, 10.1, 10.3 y 10.5).

-- 1. Agenda: una sola fuente de verdad y sin solapes por médico (10.1).
--    Dos ocupaciones del mismo médico nunca se solapan, aunque estén en consultorios distintos.
ALTER TABLE "ocupacion_agenda"
  ADD CONSTRAINT "ocupacion_sin_solapes"
  EXCLUDE USING gist ("medico_id" WITH =, "intervalo" WITH &&);
--> statement-breakpoint
-- Intervalos siempre de la forma [inicio, fin), acotados y no vacíos.
ALTER TABLE "ocupacion_agenda"
  ADD CONSTRAINT "ocupacion_intervalo_valido"
  CHECK (
    NOT isempty("intervalo")
    AND NOT lower_inf("intervalo") AND NOT upper_inf("intervalo")
    AND lower_inc("intervalo") AND NOT upper_inc("intervalo")
  );
--> statement-breakpoint

-- 2. Pagos: sin solapes de período entre pagos de suscripción no anulados (4.5).
ALTER TABLE "pago"
  ADD CONSTRAINT "pago_periodos_sin_solapes"
  EXCLUDE USING gist (
    "medico_id" WITH =,
    daterange("periodo_desde", "periodo_hasta", '[]') WITH &&
  ) WHERE ("anulado_en" IS NULL AND "concepto" = 'suscripcion');
--> statement-breakpoint

-- 3. Registro de accesos al historial: solo inserción (10.3).
CREATE FUNCTION "acceso_historial_solo_insercion"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El registro de accesos al historial no se puede modificar ni borrar';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "acceso_historial_inmutable"
  BEFORE UPDATE OR DELETE ON "acceso_historial"
  FOR EACH ROW EXECUTE FUNCTION "acceso_historial_solo_insercion"();
--> statement-breakpoint

-- 4. Historial clínico con Row Level Security (10.3).
--    La API fija el médico en cada transacción con:
--      SELECT set_config('app.usuario_id', '<uuid del médico>', true);
--    Importante: los superusuarios de PostgreSQL saltan RLS. En producción la API
--    debe conectarse con un rol sin privilegios de superusuario ni BYPASSRLS.
ALTER TABLE "nota_clinica" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "nota_clinica" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "nota_solo_medico_tratante" ON "nota_clinica"
  USING ("medico_id" = nullif(current_setting('app.usuario_id', true), '')::uuid)
  WITH CHECK ("medico_id" = nullif(current_setting('app.usuario_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "adjunto" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "adjunto" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "adjunto_solo_medico_tratante" ON "adjunto"
  USING (EXISTS (
    SELECT 1 FROM "nota_clinica" n
     WHERE n."id" = "adjunto"."nota_id"
       AND n."medico_id" = nullif(current_setting('app.usuario_id', true), '')::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "nota_clinica" n
     WHERE n."id" = "adjunto"."nota_id"
       AND n."medico_id" = nullif(current_setting('app.usuario_id', true), '')::uuid
  ));
--> statement-breakpoint

-- 5. Índices de apoyo para la agenda.
CREATE INDEX "ocupacion_por_cita" ON "ocupacion_agenda" ("cita_id");
--> statement-breakpoint
CREATE INDEX "cambio_por_cita" ON "cambio_cita" ("cita_id", "estado");
