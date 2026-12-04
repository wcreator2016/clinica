import {
  FlaskConical,
  Hospital,
  type LucideIcon,
  MapPin,
  Pill,
  Stethoscope,
} from "lucide-react-native";
import { type KeyboardEvent, useRef } from "react";
import type { Vista } from "@/datos/directorio";
import { colores, fuentes, lavados } from "@/tema/tokens";

const opciones: {
  id: Vista;
  titulo: string;
  texto: string;
  icono: LucideIcon;
  lavado: number;
  encabezado: string;
}[] = [
  {
    id: "medicos",
    titulo: "Médicos",
    texto: "Especialistas y consultas",
    icono: Stethoscope,
    lavado: 0,
    encabezado: "Encuentra a tu médico",
  },
  {
    id: "clinicas",
    titulo: "Clínicas",
    texto: "Centros y sus sedes",
    icono: Hospital,
    lavado: 3,
    encabezado: "Clínicas y centros médicos",
  },
  {
    id: "farmacias",
    titulo: "Farmacias",
    texto: "Horarios y cómo llegar",
    icono: Pill,
    lavado: 1,
    encabezado: "Farmacias cerca de ti",
  },
  {
    id: "laboratorios",
    titulo: "Laboratorios",
    texto: "Análisis y pruebas",
    icono: FlaskConical,
    lavado: 2,
    encabezado: "Laboratorios clínicos",
  },
];

/**
 * Cabecera del directorio (solo web): título según lo que se busca, el resumen con cifras reales y
 * cuatro botones grandes para cambiar entre médicos, clínicas, farmacias y laboratorios.
 */
