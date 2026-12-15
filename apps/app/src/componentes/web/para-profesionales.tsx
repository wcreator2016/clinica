import { router } from 'expo-router';
import {
  Ambulance,
  ArrowRight,
  Bell,
  Check,
  Clock,
  FlaskConical,
  Home,
  Hospital,
  type LucideIcon,
  MapPin,
  Navigation,
  Phone,
  Pill,
  Stethoscope,
  Wrench,
} from 'lucide-react-native';
import { type CSSProperties, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { colorDe } from '@/componentes/web/profesionales/al-entrar';
import { colores, fuentes, lavados, tonoSombra } from '@/tema/tokens';

/** Las áreas que ya tienen registro y planes. */
export type TipoProfesional = 'medico' | 'clinica' | 'farmacia' | 'laboratorio';
/** Todas las áreas con página propia, también las que llegan más adelante. */
export type TipoArea = TipoProfesional | 'traslados' | 'tecnica';

type Perfil = {
  /** Los que aún no abren (`pronto`) tienen su página, pero no registro ni planes. */
  id: TipoArea;
  icono: LucideIcon;
  /** Nombre de la línea de Sanu: «Sanu Pro», «Sanu Farma»… */
  marca: string;
  /** A quién va dirigida, en primera persona: «Soy farmacia». */
  quien: string;
  texto: string;
  lavado: number;
  Vista: () => React.ReactElement;
  pronto?: boolean;
};

const perfiles: Perfil[] = [
  {
    id: 'medico',
    icono: Stethoscope,
    marca: 'Sanu Pro',
    quien: 'Soy profesional de salud',
    texto: 'Médicos, terapeutas, enfermeros y técnicos radiólogos: tu agenda, en consultorio o a domicilio.',
    lavado: 0,
    Vista: VistaMedico,
  },
  {
    id: 'clinica',
    icono: Hospital,
    marca: 'Sanu Clínica',
    quien: 'Soy clínica o centro médico',
    texto: 'Tus sedes, tus médicos y tus servicios en el directorio.',
    lavado: 3,
    Vista: VistaClinica,
  },
  {
    id: 'farmacia',
    icono: Pill,
    marca: 'Sanu Farma',
    quien: 'Soy farmacia',
    texto: 'Tu dirección, tu horario y la ruta para que te encuentren.',
    lavado: 1,
    Vista: VistaFarmacia,
  },
  {
    id: 'laboratorio',
    icono: FlaskConical,
    marca: 'Sanu Lab',
    quien: 'Soy laboratorio o centro de imagen',
    texto: 'Tu ficha con horario, contacto y cómo llegar.',
    lavado: 2,
    Vista: VistaLaboratorio,
  },
  {
    id: 'traslados',
    icono: Ambulance,
    marca: 'Sanu Traslados',
    quien: 'Soy ambulancia o paramédico',
    texto: 'Recibe solicitudes de traslado y envía tu presupuesto, como independiente o empresa.',
    lavado: 4,
    Vista: VistaTraslados,
  },
  {
    id: 'tecnica',
    icono: Wrench,
    marca: 'Sanu Técnica',
    quien: 'Soy ingeniero biomédico',
    texto: 'Ofrece mantenimiento y reparación de equipos a clínicas y consultorios.',
    lavado: 3,
    Vista: VistaBiomedica,
  },
];

const INTERVALO_MS = 4800;

const movimientoReducido = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * «Para profesionales» (solo web): pestañas por tipo de profesional y, al lado, una vista previa animada de
 * lo que tendrá cada uno. Se recorren solas; al elegir una se quedan ahí. Las vistas son ilustraciones:
 * barras en lugar de datos, sin nombres ni cifras inventadas.
 */
export function ParaProfesionales({ estrecho, dosColumnas }: { estrecho: boolean; dosColumnas: boolean }) {
  const [reducido] = useState(movimientoReducido);
  const [activo, setActivo] = useState(0);
  const [automatico, setAutomatico] = useState(!reducido);
  const [aLaVista, setALaVista] = useState(false);
  const [enPausa, setEnPausa] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const pestanas = useRef<(HTMLButtonElement | null)[]>([]);
  const corriendo = automatico && aLaVista && !enPausa;

  useEffect(() => {
    if (!caja.current || typeof IntersectionObserver === 'undefined') return;
    const observador = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.3 });
    observador.observe(caja.current);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!corriendo) return;
    const t = setTimeout(() => setActivo((a) => (a + 1) % perfiles.length), INTERVALO_MS);
    return () => clearTimeout(t);
  }, [corriendo, activo, vuelta]);

  const pausar = (pausa: boolean) => {
    setEnPausa(pausa);
    if (!pausa) setVuelta((v) => v + 1);
  };
  const elegir = (i: number) => {
    setAutomatico(false);
    setActivo(i);
  };
  // Pestañas accesibles: flechas, Inicio y Fin mueven el foco y eligen.
  const teclas = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const siguiente =
      e.key === 'ArrowDown' || e.key === 'ArrowRight'
        ? (i + 1) % perfiles.length
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
          ? (i - 1 + perfiles.length) % perfiles.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? perfiles.length - 1
              : null;
    if (siguiente === null) return;
    e.preventDefault();
    elegir(siguiente);
    pestanas.current[siguiente]?.focus();
  };

  const perfil = perfiles[activo];

  return (
    <div
      ref={caja}
      className={reducido ? 'pp pp-quieto' : 'pp'}
      onMouseEnter={() => pausar(true)}
      onMouseLeave={() => pausar(false)}
      onFocus={() => pausar(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) pausar(false);
      }}
      style={{
        display: 'grid',
        gridTemplateColumns: dosColumnas ? 'minmax(300px, 0.85fr) minmax(0, 1.15fr)' : '1fr',
        gap: estrecho ? 16 : 28,
        alignItems: 'stretch',
      }}>
      <style>{CSS_PRO}</style>

      <div
        role="tablist"
        aria-label="Tipo de profesional"
        aria-orientation={dosColumnas ? 'vertical' : 'horizontal'}
        className={dosColumnas ? undefined : 'pp-tiras'}
        style={
          dosColumnas
            ? { display: 'flex', flexDirection: 'column', gap: 10 }
            : { display: 'grid', gridTemplateColumns: estrecho ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))', gap: 8 }
        }>
        {perfiles.map((p, i) => {
          const esActivo = i === activo;
          const Icono = p.icono;
          return (
            <button
              key={p.id}
              ref={(el) => {
                pestanas.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`pp-pestana-${p.id}`}
              aria-selected={esActivo}
              aria-controls="pp-panel"
              tabIndex={esActivo ? 0 : -1}
              onClick={() => elegir(i)}
              onKeyDown={(e) => teclas(e, i)}
              className={`pp-pestana${esActivo ? ' pp-activa' : ''}`}>
              <span className="pp-icono" style={{ background: lavados[p.lavado] }}>
                <Icono size={estrecho ? 18 : 20} color={colores.tinta} strokeWidth={2} />
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                <span style={{ fontFamily: fuentes.semi, fontSize: estrecho ? 15 : 17, lineHeight: 1.2, color: 'inherit' }}>
                  {p.marca}
                  {p.pronto ? <span className="pp-etiqueta-pronto">Próximamente</span> : null}
                </span>
                <span className="pp-quien">{p.quien}</span>
                {dosColumnas ? (
                  <span className="pp-texto" style={{ fontFamily: fuentes.media, fontSize: 14, lineHeight: 1.45 }}>
                    {p.texto}
                  </span>
                ) : null}
              </span>
              {automatico && esActivo ? (
                <span
                  key={`${activo}-${vuelta}`}
                  aria-hidden
                  className="pp-progreso"
                  style={{ animationPlayState: corriendo ? 'running' : 'paused' }}
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        id="pp-panel"
        role="tabpanel"
        aria-labelledby={`pp-pestana-${perfil.id}`}
        style={{
          position: 'relative',
          background: colores.superficie,
          borderRadius: 24,
          padding: estrecho ? 18 : 26,
          minHeight: estrecho ? 300 : 360,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          overflow: 'hidden',
          boxShadow: '0 30px 60px -30px rgba(0,0,0,0.55)',
        }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: fuentes.semi, fontSize: 13, color: colores.tenue }}>Vista previa · {perfil.marca}</span>
          <span className="pp-pronto">
            <span className="pp-punto" />
            {perfil.pronto ? 'Próximamente' : 'Registro abierto'}
          </span>
        </div>
        {/*
          Las cuatro vistas (y sus textos) van apiladas en la misma celda: el cuadro mide siempre lo que la más
          alta y no salta al cambiar de pestaña. Solo se ve y se anima la activa; las demás quedan invisibles y quietas.
        */}
        {!dosColumnas ? (
          <div style={{ display: 'grid' }}>
            {perfiles.map((p) => (
              <span
                key={p.id}
                aria-hidden={p.id !== perfil.id}
                style={{
                  gridArea: '1 / 1',
                  visibility: p.id === perfil.id ? 'visible' : 'hidden',
                  fontFamily: fuentes.media,
                  fontSize: 15,
                  lineHeight: 1.5,
                  color: colores.tinta2,
                }}>
                {p.texto}
              </span>
            ))}
          </div>
        ) : null}
        <div aria-hidden style={{ flex: 1, display: 'grid' }}>
          {perfiles.map((p) => {
            const visible = p.id === perfil.id;
            return (
              // La activa se monta de nuevo en cada cambio para que su animación empiece desde el principio.
              <div
                key={visible ? `${p.id}-activa` : p.id}
                className={visible ? undefined : 'pp-quieto'}
                style={{ gridArea: '1 / 1', display: 'flex', flexDirection: 'column', visibility: visible ? 'visible' : 'hidden' }}>
                <p.Vista />
              </div>
            );
          })}
        </div>
        {/* Se monta de nuevo al cambiar de perfil: entra con un pequeño salto en el color de su área. */}
        <button
          key={perfil.id}
          type="button"
          className="pp-mas"
          style={{ '--pp-tono': colorDe(perfil.lavado).tono, '--pp-vivo': colorDe(perfil.lavado).vivo } as CSSProperties}
          onClick={() => router.push({ pathname: '/profesionales/[tipo]', params: { tipo: perfil.id } })}>
          <span className="pp-mas-brillo" aria-hidden />
          <span className="pp-mas-icono" aria-hidden>
            <perfil.icono size={16} color={colores.tinta} strokeWidth={2.4} />
          </span>
          Conocer más · {perfil.marca}
          <span className="pp-mas-flecha" aria-hidden>
            <ArrowRight className="pp-mas-flecha-1" size={16} color={colores.aguaTexto} strokeWidth={2.6} />
            <ArrowRight className="pp-mas-flecha-2" size={16} color={colores.aguaTexto} strokeWidth={2.6} />
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * Vista previa animada de un tipo de profesional, para usarla fuera de las pestañas
 * (por ejemplo, en la página de cada área). Lleva sus propios estilos.
 */
export function VistaPrevia({ tipo }: { tipo: TipoProfesional }) {
  const [reducido] = useState(movimientoReducido);
  const Vista = perfiles.find((p) => p.id === tipo)!.Vista;
  return (
    <div className={reducido ? 'pp pp-quieto' : 'pp'} aria-hidden style={{ display: 'flex', flexDirection: 'column' }}>
      <style>{CSS_PRO}</style>
      <Vista />
    </div>
  );
}

/* ---------- Vistas previas (ilustraciones, sin datos reales) ---------- */

const retraso = (ms: number): React.CSSProperties => ({ animationDelay: `${ms}ms` });

function Barra({ ancho, alto = 10, oscura }: { ancho: number | string; alto?: number; oscura?: boolean }) {
  return (
    <span
      style={{
        display: 'block',
        width: ancho,
        height: alto,
        borderRadius: alto,
        background: oscura ? colores.lineaFuerte : colores.superficie2,
      }}
    />
  );
}

function Titulo({ icono: Icono, texto, lavado }: { icono: LucideIcon; texto: string; lavado: number }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span className="pp-icono" style={{ background: lavados[lavado], width: 36, height: 36 }}>
        <Icono size={18} color={colores.tinta} strokeWidth={2} />
      </span>
      <span style={{ fontFamily: fuentes.negrita, fontSize: 19, color: colores.tinta }}>{texto}</span>
    </span>
  );
}

/** Médico: la agenda del día se va llenando y llega el aviso de una cita nueva. */
function VistaMedico() {
  const horas = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30'];
  const ocupadas = new Set([0, 2, 3, 5]);
  // Una de las citas es una visita a domicilio.
  const domicilio = 3;
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Titulo icono={Stethoscope} texto="Tu agenda de hoy" lavado={0} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {horas.map((h, i) => (
          <div key={h} style={{ display: 'grid', gridTemplateColumns: '52px 1fr', alignItems: 'center', gap: 12 }}>
            <span style={{ fontFamily: fuentes.semi, fontSize: 13, color: colores.tenue }}>{h}</span>
            {ocupadas.has(i) ? (
              <span className="pp-entra pp-cita" style={retraso(150 + i * 140)}>
                <Barra ancho="38%" oscura />
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: fuentes.semi, fontSize: 12, color: colores.aguaTexto }}>
                  {i === domicilio ? <Home size={13} color={colores.aguaTexto} strokeWidth={2.4} /> : null}
                  {i === domicilio ? 'A domicilio' : 'Confirmada'}
                </span>
              </span>
            ) : (
              <span className="pp-libre">Libre</span>
            )}
          </div>
        ))}
      </div>
      <span className="pp-aviso" style={retraso(1300)}>
        <span className="pp-campana">
          <Bell size={16} color={colores.sobreTinta} strokeWidth={2.2} />
        </span>
        Nueva cita reservada
      </span>
    </div>
  );
}

/** Clínica: sus sedes caen en el mapa y aparecen sus médicos. */
function VistaClinica() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Titulo icono={Hospital} texto="Tu clínica" lavado={3} />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontFamily: fuentes.semi, fontSize: 13, color: colores.tenue }}>Sedes</span>
          {[0, 1, 2].map((i) => (
            <span key={i} className="pp-entra pp-fila" style={retraso(150 + i * 160)}>
              <MapPin size={15} color={colores.aguaTexto} strokeWidth={2.2} />
              <Barra ancho={`${70 - i * 12}%`} />
            </span>
          ))}
        </div>
        <svg viewBox="0 0 200 130" style={{ width: '100%', height: 'auto', borderRadius: 14, background: colores.superficie2 }}>
          <g stroke={colores.superficie} strokeWidth={6}>
            <line x1={0} x2={200} y1={45} y2={45} />
            <line x1={0} x2={200} y1={95} y2={95} />
            <line x1={60} x2={60} y1={0} y2={130} />
            <line x1={140} x2={140} y1={0} y2={130} />
          </g>
          {[
            [40, 40],
            [110, 88],
            [170, 40],
          ].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <g className="pp-cae" style={retraso(300 + i * 200)}>
                <path d="M0 0 C -3 -6, -10 -10, -10 -19 A 10 10 0 1 1 10 -19 C 10 -10, 3 -6, 0 0 Z" fill={colores.tinta} />
                <circle cy={-19} r={4} fill={colores.agua} />
              </g>
            </g>
          ))}
        </svg>
      </div>
      <span style={{ fontFamily: fuentes.semi, fontSize: 13, color: colores.tenue }}>Tus médicos</span>
      <div style={{ display: 'flex', gap: 8 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="pp-avatar" style={{ ...retraso(900 + i * 110), background: lavados[i] }}>
            <Stethoscope size={16} color={colores.tinta} strokeWidth={2} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Farmacia: la ficha muestra que está abierta y la ruta se dibuja hasta ella. */
function VistaFarmacia() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Titulo icono={Pill} texto="Tu farmacia" lavado={1} />
        <span className="pp-abierto pp-entra" style={retraso(200)}>
          <span className="pp-latido" />
          Abierta
        </span>
      </div>
      <span className="pp-entra pp-fila" style={retraso(350)}>
        <Clock size={15} color={colores.aguaTexto} strokeWidth={2.2} />
        <Barra ancho="55%" />
      </span>
      <span className="pp-entra pp-fila" style={retraso(500)}>
        <MapPin size={15} color={colores.aguaTexto} strokeWidth={2.2} />
        <Barra ancho="70%" />
      </span>
      <svg viewBox="0 0 320 110" style={{ width: '100%', height: 'auto', borderRadius: 14, background: colores.superficie2 }}>
        <g stroke={colores.superficie} strokeWidth={6}>
          <line x1={0} x2={320} y1={35} y2={35} />
          <line x1={0} x2={320} y1={80} y2={80} />
          <line x1={90} x2={90} y1={0} y2={110} />
          <line x1={220} x2={220} y1={0} y2={110} />
        </g>
        <path
          className="pp-ruta"
          d="M30 80 H90 V35 H220 V80 H270"
          pathLength={1}
          fill="none"
          stroke={colores.aguaTexto}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={retraso(600)}
        />
        <circle cx={30} cy={80} r={7} fill={colores.aguaTexto} stroke={colores.superficie} strokeWidth={3} />
        <g transform="translate(278 76)">
          <g className="pp-cae" style={retraso(1500)}>
            <path d="M0 0 C -3 -6, -10 -10, -10 -19 A 10 10 0 1 1 10 -19 C 10 -10, 3 -6, 0 0 Z" fill={colores.tinta} />
            <circle cy={-19} r={4} fill={colores.agua} />
          </g>
        </g>
      </svg>
      <span className="pp-boton pp-entra" style={retraso(1700)}>
        <Navigation size={15} color={colores.tinta} strokeWidth={2.2} />
        Cómo llegar
      </span>
    </div>
  );
}

