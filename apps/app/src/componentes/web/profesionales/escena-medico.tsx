import { Bell, CalendarRange, Check, Clock, Stethoscope } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { colores } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import { CSS_ESCENA, t, useVueltas } from './escena-base';

type Estado = 'confirmada' | 'por-responder' | 'nueva';
/** Una cita de muestra: día (0 = lunes), fila de media hora desde las 8:00, duración en filas y consultorio. */
type Bloque = { dia: number; fila: number; filas: number; estado: Estado; consultorio: 0 | 1 };

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_LARGOS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const HORAS = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
const HORAS_TELEFONO = ['8:30', '9:00', '9:30', '10:00', '11:00', '11:30'];

// Ilustración, no datos: sin nombres de pacientes.
const BLOQUES: Bloque[] = [
  { dia: 0, fila: 0, filas: 2, estado: 'confirmada', consultorio: 0 },
  { dia: 0, fila: 4, filas: 1, estado: 'confirmada', consultorio: 0 },
  { dia: 0, fila: 7, filas: 2, estado: 'confirmada', consultorio: 1 },
  { dia: 1, fila: 1, filas: 1, estado: 'confirmada', consultorio: 0 },
  { dia: 1, fila: 6, filas: 2, estado: 'confirmada', consultorio: 1 },
  { dia: 2, fila: 0, filas: 1, estado: 'confirmada', consultorio: 1 },
  { dia: 2, fila: 2, filas: 2, estado: 'por-responder', consultorio: 1 },
  { dia: 2, fila: 6, filas: 1, estado: 'confirmada', consultorio: 0 },
  { dia: 3, fila: 1, filas: 2, estado: 'confirmada', consultorio: 0 },
  { dia: 3, fila: 5, filas: 1, estado: 'confirmada', consultorio: 0 },
  { dia: 4, fila: 0, filas: 1, estado: 'confirmada', consultorio: 1 },
  { dia: 4, fila: 3, filas: 2, estado: 'confirmada', consultorio: 1 },
  { dia: 4, fila: 7, filas: 1, estado: 'por-responder', consultorio: 0 },
  { dia: 5, fila: 1, filas: 1, estado: 'confirmada', consultorio: 0 },
  { dia: 5, fila: 2, filas: 2, estado: 'confirmada', consultorio: 0 },
];

/** Horas que van reservando los pacientes, una por vuelta (todas libres en la agenda y en el teléfono). */
const RESERVAS = [
  { dia: 1, fila: 3 }, // martes 9:30
  { dia: 3, fila: 6 }, // jueves 11:00
  { dia: 5, fila: 4 }, // sábado 10:00
  { dia: 0, fila: 2 }, // lunes 9:00
  { dia: 4, fila: 2 }, // viernes 9:00
];

const CONSULTORIOS = [colorDe(0), colorDe(3)];
const ETIQUETA: Record<Estado, string> = { confirmada: 'Confirmada', 'por-responder': 'Por responder', nueva: 'Nueva' };

/** Momentos de la primera vuelta (ms desde que la escena llega a la pantalla). */
const T = { ventana: 150, bloques: 650, telefono: 900, solicitud: 2000 };
/** Momentos de cada reserva: toque en el teléfono, cita en la agenda y aviso. La primera espera a que se arme la escena. */
const PRIMERA = { toque: 2500, nueva: 3300, aviso: 3500 };
const SIGUIENTES = { toque: 500, nueva: 1300, aviso: 1500 };
const VUELTA_MS = 5600;

/**
 * Portada de la página de médicos (solo web): la semana del médico llenándose de citas. En bucle, un
 * paciente elige una hora en el teléfono, la cita aparece en la agenda como «Nueva» y suena su aviso;
 * tras unas vueltas la semana vuelve a empezar. Una línea de «Ahora» recorre el día y las piezas
 * sueltas flotan. En pantallas estrechas se quedan la agenda (tres días) y el aviso. Con movimiento
 * reducido la escena aparece completa y quieta.
 */
