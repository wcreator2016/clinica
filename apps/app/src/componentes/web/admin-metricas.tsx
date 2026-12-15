import { useEffect, useState } from 'react';
import { pedir } from '@/api/cliente';
import { colores, fuentes, sombrasWeb } from '@/tema/tokens';

/** Lo que devuelve `/admin/metricas` (solo cuentas, sin datos de nadie). */
interface Metricas {
  ciudad: string | null;
  semanas: { semana: string; atendidas: number; noAsistio: number; reservas: number; busquedas: number; sinDisponibilidad: number }[];
  cierres: { estado: 'cancelada' | 'rechazada' | 'vencida' | 'no_asistio'; actor: 'paciente' | 'medico' | 'sistema'; n: number }[];
  oferta: { visibles: number; conHorario: number };
  suscripciones: { conPago: number; renovaron: number; vencidas: number };
  servicios: {
    linea: 'traslados' | 'tecnica';
    solicitudes: number;
    conPresupuesto: number;
    horasPrimeraRespuesta: number | null;
    asignadas: number;
    cumplidas: number;
    canceladas: number;
    vencidas: number;
  }[];
  sinOferta: { que: string; donde: string; n: number }[];
  ciudades: { ciudad: string; n: number }[];
}

const CIERRE: Record<Metricas['cierres'][number]['estado'], string> = {
  cancelada: 'Canceladas',
  rechazada: 'Rechazadas',
  vencida: 'Vencidas sin respuesta',
  no_asistio: 'No asistió',
};
const ACTOR: Record<Metricas['cierres'][number]['actor'], string> = { paciente: 'por el paciente', medico: 'por el profesional', sistema: 'por el sistema' };
const LINEA = { traslados: 'Traslados', tecnica: 'Técnica' } as const;

/** Búsquedas mínimas para dar la conversión: con menos, el porcentaje engaña. */
const MUESTRA_MINIMA = 30;

const numero = (n: number) => n.toLocaleString('es-VE');
const porcentaje = (parte: number, total: number) => (total ? `${Math.round((parte / total) * 100)} %` : '—');
const etiquetaSemana = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-VE', { day: 'numeric', month: 'short' });
};

/**
 * Métricas del piloto (docs/piloto.md, sección 5). El indicador principal, citas atendidas por semana,
 * va en grande y en columnas; el resto, en cifras con su contexto y una tabla semanal.
 */
