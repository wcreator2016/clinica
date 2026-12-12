ALTER TABLE "medico" ADD COLUMN "documento" text;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "motivo_estado" text;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "revisado_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "revisado_por" uuid;--> statement-breakpoint
ALTER TABLE "medico" ADD COLUMN "prueba_hasta" date;--> statement-breakpoint
ALTER TABLE "medico" ADD CONSTRAINT "medico_revisado_por_usuario_id_fk" FOREIGN KEY ("revisado_por") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;