/** Laboratorio: la ficha se completa punto por punto. */
function VistaLaboratorio() {
  const puntos: { icono: LucideIcon; texto: string }[] = [
    { icono: Clock, texto: 'Horario' },
    { icono: Phone, texto: 'Contacto' },
    { icono: MapPin, texto: 'Dirección' },
    { icono: Navigation, texto: 'Cómo llegar' },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Titulo icono={FlaskConical} texto="Tu laboratorio" lavado={2} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {puntos.map(({ icono: Icono, texto }, i) => (
          <div key={texto} className="pp-entra pp-punto-ficha" style={retraso(150 + i * 260)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
              <Icono size={16} color={colores.aguaTexto} strokeWidth={2.2} />
              <span style={{ fontFamily: fuentes.semi, fontSize: 14, color: colores.tinta, width: 96 }}>{texto}</span>
              <Barra ancho={`${60 - i * 8}%`} />
            </span>
            <span className="pp-visto" style={retraso(350 + i * 260)}>
              <Check size={14} color="#1D6B3A" strokeWidth={3} />
            </span>
          </div>
        ))}
      </div>
      <span className="pp-entra" style={{ ...retraso(1350), fontFamily: fuentes.semi, fontSize: 14, color: colores.aguaTexto }}>
        Ficha completa en el directorio
      </span>
    </div>
  );
}

/** Traslados (próximamente): llegan solicitudes y se envía un presupuesto. */
function VistaTraslados() {
  const filas = ['Hospital → casa', 'Casa → clínica', 'Clínica → centro de imagen'];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Titulo icono={Ambulance} texto="Solicitudes de traslado" lavado={4} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filas.map((texto, i) => (
          <div key={texto} className="pp-entra pp-punto-ficha" style={retraso(150 + i * 260)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
              <MapPin size={16} color={colores.aguaTexto} strokeWidth={2.2} />
              <span style={{ fontFamily: fuentes.semi, fontSize: 14, color: colores.tinta }}>{texto}</span>
            </span>
            <span style={{ fontFamily: fuentes.semi, fontSize: 12, color: i === 0 ? colores.aguaTexto : colores.tenue }}>
              {i === 0 ? 'Presupuesto enviado' : 'Nueva'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Ingeniería biomédica (próximamente): equipos de clínicas y consultorios por atender. */
function VistaBiomedica() {
  const equipos: [string, string][] = [
    ['Electrocardiógrafo', 'Mantenimiento'],
    ['Ecógrafo', 'Reparación'],
    ['Autoclave', 'Calibración'],
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Titulo icono={Wrench} texto="Equipos por atender" lavado={3} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {equipos.map(([equipo, trabajo], i) => (
          <div key={equipo} className="pp-entra pp-punto-ficha" style={retraso(150 + i * 260)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
              <Wrench size={16} color={colores.aguaTexto} strokeWidth={2.2} />
              <span style={{ fontFamily: fuentes.semi, fontSize: 14, color: colores.tinta }}>{equipo}</span>
            </span>
            <span style={{ fontFamily: fuentes.semi, fontSize: 12, color: colores.tenue }}>{trabajo}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const CSS_PRO = `
.pp-etiqueta-pronto {
  display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 999px; vertical-align: 2px;
  background: rgba(255,255,255,0.22); color: ${colores.sobreAgua}; font-family: ${fuentes.semi}; font-size: 11px;
}
.pp-activa .pp-etiqueta-pronto { background: ${colores.linea}; color: ${colores.tinta2}; }
.pp-quien { font-family: ${fuentes.semi}; font-size: 12.5px; line-height: 1.3; color: #E6ECFF; }
.pp-activa .pp-quien { color: ${colores.tenue}; }
.pp-pestana {
  position: relative; overflow: hidden; display: flex; align-items: flex-start; gap: 14px; text-align: left;
  padding: 16px 18px; margin: 0; border-radius: 20px; cursor: pointer; font: inherit;
  color: ${colores.sobreAgua}; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.22);
  transition: color 260ms ease, box-shadow 260ms ease, background-color 260ms ease, border-color 260ms ease, transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.pp-tiras .pp-pestana { align-items: center; gap: 10px; min-width: 0; min-height: 60px; padding: 8px 10px; border-radius: 18px; }
.pp-tiras .pp-icono { width: 38px; height: 38px; flex-shrink: 0; }
.pp-pestana:hover { background: rgba(255,255,255,0.2); border-color: rgba(255,255,255,0.4); }
.pp-activa, .pp-activa:hover { color: ${colores.tinta}; background: #FFFFFF; border-color: #FFFFFF; box-shadow: 0 18px 36px -18px rgba(${tonoSombra},0.6); }
.pp-pestana:focus-visible { outline: 3px solid #FFFFFF; outline-offset: 2px; }
.pp-texto { color: #E6ECFF; transition: color 260ms ease; }
.pp-activa .pp-texto { color: ${colores.tinta2}; }
.pp-icono {
  width: 40px; height: 40px; flex-shrink: 0; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center;
}
.pp-progreso {
  position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: ${colores.agua};
  transform-origin: left center; animation: pp-progreso ${INTERVALO_MS}ms linear both;
}
@keyframes pp-progreso { from { transform: scaleX(0); } to { transform: scaleX(1); } }

.pp-pronto {
  display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px;
  background: ${colores.aguaSuave}; color: ${colores.aguaTexto}; font-family: ${fuentes.semi}; font-size: 13px;
}
.pp-punto { width: 8px; height: 8px; border-radius: 50%; background: ${colores.aguaTexto}; animation: pp-latir 1600ms ease-in-out infinite; }
@keyframes pp-latir { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }

.pp-entra { animation: pp-entra 520ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes pp-entra { from { opacity: 0; transform: translateX(14px); } to { opacity: 1; transform: none; } }
.pp-cita {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 34px; padding: 0 12px;
  border-radius: 10px; background: ${colores.aguaSuave}; border-left: 4px solid ${colores.aguaTexto};
}
.pp-libre {
  display: flex; align-items: center; min-height: 34px; padding: 0 12px; border-radius: 10px;
  border: 1px dashed ${colores.linea}; font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tenue};
}
.pp-aviso {
  position: absolute; top: -4px; right: 0; display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 14px 8px 8px; border-radius: 999px; background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea};
  font-family: ${fuentes.semi}; font-size: 13px; box-shadow: 0 14px 28px -14px rgba(${tonoSombra},0.7);
  animation: pp-aviso 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
@media (max-width: 640px) { .pp-aviso { position: static; align-self: flex-start; } }
@keyframes pp-aviso { from { opacity: 0; transform: translateY(-10px) scale(0.9); } to { opacity: 1; transform: none; } }
.pp-campana {
  width: 28px; height: 28px; border-radius: 50%; background: ${colores.aguaTexto}; display: inline-flex; align-items: center; justify-content: center;
  animation: pp-campana 900ms ease 1700ms both;
}
@keyframes pp-campana { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-16deg); } 40% { transform: rotate(13deg); } 60% { transform: rotate(-8deg); } 80% { transform: rotate(4deg); } }
.pp-fila { display: flex; align-items: center; gap: 10px; }
.pp-cae { transform-box: fill-box; transform-origin: 50% 100%; animation: pp-cae 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
@keyframes pp-cae { from { opacity: 0; transform: translateY(-14px) scale(0.6); } to { opacity: 1; transform: none; } }
.pp-avatar {
  width: 38px; height: 38px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  border: 3px solid ${colores.superficie}; margin-left: -6px;
  animation: pp-avatar 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.pp-avatar:first-child { margin-left: 0; }
@keyframes pp-avatar { from { opacity: 0; transform: scale(0.4); } to { opacity: 1; transform: none; } }
.pp-abierto {
  display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px;
  background: #D4EEDB; color: #1D6B3A; font-family: ${fuentes.semi}; font-size: 13px;
}
.pp-latido { width: 8px; height: 8px; border-radius: 50%; background: #1D6B3A; box-shadow: 0 0 0 0 rgba(29,107,58,0.5); animation: pp-latido 1600ms ease-out infinite; }
@keyframes pp-latido { 0% { box-shadow: 0 0 0 0 rgba(29,107,58,0.5); } 100% { box-shadow: 0 0 0 9px rgba(29,107,58,0); } }
.pp-ruta { stroke-dasharray: 1 2; animation: pp-ruta 900ms cubic-bezier(0.65, 0, 0.35, 1) both; }
@keyframes pp-ruta { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.pp-boton {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 12px;
  background: ${colores.agua}; color: ${colores.sobreAgua}; font-family: ${fuentes.semi}; font-size: 14px;
}
.pp-punto-ficha {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px;
  border-radius: 14px; border: 1px solid ${colores.linea};
}
.pp-visto {
  width: 24px; height: 24px; flex-shrink: 0; border-radius: 50%; background: #D4EEDB; display: inline-flex; align-items: center; justify-content: center;
  animation: pp-avatar 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

/* «Conocer más»: pastilla oscura con borde de luz que gira, un destello que la cruza de vez en cuando,
   el icono del área en su color vivo y una flecha que se relevea al pasar el ratón. */
@property --pp-angulo { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
.pp-mas {
  position: relative; isolation: isolate; overflow: hidden; align-self: flex-start; margin-top: auto;
  display: inline-flex; align-items: center; gap: 10px; min-height: 50px; padding: 0 6px 0 6px;
  border: 1.5px solid transparent; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.sobreAgua};
  background:
    linear-gradient(135deg, ${colores.rellenoHover}, ${colores.relleno} 60%) padding-box,
    conic-gradient(from var(--pp-angulo), var(--pp-vivo), transparent 25%, transparent 50%, var(--pp-vivo) 75%, transparent 90%, var(--pp-vivo)) border-box;
  box-shadow: 0 14px 30px -14px var(--pp-tono);
  animation: pp-mas-entra 560ms cubic-bezier(0.34, 1.56, 0.64, 1) both, pp-mas-girar 5s linear infinite;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease;
}
@keyframes pp-mas-entra { from { opacity: 0; transform: translateY(8px) scale(0.94); } to { opacity: 1; transform: none; } }
@keyframes pp-mas-girar { to { --pp-angulo: 360deg; } }
.pp-mas:hover { transform: translateY(-2px); box-shadow: 0 20px 36px -14px var(--pp-tono); }
.pp-mas:active { transform: scale(0.97); }
.pp-mas:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 3px; }
/* Destello diagonal que cruza el botón cada pocos segundos (y al pasar el ratón). */
.pp-mas-brillo {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, var(--pp-vivo) 45%, transparent) 50%, transparent 65%);
  transform: translateX(-120%); animation: pp-mas-destello 4.5s ease-in-out 1.2s infinite;
}
@keyframes pp-mas-destello { 0% { transform: translateX(-120%); } 30%, 100% { transform: translateX(120%); } }
.pp-mas-icono {
  width: 36px; height: 36px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: var(--pp-vivo); animation: pp-mas-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) 120ms both;
  transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes pp-mas-pop { from { transform: scale(0.4) rotate(-30deg); } to { transform: none; } }
.pp-mas:hover .pp-mas-icono { transform: rotate(-12deg) scale(1.08); }
.pp-mas-flecha {
  position: relative; overflow: hidden; width: 36px; height: 36px; flex-shrink: 0; margin-left: 4px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center; background: #FFFFFF;
}
.pp-mas-flecha > * { position: absolute; transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1); }
.pp-mas-flecha-2 { transform: translateX(-30px); }
.pp-mas:hover .pp-mas-flecha-1 { transform: translateX(30px); }
.pp-mas:hover .pp-mas-flecha-2 { transform: none; }
@media (prefers-reduced-motion: reduce) {
  .pp-mas, .pp-mas-icono, .pp-mas-brillo { animation: none !important; }
  .pp-mas-brillo { display: none; }
  .pp-mas, .pp-mas-icono, .pp-mas-flecha > * { transition: none !important; }
  .pp-mas:hover .pp-mas-flecha-1 { transform: none; }
  .pp-mas:hover .pp-mas-flecha-2 { transform: translateX(-30px); }
}

.pp-quieto *, .pp-quieto { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  .pp *, .pp { animation: none !important; transition: none !important; }
  .pp-progreso { display: none; }
}
`;