export function MetricasPiloto({ token }: { token: string }) {
  const [ciudad, setCiudad] = useState('');
  const [semanas, setSemanas] = useState(8);
  const [datos, setDatos] = useState<Metricas | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    const consulta = new URLSearchParams({ semanas: String(semanas), ...(ciudad ? { ciudad } : {}) });
    pedir<Metricas>(`/admin/metricas?${consulta}`, { token }).then(
      (r) => {
        if (!vigente) return;
        setDatos(r);
        setError(null);
      },
      () => vigente && setError('No pudimos cargar las métricas. Inténtalo de nuevo.'),
    );
    return () => {
      vigente = false;
    };
  }, [token, ciudad, semanas]);

  if (error) return <p className="me-error" role="alert">{error}</p>;
  if (!datos) return <p className="me-cargando">Cargando métricas…</p>;

  const filas = datos.semanas;
  const actual = filas.at(-1)!;
  const anterior = filas.at(-2);
  const total = (k: keyof (typeof filas)[number]) => filas.reduce((s, f) => s + (f[k] as number), 0);
  const maximo = Math.max(1, ...filas.map((f) => f.atendidas));
  const cerradas = datos.cierres.reduce((s, c) => s + c.n, 0);
  // La conversión solo con las semanas que ya registran búsquedas, y solo con una muestra que diga algo.
  const conBusquedas = filas.filter((f) => f.busquedas > 0);
  const busquedas = conBusquedas.reduce((s, f) => s + f.busquedas, 0);
  const reservasConBusquedas = conBusquedas.reduce((s, f) => s + f.reservas, 0);
  const conversion = busquedas >= MUESTRA_MINIMA ? porcentaje(Math.min(reservasConBusquedas, busquedas), busquedas) : '—';

  return (
    <div className="me">
      <style>{CSS}</style>
      <div className="me-filtros">
        <label>
          Zona
          <select value={ciudad} onChange={(e) => setCiudad(e.target.value)}>
            <option value="">Todo el país</option>
            {datos.ciudades.map((c) => (
              <option key={c.ciudad} value={c.ciudad}>
                {c.ciudad} ({c.n})
              </option>
            ))}
          </select>
        </label>
        <label>
          Período
          <select value={semanas} onChange={(e) => setSemanas(Number(e.target.value))}>
            {[4, 8, 12, 26].map((n) => (
              <option key={n} value={n}>
                Últimas {n} semanas
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="me-principal" aria-labelledby="me-atendidas">
        <div className="me-cifra">
          <h2 id="me-atendidas">Citas atendidas esta semana</h2>
          <strong>{numero(actual.atendidas)}</strong>
          <span>
            {anterior ? `${numero(anterior.atendidas)} la semana anterior · ` : ''}
            {numero(total('atendidas'))} en {filas.length} semanas
          </span>
        </div>
        <ol className="me-columnas" aria-label="Citas atendidas por semana">
          {filas.map((f) => (
            <li key={f.semana} className="me-col">
              <span className="me-col-valor">{f.atendidas || ''}</span>
              <span className="me-col-barra" style={{ height: `${(f.atendidas / maximo) * 100}%` }} />
              <span className="me-col-semana">{etiquetaSemana(f.semana)}</span>
              <span className="me-col-pista" role="tooltip">
                Semana del {etiquetaSemana(f.semana)}: {numero(f.atendidas)} atendidas, {numero(f.noAsistio)} no asistió,{' '}
                {numero(f.reservas)} reservas
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="me-cifras">
        <Cifra titulo="Reservas" valor={numero(total('reservas'))} texto={`${numero(actual.reservas)} esta semana`} />
        <Cifra
          titulo="De búsqueda a reserva"
          valor={conversion}
          texto={
            busquedas >= MUESTRA_MINIMA
              ? `${numero(reservasConBusquedas)} reservas y ${numero(busquedas)} búsquedas. Aproximada: no se sigue a cada persona`
              : `Aún hay pocas búsquedas registradas (${numero(busquedas)}); se calcula a partir de ${MUESTRA_MINIMA}`
          }
        />
        <Cifra
          titulo="Búsquedas sin horas libres"
          valor={porcentaje(total('sinDisponibilidad'), total('busquedas'))}
          texto={`${numero(total('sinDisponibilidad'))} de ${numero(total('busquedas'))}`}
        />
        <Cifra
          titulo="No asistió"
          valor={porcentaje(total('noAsistio'), total('noAsistio') + total('atendidas'))}
          texto={`${numero(total('noAsistio'))} de las citas que llegaron a su hora`}
        />
        <Cifra
          titulo="Con horario publicado"
          valor={porcentaje(datos.oferta.conHorario, datos.oferta.visibles)}
          texto={`${numero(datos.oferta.conHorario)} de ${numero(datos.oferta.visibles)} profesionales visibles`}
        />
        <Cifra
          titulo="Renovaron la suscripción"
          valor={porcentaje(datos.suscripciones.renovaron, datos.suscripciones.conPago)}
          texto={`${numero(datos.suscripciones.renovaron)} de ${numero(datos.suscripciones.conPago)} con algún pago · ${numero(datos.suscripciones.vencidas)} vencidas`}
        />
      </div>

      <div className="me-dos">
        <section className="me-tarjeta" aria-labelledby="me-cierres">
          <h2 id="me-cierres">Citas que no se atendieron</h2>
          {datos.cierres.length === 0 ? (
            <p className="me-vacio">Ninguna en el período.</p>
          ) : (
            <ul className="me-lista">
              {datos.cierres.map((c) => (
                <li key={`${c.estado}-${c.actor}`}>
                  <span>
                    {CIERRE[c.estado]} {c.estado === 'no_asistio' ? '' : ACTOR[c.actor]}
                  </span>
                  <strong>{numero(c.n)}</strong>
                  <small>{porcentaje(c.n, cerradas)}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="me-tarjeta" aria-labelledby="me-sin-oferta">
          <h2 id="me-sin-oferta">Dónde faltan horas</h2>
          {datos.sinOferta.length === 0 ? (
            <p className="me-vacio">Todas las búsquedas encontraron alguna hora libre.</p>
          ) : (
            <ul className="me-lista">
              {datos.sinOferta.map((s) => (
                <li key={`${s.que}-${s.donde}`}>
                  <span>
                    {s.que} · {s.donde}
                  </span>
                  <strong>{numero(s.n)}</strong>
                  <small>búsquedas</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="me-tarjeta" aria-labelledby="me-servicios">
        <h2 id="me-servicios">Traslados y Técnica</h2>
        {datos.servicios.length === 0 ? (
          <p className="me-vacio">Sin solicitudes en el período.</p>
        ) : (
          <table className="me-tabla">
            <thead>
              <tr>
                <th scope="col">Línea</th>
                <th scope="col">Solicitudes</th>
                <th scope="col">Con presupuesto</th>
                <th scope="col">Primera respuesta (mediana)</th>
                <th scope="col">Eligieron</th>
                <th scope="col">Cumplidos</th>
                <th scope="col">Cancelados</th>
                <th scope="col">Vencidos</th>
              </tr>
            </thead>
            <tbody>
              {datos.servicios.map((s) => (
                <tr key={s.linea}>
                  <th scope="row">{LINEA[s.linea]}</th>
                  <td>{numero(s.solicitudes)}</td>
                  <td>
                    {numero(s.conPresupuesto)} <small>{porcentaje(s.conPresupuesto, s.solicitudes)}</small>
                  </td>
                  <td>{s.horasPrimeraRespuesta === null ? '—' : `${s.horasPrimeraRespuesta.toLocaleString('es-VE')} h`}</td>
                  <td>{numero(s.asignadas)}</td>
                  <td>
                    {numero(s.cumplidas)} <small>{porcentaje(s.cumplidas, s.asignadas)}</small>
                  </td>
                  <td>{numero(s.canceladas)}</td>
                  <td>{numero(s.vencidas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="me-tarjeta" aria-labelledby="me-semanas">
        <h2 id="me-semanas">Semana a semana</h2>
        <table className="me-tabla">
          <thead>
            <tr>
              <th scope="col">Semana del</th>
              <th scope="col">Atendidas</th>
              <th scope="col">No asistió</th>
              <th scope="col">Reservas</th>
              <th scope="col">Búsquedas</th>
              <th scope="col">Sin horas libres</th>
            </tr>
          </thead>
          <tbody>
            {[...filas].reverse().map((f) => (
              <tr key={f.semana}>
                <th scope="row">{etiquetaSemana(f.semana)}</th>
                <td>{numero(f.atendidas)}</td>
                <td>{numero(f.noAsistio)}</td>
                <td>{numero(f.reservas)}</td>
                <td>{numero(f.busquedas)}</td>
                <td>{numero(f.sinDisponibilidad)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="me-nota">
          Las búsquedas se guardan sin el texto escrito ni la ubicación, y se borran a los 180 días. La semana empieza el lunes, en hora
          de Caracas.
        </p>
      </section>
    </div>
  );
}

function Cifra({ titulo, valor, texto }: { titulo: string; valor: string; texto: string }) {
  return (
    <div className="me-tarjeta me-mini">
      <h3>{titulo}</h3>
      <strong>{valor}</strong>
      <span>{texto}</span>
    </div>
  );
}

const CSS = `
.me { display: grid; gap: 18px; }
.me-filtros { display: flex; flex-wrap: wrap; gap: 12px; }
.me-filtros label { display: grid; gap: 4px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; }
.me-filtros select { min-height: 42px; padding: 0 12px; border-radius: 12px; border: 1px solid ${colores.lineaFuerte};
  background: ${colores.superficie}; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; }
.me-tarjeta { padding: 20px; border-radius: 22px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: ${sombrasWeb.tarjeta}; }
.me-tarjeta h2 { margin: 0 0 12px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 18px; color: ${colores.tinta}; }
.me-principal { display: grid; grid-template-columns: minmax(200px, 260px) 1fr; gap: 24px; align-items: end;
  padding: 22px; border-radius: 24px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: ${sombrasWeb.tarjeta}; }
.me-cifra h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta2}; }
.me-cifra strong { display: block; margin: 6px 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 56px; line-height: 1; color: ${colores.tinta}; font-variant-numeric: tabular-nums; }
.me-cifra span { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.me-columnas { list-style: none; margin: 0; padding: 0; height: 170px; display: flex; align-items: stretch; gap: 2px;
  border-bottom: 1px solid ${colores.lineaFuerte}; }
.me-col { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; min-width: 0; }
.me-col-barra { width: 100%; max-width: 24px; min-height: 0; background: ${colores.relleno}; border-radius: 4px 4px 0 0; }
.me-col-valor { font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta2}; margin-bottom: 4px; font-variant-numeric: tabular-nums; }
.me-col-semana { position: absolute; top: calc(100% + 6px); font-family: ${fuentes.media}; font-size: 11.5px; color: ${colores.tenue}; white-space: nowrap; }
.me-col-pista { position: absolute; bottom: calc(100% + 6px); z-index: 2; width: max-content; max-width: 220px; padding: 8px 10px; border-radius: 10px;
  background: ${colores.tinta}; color: ${colores.sobreTinta}; font-family: ${fuentes.media}; font-size: 12.5px; line-height: 1.35;
  opacity: 0; pointer-events: none; transition: opacity 120ms; }
.me-col:hover .me-col-pista { opacity: 1; }
.me-col:hover .me-col-barra { background: ${colores.aguaTexto}; }
.me-principal { padding-bottom: 36px; }
.me-cifras { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }
.me-mini { display: grid; gap: 4px; padding: 16px 18px; }
.me-mini h3 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 14px; color: ${colores.tinta2}; }
.me-mini strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 28px; color: ${colores.tinta}; font-variant-numeric: tabular-nums; }
.me-mini span { font-family: ${fuentes.media}; font-size: 13px; line-height: 1.4; color: ${colores.tenue}; }
.me-dos { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 12px; }
.me-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.me-lista li { display: grid; grid-template-columns: 1fr auto 52px; gap: 10px; align-items: baseline; padding-bottom: 8px; border-bottom: 1px solid ${colores.linea};
  font-family: ${fuentes.media}; font-size: 14.5px; color: ${colores.tinta}; }
.me-lista strong { font-family: ${fuentes.semi}; font-weight: normal; font-variant-numeric: tabular-nums; }
.me-lista small, .me-tabla small { font-family: ${fuentes.media}; font-size: 12.5px; color: ${colores.tenue}; text-align: right; }
.me-tabla { width: 100%; border-collapse: collapse; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta}; }
.me-tabla th, .me-tabla td { padding: 9px 10px; text-align: right; border-bottom: 1px solid ${colores.linea}; font-variant-numeric: tabular-nums; }
.me-tabla th:first-child { text-align: left; }
.me-tabla thead th { font-family: ${fuentes.semi}; font-weight: normal; font-size: 12.5px; color: ${colores.tinta2}; }
.me-tabla tbody th { font-family: ${fuentes.semi}; font-weight: normal; }
.me-vacio, .me-nota, .me-cargando, .me-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; line-height: 1.5; color: ${colores.tinta2}; }
.me-nota { margin-top: 12px; font-size: 13px; color: ${colores.tenue}; }
.me-error { color: ${colores.error}; }
@media (max-width: 760px) { .me-principal { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .me-col-pista { transition: none; } }
`;
