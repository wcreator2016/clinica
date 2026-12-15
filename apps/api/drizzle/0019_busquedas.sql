CREATE TABLE "busqueda" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"ciudad" text,
	"profesion" text,
	"area" text,
	"modalidad" text,
	"con_texto" boolean DEFAULT false NOT NULL,
	"resultados" integer NOT NULL,
	"con_hora" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX "busqueda_por_fecha" ON "busqueda" USING btree ("creado_en");