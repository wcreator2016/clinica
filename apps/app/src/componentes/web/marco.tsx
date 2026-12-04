import { router, usePathname } from 'expo-router';
import {
  Bell,
  CalendarDays,
  CalendarPlus,
  LogIn,
  LogOut,
  type LucideIcon,
  Map,
  Plus,
  Stethoscope,
  UserRound,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { rutaActual } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios, sombras } from '@/tema/tokens';
import { Boton, Texto } from '../base';
import { Iniciales } from '../tarjeta-medico';

const destinos: { ruta: string; etiqueta: string; icono: LucideIcon; activoSi: (p: string) => boolean }[] = [
  {
    ruta: '/buscar',
    etiqueta: 'Directorio',
    icono: Stethoscope,
    activoSi: (p) => p.startsWith('/buscar') || p.startsWith('/medico') || p.startsWith('/clinica') || p.startsWith('/lugar'),
  },
  { ruta: '/mapa', etiqueta: 'Mapa', icono: Map, activoSi: (p) => p.startsWith('/mapa') },
  { ruta: '/citas', etiqueta: 'Mis citas', icono: CalendarDays, activoSi: (p) => p.startsWith('/citas') },
  { ruta: '/avisos', etiqueta: 'Avisos', icono: Bell, activoSi: (p) => p.startsWith('/avisos') },
  { ruta: '/perfil', etiqueta: 'Perfil', icono: UserRound, activoSi: (p) => p.startsWith('/perfil') },
];

