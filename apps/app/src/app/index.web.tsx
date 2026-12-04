import { router } from 'expo-router';
import {
  Building2,
  CalendarCheck,
  CircleCheck,
  FlaskConical,
  type LucideIcon,
  Navigation,
  Pill,
  Plus,
  Search,
  Smartphone,
  Stethoscope,
  Zap,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Boton, Texto } from '@/componentes/base';
import { BannerPortada } from '@/componentes/web/banner-portada';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, fuentes, radios, sombras } from '@/tema/tokens';

type Seccion = 'como' | 'profesionales' | 'app';

const pasos: { icono: LucideIcon; titulo: string; texto: string }[] = [
  {
    icono: Search,
    titulo: 'Busca',
    texto: 'Por especialidad, por nombre o por ciudad. Ves médicos, clínicas, farmacias y laboratorios.',
  },
  {
    icono: CalendarCheck,
    titulo: 'Reserva',
    texto: 'Eliges la hora libre que te conviene. Algunas se confirman al instante y otras las confirma el médico.',
  },
  {
    icono: Navigation,
    titulo: 'Llega',
    texto: 'Recibes el aviso de confirmación y la ruta hasta el consultorio desde donde estés.',
  },
];

const profesionales: { icono: LucideIcon; titulo: string; texto: string }[] = [
  { icono: Stethoscope, titulo: 'Soy médico', texto: 'Tu agenda, tus horarios y las solicitudes de tus pacientes en un solo lugar.' },
  { icono: Building2, titulo: 'Soy clínica', texto: 'Tus sedes, tus médicos y tus servicios en el directorio.' },
  { icono: Pill, titulo: 'Soy farmacia', texto: 'Tu dirección, tu horario y la ruta para que te encuentren.' },
  { icono: FlaskConical, titulo: 'Soy laboratorio', texto: 'Tu ficha con horario, contacto y cómo llegar.' },
];

