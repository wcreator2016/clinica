import { router } from 'expo-router';
import { LogIn, LogOut, type LucideIcon } from 'lucide-react-native';
import {
  type CSSProperties,
  type FocusEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { colores, fuentes, lavadoDe, tonoSombra, sombrasWeb } from '@/tema/tokens';
import { iniciales } from '../directorio/portada';
import { MarcaSanu } from '@/componentes/marca-sanu';

export interface Destino {
  ruta: string;
  etiqueta: string;
  icono: LucideIcon;
  activoSi: (ruta: string) => boolean;
  /** Cuántas cosas sin leer hay en ese destino (se muestra un globo con el número). */
  insignia?: number;
}

// ---------------------------------------------------------------------------
// Movimiento: curvas y un pequeño motor de interpolación (sin dependencias).
// ---------------------------------------------------------------------------

type Curva = (t: number) => number;
const power2Out: Curva = (t) => 1 - (1 - t) * (1 - t);
const power3InOut: Curva = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const backOut =
  (s: number): Curva =>
  (t) =>
    1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const elasticOut = (amplitud: number, periodo: number): Curva => {
  const a = Math.max(1, amplitud);
  const fase = (periodo / (2 * Math.PI)) * Math.asin(1 / a);
  return (t) => (t === 0 || t === 1 ? t : a * Math.pow(2, -10 * t) * Math.sin(((t - fase) * (2 * Math.PI)) / periodo) + 1);
};

interface Paso {
  prop: keyof Estado;
  desde?: number;
  hasta: number;
  inicio: number;
  duracion: number;
  curva: Curva;
}

/** Centro del hueco (c), su profundidad (R) y su media altura (h), en px dentro del cuerpo. */
interface Estado {
  c: number;
  R: number;
  h: number;
}

const RADIO = 35;
const MARGEN_HUECO = 22;
const ALTO_BASE = RADIO + MARGEN_HUECO;

const reducido = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Silueta del cuerpo: una píldora con un hueco curvo en el borde derecho donde se apoya la bola
 * del destino activo. `x` es hasta dónde entra el hueco.
 */
function silueta(W: number, H: number, { c, R, h }: Estado) {
  const r = W / 2;
  const arriba = Math.max(r, c - h);
  const abajo = Math.min(H - r, c + h);
  const x = W - MARGEN_HUECO - R;
  let d = `M0,${r} A${r},${r} 0 0 1 ${W},${r}`;
  if (R > 0.5) {
    d += ` V${arriba} C${W},${arriba + (c - arriba) * 0.45} ${x},${c - R * 0.98} ${x},${c}`;
    d += ` C${x},${c + R * 0.98} ${W},${abajo - (abajo - c) * 0.45} ${W},${abajo}`;
  }
  return `${d} V${H - r} A${r},${r} 0 0 1 0,${H - r} Z`;
}

/** Mueve la bola y el hueco con la misma coreografía que la referencia (DESIGN.md, Layout). */
class MotorBola {
  readonly estado: Estado = { c: 0, R: 0, h: 0 };
  private pasos: Paso[] = [];
  private cuadro: number | null = null;
  private colocada = false;

  private dibujar: (e: Estado) => void = () => {};

  /** El componente lo conecta en un efecto: dibuja la silueta y coloca la bola. */
  conectar(dibujar: (e: Estado) => void) {
    this.dibujar = dibujar;
  }

  private bucle = () => {
    const ahora = performance.now();
    const e = this.estado;
    this.pasos = this.pasos.filter((p) => {
      const t = (ahora - p.inicio) / (p.duracion * 1000);
      if (t < 0) return true;
      if (p.desde === undefined) p.desde = e[p.prop];
      const k = Math.min(1, t);
      e[p.prop] = p.desde + (p.hasta - p.desde) * p.curva(k);
      return k < 1;
    });
    this.dibujar(e);
    this.cuadro = this.pasos.length > 0 ? requestAnimationFrame(this.bucle) : null;
  };

  private animar(nuevos: (Omit<Paso, 'inicio'> & { retraso?: number })[]) {
    const ahora = performance.now();
    for (const n of nuevos) this.pasos.push({ ...n, inicio: ahora + (n.retraso ?? 0) * 1000 });
    if (this.cuadro === null) this.cuadro = requestAnimationFrame(this.bucle);
  }

  detener() {
    if (this.cuadro !== null) cancelAnimationFrame(this.cuadro);
    this.cuadro = null;
    this.pasos = [];
  }

  /** `c` nulo: ningún destino activo, la bola se esconde. */
  mover(c: number | null, conMovimiento: boolean) {
    const e = this.estado;
    const quieto = !conMovimiento || reducido();
    this.pasos = [];
    if (c === null) {
      if (quieto) Object.assign(e, { R: 0, h: ALTO_BASE });
      else this.animar([{ prop: 'R', hasta: 0, duracion: 0.3, curva: power2Out }]);
      this.dibujar(e);
      return;
    }
    const nunca = !this.colocada;
    this.colocada = true;
    if (quieto) {
      Object.assign(e, { c, R: RADIO, h: ALTO_BASE });
      this.dibujar(e);
      return;
    }
    if (nunca || e.R < 0.5) {
      // Aparece: el hueco se abre y la bola crece con un pequeño rebote (tras la entrada de la barra).
      Object.assign(e, { c, R: 0, h: ALTO_BASE * 0.6 });
      const retraso = nunca ? 0.55 : 0.05;
      this.animar([
        { prop: 'R', hasta: RADIO, duracion: 0.9, curva: backOut(1.7), retraso },
        { prop: 'h', hasta: ALTO_BASE, duracion: 0.9, curva: backOut(1.7), retraso },
      ]);
      this.dibujar(e);
      return;
    }
    // Viaja: el hueco se estira con la velocidad y luego vuelve con un rebote elástico.
    const distancia = Math.abs(c - e.c);
    const estiron = Math.min(26, distancia * 0.18);
    const duracion = Math.min(0.75, 0.42 + distancia / 1400);
    this.animar([
      { prop: 'h', hasta: ALTO_BASE + estiron, duracion: 0.22, curva: power2Out },
      { prop: 'c', hasta: c, duracion, curva: power3InOut },
      { prop: 'h', hasta: ALTO_BASE, duracion: 0.6, curva: elasticOut(1, 0.55), retraso: duracion - 0.12 },
    ]);
  }
}

// ---------------------------------------------------------------------------
// Barra
// ---------------------------------------------------------------------------

/**
 * Barra lateral de la web (≥ 768 px): logo redondo, cuerpo con silueta y una bola que lleva el
 * icono de la sección activa y viaja entre destinos. Los nombres salen en una burbuja al pasar
 * el ratón o al enfocar con el teclado.
 */
export function BarraLateral({
  destinos,
  ruta,
  angosta,
  usuario,
  onEntrar,
  onSalir,
}: {
  destinos: Destino[];
  ruta: string;
  /** Por debajo de 1000 px: 72 px en vez de 80. */
  angosta: boolean;
  usuario: { id: string; nombre: string } | null;
  onEntrar: () => void;
  onSalir: () => void;
}) {
  const cuerpo = useRef<HTMLDivElement>(null);
  const lienzo = useRef<SVGSVGElement>(null);
  const trazo = useRef<SVGPathElement>(null);
  const bola = useRef<HTMLSpanElement>(null);
  const iconoBola = useRef<HTMLSpanElement>(null);
  const medidas = useRef({ W: 80, H: 600 });
  const [burbuja, setBurbuja] = useState<{ texto: string; x: number; y: number } | null>(null);
  const activo = destinos.find((d) => d.activoSi(ruta)) ?? null;
  const [iconoMostrado, setIconoMostrado] = useState<LucideIcon | null>(activo?.icono ?? null);

  const dibujar = useCallback((e: Estado) => {
    const { W, H } = medidas.current;
    trazo.current?.setAttribute('d', silueta(W, H, e));
    if (bola.current) bola.current.style.transform = `translateY(${e.c}px) scale(${Math.max(0.001, Math.min(1, e.R / RADIO))})`;
  }, []);
  const [motor] = useState(() => new MotorBola());
  useLayoutEffect(() => {
    motor.conectar(dibujar);
    return () => motor.detener();
  }, [motor, dibujar]);
  const mover = useCallback((c: number | null, animado: boolean) => motor.mover(c, animado), [motor]);

  const medir = useCallback(() => {
    const c = cuerpo.current;
    if (!c) return;
    medidas.current = { W: c.offsetWidth, H: c.offsetHeight };
    lienzo.current?.setAttribute('viewBox', `0 0 ${c.offsetWidth} ${c.offsetHeight}`);
  }, []);

  const centroActivo = useCallback(() => {
    const c = cuerpo.current;
    const item = c?.querySelector<HTMLElement>('[data-activo="si"]');
    if (!c || !item) return null;
    const a = item.getBoundingClientRect();
    return a.top - c.getBoundingClientRect().top + a.height / 2;
  }, []);

  // Al cambiar de sección: la bola viaja y su icono gira al llegar.
  const anterior = useRef<number | null>(null);
  useLayoutEffect(() => {
    medir();
    const c = centroActivo();
    mover(c, true);
    if (c !== null && anterior.current !== null && iconoBola.current && !reducido()) {
      iconoBola.current.animate(
        [{ transform: `rotate(${c > anterior.current ? -18 : 18}deg) scale(0.8)` }, { transform: 'rotate(0deg) scale(1)' }],
        { duration: 700, delay: 200, easing: 'cubic-bezier(0.34, 1.9, 0.5, 1)', fill: 'backwards' },
      );
    }
    anterior.current = c;
  }, [ruta, activo?.ruta, medir, centroActivo, mover]);

  // El icono de la bola cambia cuando cambia el destino activo (sin efecto: estado derivado).
  if (activo && activo.icono !== iconoMostrado) setIconoMostrado(activo.icono);

  // Si cambia el alto de la ventana, se recoloca sin animar.
  useEffect(() => {
    const c = cuerpo.current;
    if (!c) return;
    const observador = new ResizeObserver(() => {
      medir();
      mover(centroActivo(), false);
    });
    observador.observe(c);
    return () => observador.disconnect();
  }, [medir, mover, centroActivo]);

  const mostrar = (texto: string) => (e: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    if (e.type === 'pointerenter' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    setBurbuja({ texto, x: r.right + 14, y: r.top + r.height / 2 });
  };
  const ocultar = () => setBurbuja(null);
  const conBurbuja = (texto: string) => ({
    onPointerEnter: mostrar(texto),
    onPointerLeave: ocultar,
    onFocus: mostrar(texto),
    onBlur: ocultar,
  });

  const ir = (destino: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setBurbuja(null);
    router.push(destino as never);
  };

  const IconoBola = iconoMostrado;
  const ancho = angosta ? 72 : 80;
  return (
    <aside className="bl" aria-label="Barra lateral" style={{ '--bl-w': `${ancho}px` } as CSSProperties}>
      <style>{CSS_BARRA}</style>
      <a className="bl-logo" href="/buscar" aria-label="Sanu, ir al directorio" onClick={ir('/buscar')}>
        <MarcaSanu tamano={angosta ? 38 : 42} variante="clara" />
      </a>
      <div className="bl-cuerpo" ref={cuerpo}>
        <svg className="bl-silueta" ref={lienzo} aria-hidden preserveAspectRatio="none">
          <path ref={trazo} />
        </svg>
        <nav className="bl-nav" aria-label="Principal">
          {destinos.map((d, i) => {
            const Icono = d.icono;
            const es = d === activo;
            return (
              <a
                key={d.ruta}
                href={d.ruta}
                className="bl-item"
                data-activo={es ? 'si' : undefined}
                aria-current={es ? 'page' : undefined}
                aria-label={d.insignia ? `${d.etiqueta}, ${d.insignia} sin leer` : d.etiqueta}
                onClick={ir(d.ruta)}
                style={{ animationDelay: `${300 + i * 40}ms` }}
                {...conBurbuja(d.etiqueta)}>
                <Icono size={22} color="currentColor" strokeWidth={1.9} />
                {d.insignia && !es ? (
                  <span className="bl-insignia" aria-hidden>
                    {d.insignia > 9 ? '9+' : d.insignia}
                  </span>
                ) : null}
              </a>
            );
          })}
        </nav>
        <span className="bl-bola" ref={bola} aria-hidden>
          <span ref={iconoBola} style={{ display: 'grid' }}>
            {IconoBola ? <IconoBola size={23} color={colores.sobreAgua} strokeWidth={1.9} /> : null}
          </span>
        </span>
        <div className="bl-pie">
          {usuario ? (
            <>
              <a
                className="bl-yo"
                href="/perfil"
                aria-label={`${usuario.nombre}, tu perfil`}
                onClick={ir('/perfil')}
                {...conBurbuja(usuario.nombre)}>
                <span className="bl-av" style={{ background: lavadoDe(usuario.id) }}>
                  {iniciales(usuario.nombre)}
                </span>
              </a>
              <button
                type="button"
                className="bl-item bl-boton"
                aria-label="Cerrar sesión"
                onClick={onSalir}
                {...conBurbuja('Cerrar sesión')}>
                <LogOut size={22} color="currentColor" strokeWidth={1.9} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="bl-item bl-boton"
              aria-label="Iniciar sesión"
              onClick={onEntrar}
              {...conBurbuja('Iniciar sesión')}>
              <LogIn size={22} color="currentColor" strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>
      {burbuja ? (
        <span key={burbuja.texto} className="bl-burbuja" role="tooltip" style={{ left: burbuja.x, top: burbuja.y }}>
          {burbuja.texto}
        </span>
      ) : null}
    </aside>
  );
}

const CSS_BARRA = `
.bl { position: relative; height: 100%; width: var(--bl-w); display: flex; flex-direction: column; gap: 14px; }
.bl-logo {
  width: var(--bl-w); height: var(--bl-w); flex: 0 0 auto; border-radius: 50%; display: grid; place-items: center;
  background: ${colores.superficie}; box-shadow: 0 0 0 1px ${colores.linea}, ${sombrasWeb.tarjeta};
  animation: bl-logo 700ms cubic-bezier(0.34, 2.2, 0.5, 1) both;
}
.bl-logo:focus-visible, .bl-item:focus-visible, .bl-yo:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.bl-cuerpo {
  position: relative; flex: 1 1 0%; min-height: 0; display: flex; flex-direction: column; align-items: center; padding: 20px 0 22px;
  animation: bl-cuerpo 750ms cubic-bezier(0.16, 1, 0.3, 1) 80ms both;
}
.bl-silueta { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.bl-silueta path { fill: ${colores.superficie}; stroke: ${colores.linea}; stroke-width: 1; filter: drop-shadow(0 18px 24px rgba(${tonoSombra}, 0.14)); }
.bl-nav { position: relative; z-index: 1; flex: 1 1 0%; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; padding: 10px 0; }
.bl-item {
  position: relative; z-index: 1; width: 52px; height: clamp(42px, 6.2vh, 60px); max-height: 56px; border-radius: 16px;
  display: grid; place-items: center; color: ${colores.tenue}; background: transparent; border: 0; padding: 0; cursor: pointer;
  transition: color 180ms ease, background-color 180ms ease; animation: bl-aparecer 450ms ease-out both;
}
.bl-insignia {
  position: absolute; top: 4px; right: 2px; min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box;
  border-radius: 999px; background: ${colores.agua}; color: ${colores.sobreAgua}; border: 2px solid ${colores.superficie};
  font-family: ${fuentes.negrita}; font-size: 10px; line-height: 14px; text-align: center;
}
.bl-item:hover { color: ${colores.aguaTexto}; background: ${colores.aguaSuave}; }
.bl-item[aria-current="page"], .bl-item[aria-current="page"]:hover { background: transparent; }
.bl-item[aria-current="page"] svg { opacity: 0; }
.bl-boton { height: 48px; flex: 0 0 auto; }
.bl-bola {
  position: absolute; z-index: 2; top: 0; left: calc(100% - 48px); margin-top: -26px; width: 52px; height: 52px; border-radius: 50%;
  display: grid; place-items: center; pointer-events: none; background: ${colores.agua}; transform-origin: center;
  box-shadow: 0 10px 22px -10px color-mix(in srgb, ${colores.agua} 80%, transparent);
}
.bl-pie { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.bl-yo { border-radius: 50%; animation: bl-aparecer 450ms ease-out 600ms both; }
.bl-av {
  width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; overflow: hidden;
  font-family: ${fuentes.negrita}; font-size: 14px; color: ${colores.tinta};
  box-shadow: 0 0 0 2px ${colores.superficie}, 0 0 0 4px ${colores.aguaBorde};
}
.bl-burbuja {
  position: fixed; z-index: 90; transform: translateY(-50%); pointer-events: none; white-space: pre;
  padding: 6px 10px; border-radius: 8px; background: ${colores.tinta}; color: #fff;
  font-family: ${fuentes.semi}; font-size: 14px; box-shadow: 0 1px 2px rgba(${tonoSombra},0.05), 0 14px 30px -20px rgba(${tonoSombra},0.32);
  animation: bl-burbuja 250ms cubic-bezier(0.215, 0.61, 0.355, 1) both;
}
@keyframes bl-logo { from { opacity: 0; transform: scale(0.4); } to { opacity: 1; transform: none; } }
@keyframes bl-cuerpo { from { opacity: 0; transform: translateX(-40px); } to { opacity: 1; transform: none; } }
@keyframes bl-aparecer { from { opacity: 0; } to { opacity: 1; } }
@keyframes bl-burbuja { from { opacity: 0; transform: translate(-4px, -50%); } to { opacity: 1; transform: translateY(-50%); } }
@media (prefers-reduced-motion: reduce) {
  .bl-logo, .bl-cuerpo, .bl-item, .bl-yo, .bl-burbuja { animation: none; }
  .bl-item { transition: none; }
}
@media (max-height: 640px) {
  .bl-logo { display: none; }
  .bl-cuerpo { padding: 12px 0; }
}
`;
