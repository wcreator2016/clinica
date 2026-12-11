import { router, useFocusEffect } from 'expo-router';
import { CalendarClock, CalendarDays, CalendarX, ChevronLeft, ChevronRight, Hourglass, Stethoscope, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useAccionCita } from '@/api/acciones';
import { type CitaMedico, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { BotonTarjeta } from '@/componentes/boton-tarjeta';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { Cifra, CSS_CITAS } from '@/componentes/web/citas-web';
import { PaginaWeb } from '@/componentes/web/marco';
import { CSS_TARJETA_MEDICO, TarjetaCitaMedicoWeb } from '@/componentes/web/tarjeta-cita-medico';
import { CORTO_DIA, diaSemanaDe, hoyCaracas, NOMBRE_DIA, sumarDias } from '@/datos/horarios';
import { colores, fuentes } from '@/tema/tokens';
import { claveDia } from '@/util/fechas';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

const lunesDe = (fecha: string) => sumarDias(fecha, -((diaSemanaDe(fecha) + 6) % 7));
const numero = (fecha: string) => Number(fecha.slice(8));
const mes = (fecha: string) => Number(fecha.slice(5, 7)) - 1;
/** «Sábado 12 de diciembre». */
const fechaLarga = (f: string) => `${NOMBRE_DIA[diaSemanaDe(f)]} ${numero(f)} de ${MESES[mes(f)]}`;
/** «7 – 13 dic» o «28 dic – 3 ene». */
const rangoSemana = (lunes: string) => {
  const domingo = sumarDias(lunes, 6);
  return mes(lunes) === mes(domingo)
    ? `${numero(lunes)} – ${numero(domingo)} ${MESES_CORTOS[mes(domingo)]}`
    : `${numero(lunes)} ${MESES_CORTOS[mes(lunes)]} – ${numero(domingo)} ${MESES_CORTOS[mes(domingo)]}`;
};
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Hora y consultorio en los que la cita ocupa la agenda (la propuesta, si hay un cambio pendiente). */
const ocupa = (c: CitaMedico) => ({
  inicio: c.estado === 'cambio_propuesto' && c.inicioPropuesto ? c.inicioPropuesto : c.inicio,
  consultorio: c.estado === 'cambio_propuesto' && c.consultorioPropuesto ? c.consultorioPropuesto : c.consultorioNombre,
});

/**
 * Agenda del médico en la web (8.3): la semana en una tira de días y, debajo, las citas del día
 * elegido o de toda la semana. La app del teléfono usa `agenda.tsx`.
 */
export default function AgendaWeb() {
  return (
    <RequiereSesion titulo="Agenda">
      {(token) => (
        <SoloMedicos titulo="Agenda">
          <PaginaAgenda token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

function PaginaAgenda({ token }: { token: string }) {
  const estrecho = useWindowDimensions().width < 760;
  const hoy = hoyCaracas();
  const [modo, setModo] = useState<'dia' | 'semana'>('dia');
  const [dia, setDia] = useState(hoy);
  const [consultorio, setConsultorio] = useState<string | null>(null);
  const [datos, setDatos] = useState<{ lunes: string; citas: CitaMedico[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // La hora de referencia para «ya empezó» se fija al abrir la página.
  const [ahora] = useState(() => Date.now());
  const lunes = lunesDe(dia);

  const cargar = useCallback(async () => {
    try {
      const citas = await pedir<CitaMedico[]>(`/medico/agenda?desde=${lunes}&dias=7`, { token });
      setDatos({ lunes, citas });
      setError(null);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tu agenda.');
    }
  }, [token, lunes]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );
  const accion = useAccionCita(token, cargar);

  const citas = datos?.lunes === lunes ? datos.citas : null;
  const consultorios = [...new Set((citas ?? []).map((c) => ocupa(c).consultorio))].sort();
  // Si el consultorio elegido no tiene citas esta semana, se vuelve a «Todos».
  const filtro = consultorio && consultorios.includes(consultorio) ? consultorio : null;
  const visibles = (citas ?? [])
    .filter((c) => !filtro || ocupa(c).consultorio === filtro)
    .sort((a, b) => ocupa(a).inicio.localeCompare(ocupa(b).inicio));
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const delDia = (f: string) => visibles.filter((c) => claveDia(ocupa(c).inicio) === f);
  const pendientes = visibles.filter((c) => c.estado === 'pendiente').length;

  const mover = (n: number) => setDia((d) => sumarDias(d, modo === 'dia' ? n : n * 7));
  const enHoy = modo === 'dia' ? dia === hoy : lunes === lunesDe(hoy);

  const tarjetas = (lista: CitaMedico[]) => (
    <div className="mc-rejilla">
      {lista.map((c) => (
        <TarjetaCitaMedicoWeb key={c.id} cita={c} token={token} accion={accion} estrecho={estrecho} ahora={ahora} />
      ))}
    </div>
  );

  return (
    <PaginaWeb ancho={1080}>
      <style>{CSS_CITAS + CSS_TARJETA_MEDICO + CSS}</style>
      <header
        className="mc-cabeza"
        style={{ padding: estrecho ? '26px 20px 22px' : '36px 36px 30px', borderRadius: estrecho ? 24 : 32 }}>
        <div className="mc-cabeza-texto">
          <span className="mc-etiqueta">
            <Stethoscope size={14} color={colores.agua} strokeWidth={2.4} />
            Tu consulta
          </span>
          <h1 className="mc-titulo" style={{ fontSize: estrecho ? 34 : 46 }}>
            Agenda
          </h1>
          {citas ? (
            <p className="ag-resumen">
              {modo === 'dia'
                ? `${dia === hoy ? 'Hoy' : fechaLarga(dia)}: ${delDia(dia).length === 0 ? 'sin citas' : plural(delDia(dia).length, 'cita', 'citas')}.`
                : `Semana del ${rangoSemana(lunes)}: ${visibles.length === 0 ? 'sin citas' : plural(visibles.length, 'cita', 'citas')}.`}
            </p>
          ) : null}
        </div>
        <div className="mc-cabeza-lado">
          {citas ? (
            <div className="mc-cifras">
              <Cifra icono={CalendarDays} valor={delDia(dia).length} texto={dia === hoy ? 'Hoy' : 'Este día'} />
              <Cifra icono={CalendarClock} valor={visibles.length} texto="Esta semana" />
              <Cifra icono={Hourglass} valor={pendientes} texto="Por responder" resaltar={pendientes > 0} />
            </div>
          ) : null}
          <BotonTarjeta texto="Mis horarios" icono={CalendarClock} claro onPress={() => router.push('/horarios')} />
        </div>
      </header>

      <div className="ag-barra">
        <div className="ag-fila">
          <div className="ag-modos" role="tablist" aria-label="Vista">
            {(['dia', 'semana'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={modo === m} className="ag-modo" onClick={() => setModo(m)}>
                {m === 'dia' ? 'Día' : 'Semana'}
              </button>
            ))}
          </div>
          <div className="ag-nav">
            <button type="button" className="ag-flecha" aria-label={modo === 'dia' ? 'Día anterior' : 'Semana anterior'} onClick={() => mover(-1)}>
              <ChevronLeft size={18} color={colores.tinta} strokeWidth={2.2} />
            </button>
            <strong className="ag-titulo" aria-live="polite">
              {modo === 'dia' ? fechaLarga(dia) : rangoSemana(lunes)}
            </strong>
            <button type="button" className="ag-flecha" aria-label={modo === 'dia' ? 'Día siguiente' : 'Semana siguiente'} onClick={() => mover(1)}>
              <ChevronRight size={18} color={colores.tinta} strokeWidth={2.2} />
            </button>
          </div>
          <button type="button" className="ag-hoy" disabled={enHoy} onClick={() => setDia(hoy)}>
            Hoy
          </button>
        </div>

        <div className="ag-tira" role="group" aria-label="Días de la semana">
          {semana.map((f) => {
            const n = citas ? delDia(f).length : 0;
            return (
              <button
                key={f}
                type="button"
                className="ag-dia"
                aria-pressed={modo === 'dia' && f === dia}
                data-hoy={f === hoy || undefined}
                data-pasado={f < hoy || undefined}
                aria-label={`${fechaLarga(f)}${citas ? `: ${n === 0 ? 'sin citas' : plural(n, 'cita', 'citas')}` : ''}`}
                onClick={() => {
                  setDia(f);
                  setModo('dia');
                }}>
                <span className="ag-dia-nombre">{CORTO_DIA[diaSemanaDe(f)]}</span>
                <b className="ag-dia-num">{numero(f)}</b>
                <span className="ag-dia-citas" data-vacio={n === 0 || undefined}>
                  {citas ? (n === 0 ? '—' : estrecho ? n : plural(n, 'cita', 'citas')) : '·'}
                </span>
              </button>
            );
          })}
        </div>

        {consultorios.length > 1 ? (
          <div className="ag-consultorios" role="group" aria-label="Consultorio">
            {[null, ...consultorios].map((co) => (
              <button key={co ?? 'todos'} type="button" className="ag-consultorio" aria-pressed={filtro === co} onClick={() => setConsultorio(co)}>
                {co ?? 'Todos los consultorios'}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {error && !citas ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tu agenda"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : !citas ? (
        <Cargando />
      ) : modo === 'dia' ? (
        delDia(dia).length === 0 ? (
          <DiaLibre fecha={dia} pasado={dia < hoy} />
        ) : (
          tarjetas(delDia(dia))
        )
      ) : visibles.length === 0 ? (
        <DiaLibre semana />
      ) : (
        semana.map((f) => {
          const lista = delDia(f);
          return (
            <section key={f} className="mc-seccion ag-seccion" data-vacio={lista.length === 0 || undefined} aria-labelledby={`ag-${f}`}>
              <div className="ag-seccion-cabeza">
                <h2 id={`ag-${f}`} className="mc-subtitulo">
                  {f === hoy ? `Hoy, ${fechaLarga(f).toLowerCase()}` : fechaLarga(f)}
                </h2>
                <span className="ag-seccion-nota">{lista.length === 0 ? 'Sin citas' : plural(lista.length, 'cita', 'citas')}</span>
              </div>
              {lista.length > 0 ? tarjetas(lista) : null}
            </section>
          );
        })
      )}
    </PaginaWeb>
  );
}

function DiaLibre({ fecha, pasado, semana }: { fecha?: string; pasado?: boolean; semana?: boolean }) {
  return (
    <div className="ag-libre">
      <span className="ag-libre-icono">
        <CalendarX size={22} color={colores.tinta} strokeWidth={2} />
      </span>
      <span className="ag-libre-texto">
        <b>{semana ? 'Semana sin citas' : pasado ? 'No tuviste citas este día' : 'Día sin citas'}</b>
        {semana
          ? 'No tienes citas en estos siete días.'
          : pasado
            ? ''
            : `Si quieres recibir pacientes el ${fecha ? fechaLarga(fecha).toLowerCase() : 'día'}, revisa tus horarios.`}
      </span>
      {!pasado ? (
        <button type="button" className="mc-boton-suave" onClick={() => router.push('/horarios')}>
          Ver mis horarios
        </button>
      ) : null}
    </div>
  );
}

const CSS = `
.ag-resumen { margin: 0; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.sobreTintaSuave}; }
.ag-barra {
  display: flex; flex-direction: column; gap: 14px; padding: 14px; border-radius: 26px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 18px 40px -30px rgba(14, 42, 71, 0.45);
}
.ag-fila { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ag-modos { display: inline-flex; padding: 4px; border-radius: 15px; background: ${colores.superficie2}; }
.ag-modo {
  min-height: 38px; padding: 0 16px; border-radius: 11px; border: 0; background: none; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta2};
}
.ag-modo[aria-selected="true"] { background: ${colores.tinta}; color: ${colores.sobreTinta}; }
.ag-nav { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 8px; }
.ag-titulo { flex: 1; text-align: center; font-family: ${fuentes.negrita}; font-weight: normal; font-size: 18px; color: ${colores.tinta}; }
.ag-flecha, .ag-hoy {
  min-width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; cursor: pointer;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta};
}
.ag-hoy { padding: 0 16px; }
.ag-hoy:disabled { opacity: 0.4; cursor: default; }
.ag-flecha:hover, .ag-hoy:hover:not(:disabled) { border-color: ${colores.aguaBorde}; }

.ag-tira { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.ag-dia {
  display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; padding: 10px 4px; border-radius: 18px; cursor: pointer;
  background: ${colores.superficie2}; border: 1px solid transparent; transition: background-color 160ms ease, border-color 160ms ease;
}
.ag-dia:hover { border-color: ${colores.aguaBorde}; }
.ag-dia[data-pasado] { opacity: 0.6; }
.ag-dia-nombre { font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tenue}; }
.ag-dia-num { font-family: ${fuentes.negrita}; font-weight: normal; font-size: 22px; line-height: 1.1; color: ${colores.tinta}; }
.ag-dia-citas {
  padding: 2px 8px; border-radius: 999px; background: #FFF1DC; color: #7A4F00;
  font-family: ${fuentes.semi}; font-size: 11px; white-space: nowrap;
}
.ag-dia-citas[data-vacio] { background: none; color: ${colores.tenue}; }
.ag-dia[data-hoy] .ag-dia-nombre::after { content: ' · hoy'; color: ${colores.tinta}; }
.ag-dia[aria-pressed="true"] { background: ${colores.tinta}; opacity: 1; }
.ag-dia[aria-pressed="true"] .ag-dia-nombre, .ag-dia[aria-pressed="true"] .ag-dia-nombre::after { color: ${colores.sobreTintaSuave}; }
.ag-dia[aria-pressed="true"] .ag-dia-num { color: ${colores.sobreTinta}; }
.ag-dia[aria-pressed="true"] .ag-dia-citas[data-vacio] { color: ${colores.sobreTintaSuave}; }

.ag-consultorios { display: flex; flex-wrap: wrap; gap: 8px; }
.ag-consultorio {
  min-height: 38px; padding: 0 14px; border-radius: 999px; cursor: pointer;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2};
}
.ag-consultorio[aria-pressed="true"] { background: ${colores.tinta}; border-color: ${colores.tinta}; color: ${colores.sobreTinta}; }

.ag-seccion { gap: 12px; }
.ag-seccion-cabeza { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.ag-seccion[data-vacio] { padding: 10px 16px; border-radius: 16px; background: ${colores.superficie}; border: 1px dashed ${colores.linea}; }
.ag-seccion[data-vacio] .mc-subtitulo { font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tenue}; }
.ag-seccion-nota { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }

.ag-libre {
  display: flex; align-items: center; flex-wrap: wrap; gap: 14px; padding: 18px 20px; border-radius: 24px;
  background: ${colores.superficie}; border: 1px dashed ${colores.linea};
}
.ag-libre-icono {
  width: 46px; height: 46px; flex-shrink: 0; border-radius: 15px; display: grid; place-items: center;
  background: linear-gradient(145deg, #FFFFFF, #8EC5FF); box-shadow: 0 10px 20px -12px #8EC5FF;
}
.ag-libre-texto { flex: 1; min-width: 200px; display: flex; flex-direction: column; gap: 2px; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.ag-libre-texto b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }

.ag-modo:focus-visible, .ag-flecha:focus-visible, .ag-hoy:focus-visible, .ag-dia:focus-visible, .ag-consultorio:focus-visible {
  outline: 3px solid ${colores.agua}; outline-offset: 2px;
}
@media (max-width: 759px) {
  .ag-barra { padding: 12px 10px; border-radius: 22px; }
  .ag-nav { order: 3; flex-basis: 100%; }
  .ag-hoy { margin-left: auto; }
  .ag-tira { gap: 4px; }
  .ag-dia { padding: 8px 2px; border-radius: 14px; }
  .ag-dia-num { font-size: 18px; }
  .ag-dia[data-hoy] .ag-dia-nombre::after { content: none; }
  .ag-dia[data-hoy] .ag-dia-num { text-decoration: underline; text-underline-offset: 3px; }
}
@media (prefers-reduced-motion: reduce) { .ag-dia { transition: none; } }
`;