/** Página pública de presentación (web). El sistema está detrás del inicio de sesión. */
export default function Presentacion() {
  const { width } = useWindowDimensions();
  const { token } = useSesion();

  const estrecho = width < 768;
  const columnas = width >= 980;
  const margen = estrecho ? espacios.md : espacios.xl;

  const reducido = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ir = (s: Seccion) =>
    document.getElementById(s)?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }}>
      {/* Menú superior */}
      <View style={[estilos.menu, { paddingHorizontal: margen }]}>
        <View style={estilos.columna}>
          <View style={estilos.filaMenu}>
            <View style={estilos.marca}>
              <View style={estilos.logo}>
                <Plus size={20} color={colores.agua} strokeWidth={3} />
              </View>
              <Texto variante="subtitulo">Clinic</Texto>
            </View>
            {!estrecho ? (
              <View style={estilos.enlaces}>
                <EnlaceMenu onPress={() => ir('como')}>Cómo funciona</EnlaceMenu>
                <EnlaceMenu onPress={() => ir('profesionales')}>Para profesionales</EnlaceMenu>
                <EnlaceMenu onPress={() => ir('app')}>Descargar app</EnlaceMenu>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: espacios.sm }}>
              {token ? (
                <Boton titulo="Ir a mi cuenta" compacto onPress={() => router.push('/buscar')} />
              ) : (
                <>
                  {!estrecho ? (
                    <Boton titulo="Iniciar sesión" variante="secundario" compacto onPress={() => router.push('/entrar')} />
                  ) : null}
                  <Boton
                    titulo={estrecho ? 'Entrar' : 'Crear cuenta'}
                    compacto
                    onPress={() => router.push(estrecho ? '/entrar' : { pathname: '/entrar', params: { modo: 'crear' } })}
                  />
                </>
              )}
            </View>
          </View>
        </View>
      </View>

      {/* Banner principal */}
      <View style={{ paddingHorizontal: estrecho ? espacios.sm : margen, paddingTop: estrecho ? espacios.sm : espacios.md }}>
        <View style={estilos.columna}>
          <BannerPortada estrecho={estrecho} conSesion={Boolean(token)} onProfesionales={() => ir('profesionales')} />
        </View>
      </View>

      {/* Reserva en un vistazo */}
      <View style={{ paddingHorizontal: margen, paddingTop: estrecho ? 56 : 96 }}>
        <View style={[estilos.columna, { flexDirection: columnas ? 'row' : 'column', gap: espacios.xxl, alignItems: 'center' }]}>
          <View style={{ flex: columnas ? 1.1 : undefined, gap: espacios.lg, width: columnas ? undefined : '100%' }}>
            <View style={estilos.etiqueta}>
              <View style={estilos.punto} />
              <Texto variante="etiqueta" color={colores.aguaTexto}>
                Citas médicas en Venezuela
              </Texto>
            </View>
            <Texto
              variante="display"
              accessibilityRole="header"
              aria-level={2}
              style={{ fontSize: estrecho ? 34 : 50, lineHeight: estrecho ? 40 : 56, letterSpacing: -1 }}>
              Encuentra a tu médico y reserva tu cita.
            </Texto>
            <Texto variante="cuerpo" color={colores.tinta2} style={{ fontSize: 18, lineHeight: 28, maxWidth: 520 }}>
              Busca por especialidad o ciudad, mira las horas libres y recibe la ruta para llegar. Los precios se muestran en
              dólares y en bolívares a la tasa del BCV.
            </Texto>
            <View style={{ flexDirection: 'row', gap: espacios.sm, flexWrap: 'wrap' }}>
              {token ? (
                <Boton titulo="Buscar médicos" icono={Search} onPress={() => router.push('/buscar')} />
              ) : (
                <>
                  <Boton titulo="Crear cuenta" onPress={() => router.push({ pathname: '/entrar', params: { modo: 'crear' } })} />
                  <Boton titulo="Ya tengo cuenta" variante="secundario" onPress={() => router.push('/entrar')} />
                </>
              )}
            </View>
          </View>
          <Muestra />
        </View>
      </View>

      {/* Cómo funciona */}
      <View nativeID="como" style={{ paddingHorizontal: margen, paddingTop: 96 }}>
        <View style={[estilos.columna, { gap: espacios.xl }]}>
          <Encabezado titulo="Cómo funciona" texto="Tres pasos, desde la búsqueda hasta la puerta del consultorio." />
          <View style={{ flexDirection: columnas ? 'row' : 'column', gap: espacios.lg }}>
            {pasos.map((p, i) => (
              <View key={p.titulo} style={[estilos.tarjeta, { flex: columnas ? 1 : undefined }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={estilos.icono}>
                    <p.icono size={22} color={colores.aguaTexto} strokeWidth={1.9} />
                  </View>
                  <Texto variante="etiqueta" color={colores.tenue}>
                    Paso {i + 1}
                  </Texto>
                </View>
                <Texto variante="subtitulo">{p.titulo}</Texto>
                <Texto variante="cuerpo" color={colores.tinta2}>
                  {p.texto}
                </Texto>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Para profesionales */}
      <View nativeID="profesionales" style={{ paddingHorizontal: margen, paddingTop: 96 }}>
        <View style={[estilos.columna, estilos.bloqueOscuro, { padding: estrecho ? espacios.lg : espacios.xxl }]}>
          <Encabezado
            oscuro
            titulo="Para profesionales y establecimientos"
            texto="Publica tu ficha en el directorio y recibe las citas de tus pacientes. El registro abre muy pronto."
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacios.md }}>
            {profesionales.map((p) => (
              <View key={p.titulo} style={[estilos.tarjetaOscura, { flexBasis: columnas ? 0 : estrecho ? '100%' : '45%' }]}>
                <p.icono size={24} color={colores.agua} strokeWidth={1.9} />
                <Texto variante="encabezado" color={colores.sobreTinta}>
                  {p.titulo}
                </Texto>
                <Texto variante="cuerpoSm" color={colores.sobreTintaSuave}>
                  {p.texto}
                </Texto>
                <View style={estilos.pronto}>
                  <Texto variante="etiqueta" color={colores.tinta}>
                    Muy pronto
                  </Texto>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* App móvil */}
      <View nativeID="app" style={{ paddingHorizontal: margen, paddingTop: 96 }}>
        <View
          style={[
            estilos.columna,
            estilos.bloqueApp,
            { flexDirection: columnas ? 'row' : 'column', padding: estrecho ? espacios.lg : espacios.xxl },
          ]}>
          <View style={estilos.iconoApp}>
            <Smartphone size={34} color={colores.tinta} strokeWidth={1.8} />
          </View>
          <View style={{ flex: columnas ? 1 : undefined, gap: espacios.sm }}>
            <Texto variante="titulo" accessibilityRole="header" aria-level={2}>
              Lleva tus citas en el teléfono
            </Texto>
            <Texto variante="cuerpo" color={colores.tinta2}>
              La app para Android usa la misma cuenta: buscas, reservas y recibes los avisos en tu teléfono.
            </Texto>
          </View>
          <View style={{ gap: 6, alignItems: columnas ? 'flex-end' : 'flex-start' }}>
            <Boton titulo="Descargar para Android" icono={Smartphone} desactivado onPress={() => undefined} />
            <Texto variante="cuerpoSm" color={colores.tenue}>
              Disponible muy pronto
            </Texto>
          </View>
        </View>
      </View>

      {/* Pie */}
      <View style={{ paddingHorizontal: margen, paddingVertical: espacios.xxl, marginTop: 64 }}>
        <View style={[estilos.columna, estilos.pie]}>
          <View style={estilos.marca}>
            <View style={[estilos.logo, { width: 32, height: 32 }]}>
              <Plus size={16} color={colores.agua} strokeWidth={3} />
            </View>
            <Texto variante="encabezado">Clinic</Texto>
          </View>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            © {new Date().getFullYear()} Clinic · Venezuela
          </Texto>
        </View>
      </View>
    </ScrollView>
  );
}

function EnlaceMenu({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" style={({ hovered }) => [estilos.enlace, hovered && { opacity: 0.65 }]}>
      <Texto variante="cuerpoSm" color={colores.tinta2} style={{ fontFamily: fuentes.semi, fontSize: 15 }}>
        {children}
      </Texto>
    </Pressable>
  );
}

function Encabezado({ titulo, texto, oscuro }: { titulo: string; texto: string; oscuro?: boolean }) {
  return (
    <View style={{ gap: espacios.sm, maxWidth: 640 }}>
      <Texto variante="display" accessibilityRole="header" aria-level={2} color={oscuro ? colores.sobreTinta : colores.tinta}>
        {titulo}
      </Texto>
      <Texto variante="cuerpo" color={oscuro ? colores.sobreTintaSuave : colores.tinta2} style={{ fontSize: 17 }}>
        {texto}
      </Texto>
    </View>
  );
}

/** Ilustración de la reserva hecha con la propia interfaz (sin datos de personas reales). */
function Muestra() {
  const horas = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30'];
  const dias = [
    ['lun', '7'],
    ['mar', '8'],
    ['mié', '9'],
    ['jue', '10'],
  ];
  return (
    <View style={estilos.muestra} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={estilos.muestraTarjeta}>
        <Texto variante="encabezado">Elige tu hora</Texto>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {dias.map(([d, n], i) => (
            <View key={n} style={[estilos.dia, i === 1 && estilos.diaActivo]}>
              <Texto variante="etiqueta" color={i === 1 ? colores.tinta : colores.tenue}>
                {d}
              </Texto>
              <Texto variante="encabezado">{n}</Texto>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {horas.map((h, i) => (
            <View key={h} style={[estilos.hora, i === 2 && estilos.horaActiva]}>
              {i < 2 ? <Zap size={13} color={colores.aguaTexto} strokeWidth={2} /> : null}
              <Texto variante="cuerpoSm" color={i === 2 ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi }}>
                {h}
              </Texto>
            </View>
          ))}
        </View>
      </View>
      <View style={estilos.confirmada}>
        <CircleCheck size={20} color="#1D6B3A" strokeWidth={2.2} />
        <Texto variante="encabezado" color="#1D6B3A" style={{ fontSize: 15 }}>
          Cita confirmada
        </Texto>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  columna: { width: '100%', maxWidth: 1200, alignSelf: 'center' },
  menu: { paddingVertical: espacios.md },
  filaMenu: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacios.md },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enlaces: { flexDirection: 'row', gap: espacios.lg },
  enlace: { minHeight: 44, justifyContent: 'center' },
  etiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: colores.aguaSuave,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radios.completo,
  },
  punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: colores.agua },
  muestra: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    minHeight: 380,
    backgroundColor: colores.tinta,
    borderRadius: radios.xl,
    padding: espacios.xl,
    justifyContent: 'center',
  },
  muestraTarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radios.lg,
    padding: espacios.lg,
    gap: espacios.md,
    ...sombras.tarjeta,
  },
  dia: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.linea,
  },
  diaActivo: { backgroundColor: colores.agua, borderColor: colores.agua },
  hora: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: radios.sm,
    borderWidth: 1,
    borderColor: colores.linea,
  },
  horaActiva: { backgroundColor: colores.tinta, borderColor: colores.tinta },
  confirmada: {
    position: 'absolute',
    right: -12,
    bottom: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#D4EEDB',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radios.completo,
    ...sombras.tarjeta,
  },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: radios.lg, padding: espacios.lg, gap: espacios.sm, ...sombras.tarjeta },
  icono: {
    width: 48,
    height: 48,
    borderRadius: radios.md,
    backgroundColor: colores.aguaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloqueOscuro: { backgroundColor: colores.tinta, borderRadius: radios.xl, gap: espacios.xl },
  tarjetaOscura: {
    flexGrow: 1,
    minWidth: 220,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: radios.lg,
    padding: espacios.lg,
    gap: espacios.sm,
  },
  pronto: {
    alignSelf: 'flex-start',
    marginTop: 'auto',
    backgroundColor: colores.agua,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radios.completo,
  },
  bloqueApp: { backgroundColor: colores.aguaSuave, borderRadius: radios.xl, gap: espacios.lg, alignItems: 'center' },
  iconoApp: {
    width: 72,
    height: 72,
    borderRadius: radios.lg,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  pie: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: espacios.md,
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    paddingTop: espacios.lg,
  },
});
