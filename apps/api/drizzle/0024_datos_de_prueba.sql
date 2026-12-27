ALTER TABLE "clinica" ADD COLUMN "es_prueba" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "establecimiento" ADD COLUMN "es_prueba" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "es_prueba" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Las cuentas de prueba se reconocen por su correo, también las que se creen después.
CREATE FUNCTION "marcar_cuenta_prueba"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF lower(NEW.correo) ~ '@(demo|ejemplo)\.clinic$' THEN
    NEW.es_prueba := true;
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER "usuario_cuenta_prueba" BEFORE INSERT OR UPDATE OF "correo" ON "usuario" FOR EACH ROW EXECUTE FUNCTION "marcar_cuenta_prueba"();--> statement-breakpoint
-- Lo que ya estaba cargado. No se borra nada: solo deja de salir en el directorio público.
UPDATE "usuario" SET "es_prueba" = true WHERE lower("correo") ~ '@(demo|ejemplo)\.clinic$';--> statement-breakpoint
UPDATE "clinica" SET "es_prueba" = true WHERE "slug" LIKE 'demo-%' OR "slug" = 'clinica-de-ejemplo' OR "descripcion" LIKE '%Datos de prueba: no es real.%';--> statement-breakpoint
UPDATE "establecimiento" SET "es_prueba" = true WHERE "slug" LIKE 'demo-%' OR "slug" IN ('farmacia-de-ejemplo', 'laboratorio-de-ejemplo') OR "descripcion" LIKE '%Datos de prueba: no es real.%';
