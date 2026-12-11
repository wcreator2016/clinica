ALTER TABLE "medico" ADD COLUMN "habilidades" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "idiomas" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "formacion" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "ejerce_desde" smallint;