import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Texto } from '@/componentes/base';
import { Pildora, usePildora } from '@/componentes/pildora';
import { crearEstilos } from '@/tema/estilos';
import { vibrar } from '@/tema/movimiento';
import { bordeVidrio, colores, fuentes, sobreRelleno } from '@/tema/tokens';

export interface OpcionSegmento<T extends string> {
  id: T;
  texto: string;
  /** Para el lector de pantalla, si el texto no basta. */
  etiqueta?: string;
  icono?: LucideIcon;
  /** Cosas sin leer o por responder. */
  cuenta?: number;
}

/** Selector de dos a cuatro opciones con la píldora que se desliza. Con cuatro, en dos filas. */
export function Segmento<T extends string>({
  opciones,
  activa,
  onCambio,
  papel = 'tab',
}: {
  opciones: readonly OpcionSegmento<T>[];
  activa: T;
  onCambio: (id: T) => void;
  papel?: 'tab' | 'radio';
}) {
  const pildora = usePildora(activa);
  return (
    <View style={estilos.caja}>
      <View style={estilos.fila} accessibilityRole={papel === 'tab' ? 'tablist' : 'radiogroup'}>
        <Pildora estilo={pildora.estilo} radio={25} />
        {opciones.map(({ id, texto, etiqueta, icono: Icono, cuenta }) => {
          const puesta = id === activa;
          const color = puesta ? colores.sobreTinta : colores.tinta;
          return (
            <Pressable
              key={id}
              accessibilityRole={papel}
              accessibilityState={papel === 'tab' ? { selected: puesta } : { checked: puesta }}
              accessibilityLabel={etiqueta ?? texto}
              onLayout={(e) => pildora.medir(id, e.nativeEvent.layout)}
              onPress={() => {
                if (puesta) return;
                vibrar('seleccion');
                pildora.hacia(id);
                onCambio(id);
              }}
              style={[estilos.opcion, opciones.length === 4 && { flexBasis: '48%' }, opciones.length === 2 && { flexBasis: 0 }]}>
              {Icono ? <Icono size={22} color={color} strokeWidth={2.1} /> : null}
              <Texto numberOfLines={1} adjustsFontSizeToFit color={color} style={{ fontFamily: fuentes.semi, flexShrink: 1 }}>
                {texto}
              </Texto>
              {cuenta ? <Cuenta n={cuenta} invertida={puesta} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Número de cosas sin leer. */
export function Cuenta({ n, invertida = false }: { n: number; /** Sobre un fondo de color. */ invertida?: boolean }) {
  return (
    <View style={[estilos.cuenta, invertida && { backgroundColor: colores.sobreTinta }]}>
      <Texto style={{ fontFamily: fuentes.negrita, fontSize: 16, lineHeight: 20, color: invertida ? colores.tinta : sobreRelleno }}>{n > 99 ? '99+' : n}</Texto>
    </View>
  );
}

const estilos = crearEstilos(() => ({
  caja: { padding: 5, borderRadius: 31, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  fila: { flexDirection: 'row', flexWrap: 'wrap' },
  opcion: { flexGrow: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10, borderRadius: 25 },
  cuenta: { minWidth: 28, height: 28, paddingHorizontal: 6, borderRadius: 14, backgroundColor: colores.relleno, alignItems: 'center', justifyContent: 'center' },
}));