export function EscenaMedico({ estrecho }: { estrecho: boolean }) {
  const { ref, reducido, visible } = useAlEntrar<HTMLDivElement>(0);
  const vuelta = useVueltas(visible, reducido, PRIMERA.aviso + 3500, VUELTA_MS);
  const dias = estrecho ? 3 : DIAS.length;
  const reservas = RESERVAS.filter((r) => r.dia < dias);

  const indice = vuelta % reservas.length;
  const hechas = reservas.slice(0, indice + 1);
  const actual = reservas[indice];
  const m = vuelta === 0 ? PRIMERA : SIGUIENTES;
  const inicioDias = Math.min(Math.max(actual.dia - 1, 0), DIAS.length - 3);

  const bloques: (Bloque & { clave: string; espera: number })[] = [
    ...BLOQUES.filter((b) => b.dia < dias).map((b, i) => ({ ...b, clave: `${b.dia}-${b.fila}`, espera: T.bloques + i * 90 })),
    ...hechas.map((r, i) => ({
      ...r,
      filas: 1,
      consultorio: 0 as const,
      estado: (i === hechas.length - 1 ? 'nueva' : 'confirmada') as Estado,
      clave: `r-${r.dia}-${r.fila}`,
      espera: m.nueva,
    })),
  ];

  return (
    <div
      ref={ref}
      aria-hidden
      className={`em${visible ? ' em-visible' : ''}${reducido ? ' em-quieto' : ''}${estrecho ? ' em-estrecho' : ''}`}>
      <style>{CSS_ESCENA}</style>
      <div className="em-fondo" />

      {/* Ventana con la agenda de la semana */}
      <div className="em-ventana em-entra" style={t(T.ventana)}>
        <div className="em-barra">
          <span className="em-titulo">
            <span className="em-icono" style={{ background: colorDe(0).fondo }}>
              <CalendarRange size={18} color={colorDe(0).tono} strokeWidth={2.2} />
            </span>
            Mi agenda · esta semana
          </span>
          {!estrecho ? (
            <span className="em-segmento">
              <span>Día</span>
              <span className="em-segmento-activo">Semana</span>
            </span>
          ) : null}
        </div>

        <div className="em-rejilla" style={{ gridTemplateColumns: `52px repeat(${dias}, minmax(0, 1fr))` }}>
          <span />
          {DIAS.slice(0, dias).map((d) => (
            <span key={d} className="em-dia">
              {d}
            </span>
          ))}
          {HORAS.map((h, i) => (
            <span key={h} className="em-hora" style={{ gridRow: i + 2 }}>
              {h}
            </span>
          ))}
          <span className="em-lineas" style={{ gridColumn: `2 / span ${dias}`, gridRow: `2 / span ${HORAS.length}` }} />
          {bloques.map((b) => {
            const { fondo, tono } = CONSULTORIOS[b.consultorio];
            return (
              <span
                key={b.clave}
                className={`em-cita em-cita-${b.estado} em-entra`}
                style={{
                  ...t(b.espera),
                  gridColumn: b.dia + 2,
                  gridRow: `${b.fila + 2} / span ${b.filas}`,
                  '--em-fondo': fondo,
                  '--em-tono': tono,
                } as CSSProperties}>
                <span className="em-raya" />
                {b.filas > 1 || b.estado === 'nueva' ? <span className="em-estado">{ETIQUETA[b.estado]}</span> : null}
              </span>
            );
          })}
          {/* Línea de «Ahora» que recorre la mañana. */}
          <span className="em-ahora" style={{ gridColumn: `2 / span ${dias}`, gridRow: `2 / span ${HORAS.length}` }}>
            <span className="em-ahora-linea">
              <span className="em-ahora-punto" />
            </span>
          </span>
        </div>

        <div className="em-leyenda">
          {CONSULTORIOS.map((c, i) => (
            <span key={i} className="em-leyenda-item">
              <span className="em-muestra" style={{ background: c.fondo, borderColor: c.tono }} />
              Consultorio {i + 1}
            </span>
          ))}
          <span className="em-leyenda-item">
            <span className="em-muestra em-muestra-flexible" />
            Por responder
          </span>
        </div>
      </div>

      {/* Teléfono: en cada vuelta el paciente elige una hora y reserva */}
      {!estrecho ? (
        <div className="em-telefono em-entra em-flota" style={t(T.telefono)}>
          <div className="em-pantalla" key={vuelta}>
            <span className="em-tel-titulo">Elige tu hora</span>
            <span className="em-tel-dias">
              {DIAS.slice(inicioDias, inicioDias + 3).map((d) => (
                <span key={d} className={`em-chip${d === DIAS[actual.dia] ? ' em-chip-activo' : ''}`}>
                  {d}
                </span>
              ))}
            </span>
            <span className="em-tel-horas">
              {HORAS_TELEFONO.map((h) => (
                <span
                  key={h}
                  className={`em-chip${h === HORAS[actual.fila] ? ' em-chip-elegida' : ''}`}
                  style={t(m.toque)}>
                  {h}
                </span>
              ))}
            </span>
            <span className="em-tel-boton" style={t(m.toque + 350)}>
              Reservar
            </span>
          </div>
        </div>
      ) : null}

      {/* Aviso de la cita nueva: llega uno en cada vuelta */}
      <div key={`aviso-${vuelta}`} className="em-tarjeta em-aviso em-entra" style={t(m.aviso)}>
        <span className="em-aviso-icono">
          <Bell size={16} color={colores.sobreTinta} strokeWidth={2.2} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="em-fuerte">Nueva cita reservada</span>
          <span className="em-suave">
            {DIAS_LARGOS[actual.dia]} · {HORAS[actual.fila]}
          </span>
        </span>
      </div>

      {/* Solicitud flexible por responder */}
      {!estrecho ? (
        <div className="em-tarjeta em-solicitud em-entra em-flota" style={t(T.solicitud)}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={16} color={colorDe(2).tono} strokeWidth={2.2} />
            <span className="em-fuerte">Solicitud por responder</span>
          </span>
          <span className="em-suave">Miércoles · 9:00</span>
          <span style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <span className="em-mini em-mini-oscuro">
              <Check size={13} color={colores.sobreTinta} strokeWidth={2.6} />
              Aceptar
            </span>
            <span className="em-mini">Proponer otra</span>
          </span>
        </div>
      ) : null}

      {/* Perfil en el directorio */}
      {!estrecho ? (
        <div className="em-tarjeta em-perfil em-entra em-flota" style={t(T.ventana + 500)}>
          <span className="em-icono" style={{ background: colorDe(1).fondo }}>
            <Stethoscope size={18} color={colorDe(1).tono} strokeWidth={2.2} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="em-barrita" style={{ width: 96 }} />
            <span className="em-barrita" style={{ width: 64, opacity: 0.6 }} />
          </span>
          <span className="em-publicado">
            <span className="em-latido" />
            Publicado
          </span>
        </div>
      ) : null}
    </div>
  );
}