const fechaLarga = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Por debajo de este ancho, la web usa barra inferior como el móvil. */
const ESTRECHO = 768;

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Botón de la barra lateral con su nombre visible al pasar el ratón (DESIGN.md, Layout). */
function BotonLateral({
  icono: Icono,
  etiqueta,
  activo,
  onPress,
}: {
  icono: LucideIcon;
  etiqueta: string;
  activo?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={etiqueta}
      accessibilityState={{ selected: activo }}
      style={({ hovered }) => [
        estilos.botonLateral,
        activo && { backgroundColor: colores.agua },
        !activo && hovered && { backgroundColor: 'rgba(255,255,255,0.1)' },
      ]}>
      {({ hovered }) => (
        <>
          <Icono size={21} color={activo ? colores.tinta : colores.sobreTintaSuave} strokeWidth={1.9} />
          {hovered ? (
            <View style={estilos.burbuja} pointerEvents="none">
              <Texto variante="etiqueta" color={colores.sobreTinta}>
                {etiqueta}
              </Texto>
            </View>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

/** Marco de la app web: barra lateral estrecha, cabecera con fecha y acción principal. */
export function MarcoWeb({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { usuario, token, cerrar } = useSesion();
  const entrar = () => router.push({ pathname: '/entrar', params: { volver: rutaActual(ruta) } });
  const { width } = useWindowDimensions();

  // En el navegador del teléfono, la barra lateral se come el ancho: barra inferior.
  if (width < ESTRECHO) {
    return (
      <View style={[estilos.marco, { flexDirection: 'column' }]}>
        <View style={{ flex: 1 }}>{children}</View>
        <View style={estilos.barraInferior} accessibilityRole="tablist">
          {destinos.map((d) => {
            const activo = d.activoSi(ruta);
            const Icono = d.icono;
            return (
              <Pressable
                key={d.ruta}
                onPress={() => router.push(d.ruta as never)}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                style={[estilos.botonInferior, activo && { backgroundColor: colores.aguaSuave }]}>
                <Icono size={21} color={activo ? colores.tinta : colores.tenue} strokeWidth={1.9} />
                <Texto variante="etiqueta" color={activo ? colores.tinta : colores.tenue} style={{ fontSize: 12 }}>
                  {d.etiqueta === 'Directorio' ? 'Inicio' : d.etiqueta}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={estilos.marco}>
      <View style={estilos.lateral}>
        <Pressable
          onPress={() => router.push('/buscar')}
          accessibilityRole="link"
          accessibilityLabel="Clinic, ir al directorio"
          style={estilos.logo}>
          <Plus size={28} color={colores.agua} strokeWidth={3} />
        </Pressable>
        <View style={estilos.barra}>
          <View style={{ gap: espacios.sm }}>
            {destinos.map((d) => (
              <BotonLateral
                key={d.ruta}
                icono={d.icono}
                etiqueta={d.etiqueta}
                activo={d.activoSi(ruta)}
                onPress={() => router.push(d.ruta as never)}
              />
            ))}
          </View>
          <View style={{ gap: espacios.sm, alignItems: 'center' }}>
            {usuario ? (
              <Pressable onPress={() => router.push('/perfil')} accessibilityRole="link" accessibilityLabel="Tu perfil">
                <Iniciales nombre={usuario.nombre} id={usuario.id} tamano={44} />
              </Pressable>
            ) : null}
            {token ? (
              <BotonLateral
                icono={LogOut}
                etiqueta="Cerrar sesión"
                onPress={() => void cerrar().then(() => router.replace('/'))}
              />
            ) : (
              <BotonLateral icono={LogIn} etiqueta="Iniciar sesión" onPress={entrar} />
            )}
          </View>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <View style={estilos.cabecera}>
          <View style={estilos.cabeceraInterior}>
          <View style={estilos.fecha}>
            <View style={estilos.punto} />
            <Texto variante="cuerpoSm" color={colores.tinta2}>
              {mayuscula(fechaLarga.format(new Date()))}
            </Texto>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacios.sm }}>
            {!token ? <Boton titulo="Iniciar sesión" variante="secundario" compacto onPress={entrar} /> : null}
            <Boton titulo="Reservar cita" icono={CalendarPlus} compacto onPress={() => router.push('/buscar')} />
          </View>
          </View>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
}

/** Página de la web: desplazamiento propio y columna de hasta 1200 px. */
export function PaginaWeb({ children, ancho = 1200 }: { children: ReactNode; ancho?: number }) {
  const { width } = useWindowDimensions();
  const estrecho = width < ESTRECHO;
  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: estrecho ? espacios.md : espacios.xl,
        paddingTop: estrecho ? espacios.md : 0,
        paddingBottom: espacios.xxl,
      }}>
      <View style={{ width: '100%', maxWidth: ancho, alignSelf: 'center', gap: espacios.lg }}>{children}</View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  marco: { flex: 1, flexDirection: 'row', backgroundColor: colores.fondo, minHeight: '100%' as never },
  // Por encima del contenido: si no, la página tapa la burbuja con el nombre de cada botón.
  lateral: { width: 104, alignItems: 'center', paddingVertical: espacios.md, gap: espacios.md, zIndex: 20 },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
    ...sombras.tarjeta,
  },
  barra: {
    flex: 1,
    width: 64,
    borderRadius: 32,
    backgroundColor: colores.tinta,
    paddingVertical: espacios.lg,
    alignItems: 'center',
    justifyContent: 'space-between',
    ...sombras.tarjeta,
  },
  botonLateral: {
    width: 48,
    height: 48,
    borderRadius: radios.completo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  burbuja: {
    position: 'absolute',
    left: 58,
    backgroundColor: colores.tinta,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radios.sm,
    zIndex: 10,
    width: 'max-content' as never,
  },
  cabecera: { minHeight: 76, paddingHorizontal: espacios.xl, justifyContent: 'center' },
  cabeceraInterior: {
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fecha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barraInferior: {
    flexDirection: 'row',
    backgroundColor: colores.superficie,
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  botonInferior: { flex: 1, minHeight: 52, borderRadius: radios.md, alignItems: 'center', justifyContent: 'center', gap: 2 },
  punto: { width: 9, height: 9, borderRadius: 5, backgroundColor: colores.agua },
});
