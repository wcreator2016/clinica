import { Check, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { Texto } from '@/componentes/base';
import { fechaLarga, sumarDias } from '@/datos/calendario';
import { horaLegible } from '@/datos/horarios';
import { crearEstilos } from '@/tema/estilos';
import { fondoActivo, bordeVidrio, colores, fuentes, radios, sobreRelleno } from '@/tema/tokens';

/** Piezas grandes para los formularios de la app: elegir, marcar, y mover un día o una hora sin escribir. */

/** Opciones cortas de las que se elige una. */
export function Fichas<T extends string | number>({
  etiqueta,
  opciones,
  elegida,
  onElegir,
}: {
  etiqueta: string;
  opciones: { valor: T; texto: string }[];
  elegida: T | null;
  onElegir: (valor: T) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
        {etiqueta}
      </Texto>
      <View style={estilos.fichas} accessibilityRole="radiogroup" accessibilityLabel={etiqueta}>
        {opciones.map((o) => {
          const activa = o.valor === elegida;
          return (
            <Pressable
              key={o.valor}
              onPress={() => onElegir(o.valor)}
              accessibilityRole="radio"
              accessibilityLabel={o.texto}
              accessibilityState={{ checked: activa }}
              style={({ pressed }) => [estilos.ficha, activa && estilos.fichaActiva, pressed && { opacity: 0.8 }]}>
              <Texto variante="cuerpo" color={activa ? sobreRelleno : colores.tinta}>
                {o.texto}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Casilla con su texto; se toca entera. */
export function Casilla({ marcada, onCambiar, children }: { marcada: boolean; onCambiar: (v: boolean) => void; children: string }) {
  return (
    <Pressable
      onPress={() => onCambiar(!marcada)}
      accessibilityRole="checkbox"
      accessibilityLabel={children}
      accessibilityState={{ checked: marcada }}
      style={estilos.acepta}>
      <View style={[estilos.casilla, marcada && { backgroundColor: fondoActivo, borderColor: fondoActivo }]}>
        {marcada ? <Check size={24} color={sobreRelleno} strokeWidth={3} /> : null}
      </View>
      <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
        {children}
      </Texto>
    </Pressable>
  );
}

export function TextoError({ children }: { children: ReactNode }) {
  return children ? (
    <Texto variante="cuerpo" color={colores.error} accessibilityRole="alert">
      {children}
    </Texto>
  ) : null;
}

/** Botón redondo. Con `repetir`, al dejarlo pulsado sigue avanzando solo. */
export function BotonPaso({
  icono: Icono,
  etiqueta,
  onPress,
  desactivado = false,
  repetir = false,
}: {
  icono: typeof Plus;
  etiqueta: string;
  onPress: () => void;
  desactivado?: boolean;
  repetir?: boolean;
}) {
  const accion = useRef(onPress);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    accion.current = onPress;
  });
  const parar = () => {
    if (reloj.current) clearInterval(reloj.current);
    reloj.current = null;
  };
  useEffect(() => parar, []);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: desactivado }}
      disabled={desactivado}
      onPress={onPress}
      onLongPress={
        repetir
          ? () => {
              parar();
              reloj.current = setInterval(() => accion.current(), 160);
            }
          : undefined
      }
      onPressOut={parar}
      style={({ pressed }) => [estilos.paso, pressed && { backgroundColor: colores.linea }, desactivado && { opacity: 0.35 }]}>
      <Icono size={30} color={colores.tinta} strokeWidth={2.4} />
    </Pressable>
  );
}

const PASO = 15;
const aMinutos = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const aHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Una hora («08:00») que se mueve de 15 en 15 minutos con «−» y «+». */
export function SelectorHora({ etiqueta, valor, onCambio }: { etiqueta: string; valor: string; onCambio: (v: string) => void }) {
  const mover = (d: number) => onCambio(aHora(Math.min(24 * 60 - PASO, Math.max(0, aMinutos(valor) + d))));
  return (
    <View style={{ gap: 6 }}>
      <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
        {etiqueta}
      </Texto>
      <View style={estilos.fila}>
        <BotonPaso repetir icono={Minus} etiqueta={`${etiqueta}: 15 minutos antes`} onPress={() => mover(-PASO)} />
        <Texto variante="encabezado" style={estilos.valor} accessibilityLiveRegion="polite" accessibilityLabel={`${etiqueta} ${horaLegible(valor)}`}>
          {horaLegible(valor)}
        </Texto>
        <BotonPaso repetir icono={Plus} etiqueta={`${etiqueta}: 15 minutos después`} onPress={() => mover(PASO)} />
      </View>
    </View>
  );
}

/** Un día (AAAA-MM-DD) que se mueve con flechas, entre dos fechas. */
export function SelectorDia({
  etiqueta,
  valor,
  desde,
  hasta,
  onCambio,
}: {
  etiqueta: string;
  valor: string;
  desde: string;
  hasta: string;
  onCambio: (v: string) => void;
}) {
  const mover = (n: number) => {
    const nuevo = sumarDias(valor, n);
    if (nuevo >= desde && nuevo <= hasta) onCambio(nuevo);
  };
  return (
    <View style={{ gap: 6 }}>
      <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
        {etiqueta}
      </Texto>
      <View style={estilos.fila}>
        <BotonPaso repetir icono={ChevronLeft} etiqueta="Día anterior" desactivado={valor <= desde} onPress={() => mover(-1)} />
        <Texto variante="encabezado" style={estilos.valor} accessibilityLiveRegion="polite">
          {fechaLarga(valor)}
        </Texto>
        <BotonPaso repetir icono={ChevronRight} etiqueta="Día siguiente" desactivado={valor >= hasta} onPress={() => mover(1)} />
      </View>
    </View>
  );
}

const estilos = crearEstilos(() => ({
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha: {
    minHeight: 58,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: radios.completo,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
  },
  fichaActiva: { backgroundColor: fondoActivo, borderColor: fondoActivo },
  acepta: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', minHeight: 56, paddingVertical: 6 },
  casilla: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colores.lineaFuerte,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paso: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  valor: { flex: 1, textAlign: 'center' },
}));