export function CabeceraDirectorio({
  vista,
  resumen,
  estrecho,
  cuatroColumnas,
  onVista,
}: {
  vista: Vista;
  resumen: string;
  estrecho: boolean;
  /** Los cuatro botones en una fila; si no, en dos filas de dos. */
  cuatroColumnas: boolean;
  onVista: (v: Vista) => void;
}) {
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const actual = opciones.find((o) => o.id === vista) ?? opciones[0];

  // Flechas, Inicio y Fin mueven entre las pestañas (patrón de pestañas de WAI-ARIA).
  const teclas = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const destino =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (i + 1) % opciones.length
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? (i - 1 + opciones.length) % opciones.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? opciones.length - 1
              : null;
    if (destino === null) return;
    e.preventDefault();
    onVista(opciones[destino].id);
    botones.current[destino]?.focus();
  };

  return (
    <header
      className="cd"
      style={{
        borderRadius: estrecho ? 24 : 32,
        padding: estrecho ? "26px 16px 16px" : "40px 36px 28px",
      }}
    >
      <style>{CSS_CABECERA}</style>
      {/* Decoración: pines que laten sobre una cuadrícula de calles. Solo cuando hay sitio a la derecha del título. */}
      {cuatroColumnas ? (
        <svg
          aria-hidden
          className="cd-mapa"
          viewBox="0 0 400 220"
          preserveAspectRatio="xMaxYMid slice"
        >
          <g stroke="rgba(255,255,255,0.07)" strokeWidth={10} fill="none">
            <path d="M0 70 H400 M0 160 H400 M120 0 V220 M260 0 V220 M340 0 V220" />
          </g>
          <path
            className="cd-ruta"
            d="M60 160 H120 V70 H260 V40"
            pathLength={1}
            fill="none"
            stroke={colores.agua}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {[
            [260, 40, 0],
            [340, 120, 1],
            [190, 160, 2],
            [60, 160, 3],
          ].map(([x, y, i]) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <circle
                className="cd-pulso"
                r={16}
                fill={colores.agua}
                fillOpacity={0.25}
                style={{ animationDelay: `${i * 0.6}s` }}
              />
              <circle
                r={6}
                fill={lavados[i]}
                stroke={colores.tinta}
                strokeWidth={2}
              />
            </g>
          ))}
        </svg>
      ) : null}

      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          maxWidth: 640,
        }}
      >
        <span className="cd-etiqueta">
          <MapPin size={14} color={colores.agua} strokeWidth={2.4} />
          Directorio abierto · sin cuenta
        </span>
        <h1
          key={vista}
          className="cd-titulo"
          style={{ fontSize: estrecho ? 34 : 48 }}
        >
          {actual.encabezado}
        </h1>
        <p className="cd-resumen" aria-live="polite">
          {resumen || " "}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Qué buscas"
        className="cd-opciones"
        style={{
          gridTemplateColumns: `repeat(${cuatroColumnas ? 4 : 2}, minmax(0, 1fr))`,
          marginTop: estrecho ? 20 : 28,
        }}
      >
        {opciones.map((o, i) => {
          const activo = o.id === vista;
          const Icono = o.icono;
          return (
            <button
              key={o.id}
              ref={(el) => {
                botones.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activo}
              tabIndex={activo ? 0 : -1}
              className={activo ? "cd-opcion cd-activa" : "cd-opcion"}
              onClick={() => onVista(o.id)}
              onKeyDown={(e) => teclas(e, i)}
            >
              <span
                className="cd-icono"
                style={{ background: lavados[o.lavado] }}
              >
                <Icono
                  size={estrecho ? 20 : 24}
                  color={colores.tinta}
                  strokeWidth={2}
                />
              </span>
              <span
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                  minWidth: 0,
                }}
              >
                <span
                  className="cd-nombre"
                  style={{ fontSize: estrecho ? 16 : 19 }}
                >
                  {o.titulo}
                </span>
                {!estrecho ? <span className="cd-texto">{o.texto}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
    </header>
  );
}

const CSS_CABECERA = `
.cd {
  position: relative; overflow: hidden; isolation: isolate;
  background:
    radial-gradient(70% 120% at 100% 0%, color-mix(in srgb, ${colores.agua} 35%, transparent) 0%, transparent 60%),
    linear-gradient(135deg, ${colores.tinta} 0%, ${colores.tintaHover} 100%);
  box-shadow: 0 30px 60px -36px rgba(14, 42, 71, 0.7);
}
.cd-mapa { position: absolute; z-index: -1; top: 0; right: 0; height: 100%; width: min(55%, 520px); opacity: 0.9;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 40%); mask-image: linear-gradient(90deg, transparent, #000 40%); }
.cd-ruta { stroke-dasharray: 1 2; stroke-dashoffset: 1; animation: cd-ruta 1.6s cubic-bezier(0.65, 0, 0.35, 1) 0.3s forwards; }
@keyframes cd-ruta { to { stroke-dashoffset: 0; } }
.cd-pulso { transform-box: fill-box; transform-origin: center; animation: cd-pulso 2.4s ease-out infinite; }
@keyframes cd-pulso { 0% { transform: scale(0.4); opacity: 1; } 100% { transform: scale(1.8); opacity: 0; } }
.cd-etiqueta {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px;
  background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.14);
  color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 13px;
}
.cd-titulo {
  margin: 0; font-family: ${fuentes.negrita}; font-weight: normal; line-height: 1.04; letter-spacing: -1px; color: ${colores.sobreTinta};
  animation: cd-entrar 420ms cubic-bezier(0.22, 1, 0.36, 1) both; text-wrap: balance;
}
@keyframes cd-entrar { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.cd-resumen { margin: 0; min-height: 22px; font-family: ${fuentes.media}; font-size: 16px; color: ${colores.sobreTintaSuave}; }
.cd-opciones { position: relative; display: grid; gap: 12px; }
.cd-opcion {
  position: relative; display: flex; align-items: center; gap: 14px; min-height: 76px; padding: 14px; border-radius: 20px;
  text-align: left; cursor: pointer; font: inherit;
  background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.14);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), background-color 220ms ease, border-color 220ms ease, box-shadow 220ms ease;
}
.cd-opcion:hover { transform: translateY(-3px); background: rgba(255,255,255,0.13); border-color: rgba(255,255,255,0.26); }
.cd-opcion:active { transform: scale(0.98); }
.cd-opcion:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 3px; }
.cd-activa, .cd-activa:hover { background: ${colores.superficie}; border-color: ${colores.superficie}; box-shadow: 0 18px 36px -18px rgba(0,0,0,0.55); }
.cd-activa::after {
  content: ''; position: absolute; left: 18px; right: 18px; bottom: -1px; height: 4px; border-radius: 4px 4px 0 0; background: ${colores.agua};
}
.cd-icono { width: 48px; height: 48px; flex-shrink: 0; border-radius: 15px; display: inline-flex; align-items: center; justify-content: center;
  transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1); }
.cd-opcion:hover .cd-icono { transform: rotate(-6deg) scale(1.06); }
.cd-nombre { font-family: ${fuentes.negrita}; color: ${colores.sobreTinta}; }
.cd-texto { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.sobreTintaSuave}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cd-activa .cd-nombre { color: ${colores.tinta}; }
.cd-activa .cd-texto { color: ${colores.tenue}; }
@media (max-width: 640px) { .cd-opcion { min-height: 64px; padding: 10px; gap: 10px; border-radius: 16px; } .cd-icono { width: 40px; height: 40px; border-radius: 12px; } }
@media (prefers-reduced-motion: reduce) {
  .cd *, .cd { animation: none !important; transition: none !important; }
  .cd-ruta { stroke-dashoffset: 0; }
}
`;
