#!/usr/bin/env bash
# Prueba de restauración (docs/piloto.md, O5). Se ejecuta en el servidor como root:
#
#   sudo bash probar-restauracion.sh                 # hace un respaldo nuevo y lo restaura
#   sudo bash probar-restauracion.sh /root/x.dump    # restaura ese respaldo
#
# 1. Restaura el respaldo en una base aparte (clinic_restauracion), sin tocar la de verdad.
# 2. Compara cuántas filas hay en las tablas principales.
# 3. Arranca la versión publicada de la API contra esa base, en otro puerto y sin tarea de
#    vencimientos, y comprueba /salud y el directorio.
# 4. Lo borra todo al terminar, salga bien o mal. No muestra contraseñas ni datos de nadie.
set -euo pipefail

BASE=clinic_staging
PRUEBA=clinic_restauracion
PUERTO=17699
ENTORNO=/etc/clinic-staging/api.env
NODE=/opt/clinic-staging/runtime/node_modules/node/bin/node
RELEASE=$(sed -n 's#.*\(/opt/clinic-staging-releases/[^/ ]*\)/start.cjs.*#\1#p' /etc/systemd/system/clinic-staging.service.d/release.conf | head -1)
TABLAS="usuario medico cita aviso pago negocio solicitud presupuesto"

paso() { printf '\n== %s\n' "$1"; }
fallo() { printf '\nFALLÓ: %s\n' "$1"; exit 1; }

PID_API=""
DUMP_TEMPORAL=""
limpiar() {
  local estado=$?
  if [ -n "$PID_API" ]; then kill "$PID_API" 2>/dev/null || true; fi
  sudo -u postgres dropdb --if-exists "$PRUEBA" >/dev/null 2>&1 || true
  if [ -n "$DUMP_TEMPORAL" ]; then rm -f "$DUMP_TEMPORAL"; fi
  exit "$estado"
}
trap limpiar EXIT

[ -n "$RELEASE" ] && [ -f "$RELEASE/start.cjs" ] || fallo "no encuentro la versión publicada de la API"

DUMP=${1:-}
if [ -z "$DUMP" ]; then
  paso "Respaldo nuevo de $BASE"
  DUMP_TEMPORAL=$(mktemp /root/restauracion-XXXXXX.dump)
  DUMP=$DUMP_TEMPORAL
  sudo -u postgres pg_dump -Fc "$BASE" > "$DUMP"
fi
[ -s "$DUMP" ] || fallo "el respaldo $DUMP no existe o está vacío"
echo "Respaldo: $DUMP ($(du -h "$DUMP" | cut -f1))"

# El usuario de la API (dueño de las tablas), sacado de DATABASE_URL sin mostrar la contraseña.
URL=$(sed -n 's/^DATABASE_URL=//p' "$ENTORNO" | tr -d '"'"'")
ROL=$(printf '%s' "$URL" | sed -E 's#^postgres(ql)?://([^:@/]+).*#\2#')
URL_PRUEBA=$(printf '%s' "$URL" | sed -E "s#/[^/?]+(\?|$)#/$PRUEBA\1#")

paso "Restaurar en $PRUEBA"
sudo -u postgres dropdb --if-exists "$PRUEBA"
sudo -u postgres createdb -O "$ROL" "$PRUEBA"
# Las extensiones (PostGIS) solo las crea el superusuario: antes de restaurar, las mismas que la base real.
for ext in $(sudo -u postgres psql -tAq -d "$BASE" -c "select extname from pg_extension where extname <> 'plpgsql'"); do
  sudo -u postgres psql -q -d "$PRUEBA" -c "create extension if not exists \"$ext\"" >/dev/null
  echo "  extensión: $ext"
done
# Una copia legible por postgres y la lista de lo que se restaura, sin las extensiones (ya creadas) ni la tabla de referencia de PostGIS, que trae la extensión.
COPIA=$(mktemp /tmp/restauracion-XXXXXX.dump); LISTA=$(mktemp /tmp/restauracion-XXXXXX.lista)
cp "$DUMP" "$COPIA"; chmod 644 "$COPIA" "$LISTA"
sudo -u postgres pg_restore -l "$COPIA" | grep -v -E ' EXTENSION | COMMENT - EXTENSION |TABLE DATA public spatial_ref_sys ' > "$LISTA"
sudo -u postgres pg_restore --no-owner --role="$ROL" --exit-on-error -L "$LISTA" -d "$PRUEBA" "$COPIA" 2>/tmp/restauracion-pg.log \
  || { grep -v '^$' /tmp/restauracion-pg.log | head -8; rm -f "$COPIA" "$LISTA"; fallo "pg_restore terminó con errores"; }
rm -f /tmp/restauracion-pg.log "$COPIA" "$LISTA"

paso "Filas por tabla (respaldo / base de ahora)"
for t in $TABLAS; do
  r=$(sudo -u postgres psql -tAq -d "$PRUEBA" -c "select count(*) from $t")
  o=$(sudo -u postgres psql -tAq -d "$BASE" -c "select count(*) from $t")
  printf '  %-12s %8s / %s\n' "$t" "$r" "$o"
done
MIGRACIONES=$(sudo -u postgres psql -tAq -d "$PRUEBA" -c "select count(*) from drizzle.__drizzle_migrations" 2>/dev/null || echo "?")
echo "  migraciones aplicadas en el respaldo: $MIGRACIONES"

paso "Arrancar la API ($RELEASE) contra la base restaurada"
(
  set -a; . "$ENTORNO"; set +a
  export DATABASE_URL="$URL_PRUEBA" PORT=$PUERTO CITAS_VENCIMIENTOS_SEGUNDOS=0 CORREOS_SEGUNDOS=0 TELEFONO_SEGUNDOS=0 REGISTRO_PETICIONES=0
  cd "$RELEASE" && exec "$NODE" start.cjs
) >/tmp/restauracion-api.log 2>&1 &
PID_API=$!
for _ in $(seq 1 30); do
  curl -fs "http://127.0.0.1:$PUERTO/salud" >/dev/null 2>&1 && break
  sleep 1
done

SALUD=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PUERTO/salud" || true)
[ "$SALUD" = "200" ] || { tail -5 /tmp/restauracion-api.log; fallo "/salud respondió $SALUD"; }
echo "  /salud: 200"
MEDICOS=$(curl -fs "http://127.0.0.1:$PUERTO/medicos" | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(Array.isArray(j)?j.length:(j.medicos??j.resultados??[]).length)})') \
  || fallo "el directorio no respondió"
echo "  directorio: $MEDICOS profesionales en la primera página"
rm -f /tmp/restauracion-api.log

paso "Restauración comprobada: $(date '+%Y-%m-%d %H:%M')"
