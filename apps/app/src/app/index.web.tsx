import { router, useLocalSearchParams } from 'expo-router';
import { Search, UserPlus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Texto } from '@/componentes/base';
import { BotonPortada } from '@/componentes/web/botones-portada';
import { BannerPortada } from '@/componentes/web/banner-portada';
import { ComoFunciona } from '@/componentes/web/como-funciona';
import { DescargaApp } from '@/componentes/web/descarga-app';
import { EnlacesLegales } from '@/componentes/web/pagina-interna';
import { ParaProfesionales } from '@/componentes/web/para-profesionales';
import { MenuPortada, type SeccionPortada } from '@/componentes/web/menu-portada';
import { MuestraReserva } from '@/componentes/web/muestra-reserva';
import { QueNecesitas } from '@/componentes/web/que-necesitas';
import { useTextoPrecios } from '@/datos/tasa';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, fondosWeb, radios, sombras, tonoSombra } from '@/tema/tokens';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { MetaPagina } from '@/componentes/web/metadatos';
import { useVentana } from '@/componentes/web/use-ventana';

const SECCIONES: SeccionPortada[] = ['como', 'profesionales', 'app'];

/** Página pública de presentación (web). El sistema está detrás del inicio de sesión. */
export default function Presentacion() {
  const { width } = useVentana();
  const { token } = useSesion();
  const textoPrecios = useTextoPrecios();
  const [desplazado, setDesplazado] = useState(false);

  const estrecho = width < 768;
  const columnas = width >= 980;
  const margen = estrecho ? espacios.md : espacios.xl;

  const reducido = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ir = (s: SeccionPortada) =>
    document.getElementById(s)?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });

  // Desde las páginas de cada área se vuelve a una sección concreta (`/?seccion=profesionales`).
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  useEffect(() => {
    const s = SECCIONES.find((x) => x === seccion);
    if (!s) return;
    const t = setTimeout(() => document.getElementById(s)?.scrollIntoView({ block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [seccion]);

  return (
    <>
      <MetaPagina titulo="Sanu · Tu médico, tu hora y cómo llegar" ruta="/" />
      <ScrollView
        style={{ flex: 1, backgroundColor: colores.fondo }}
        stickyHeaderIndices={[0]}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const abajo = e.nativeEvent.contentOffset.y > 12;
          if (abajo !== desplazado) setDesplazado(abajo);
        }}>
        {/* Menú superior: se queda arriba al desplazar */}
        <View style={{ zIndex: 10 }}>
          <MenuPortada ancho={width} desplazado={desplazado} conSesion={Boolean(token)} onSeccion={ir} />
        </View>

        {/* Banner principal */}
        <View style={{ paddingHorizontal: estrecho ? espacios.sm : margen, paddingTop: estrecho ? espacios.sm : espacios.md }}>
          <View style={estilos.columna}>
            <BannerPortada estrecho={estrecho} dosColumnas={columnas} conSesion={Boolean(token)} onProfesionales={() => ir('profesionales')} />
          </View>
        </View>

        {/* Áreas de salud: cada una abre el buscador filtrado */}
        <View nativeID="areas" style={{ paddingHorizontal: margen, paddingTop: estrecho ? 56 : 88 }}>
          <View style={[estilos.columna, { gap: espacios.xl }]}>
            <Encabezado titulo="¿Qué necesitas?" texto="Profesionales y lugares de salud, en consultorio o en tu casa." />
            <QueNecesitas columnas={width >= 980 ? 3 : width >= 640 ? 2 : 1} />
          </View>
        </View>

        {/* Reserva en un vistazo */}
        <View style={{ paddingHorizontal: margen, paddingTop: estrecho ? 56 : 96 }}>
          <View style={[estilos.columna, { flexDirection: columnas ? 'row' : 'column', gap: espacios.xxl, alignItems: 'center' }]}>
            <View style={{ flex: columnas ? 1.1 : undefined, gap: espacios.lg, width: columnas ? undefined : '100%' }}>
              <View style={estilos.etiqueta}>
                <View style={estilos.punto} />
                <Texto variante="etiqueta" color={colores.aguaTexto}>
                  Reserva en línea
                </Texto>
              </View>
              <Texto
                variante="display"
                accessibilityRole="header"
                aria-level={2}
                style={{ fontSize: estrecho ? 34 : 50, lineHeight: estrecho ? 40 : 56, letterSpacing: -1 }}>
                Ya sabes dónde queda. Ahora, reserva tu hora.
              </Texto>
              <Texto variante="cuerpo" color={colores.tinta2} style={{ fontSize: 18, lineHeight: 28, maxWidth: 520 }}>
                {textoPrecios(
                  'Mira las horas libres del profesional, elige la que te conviene y tu cita queda confirmada al momento. Puedes buscar sin cuenta: solo te la pedimos al reservar. Los precios se muestran en dólares y en bolívares a la tasa del BCV.',
                )}
              </Texto>
              <View style={{ flexDirection: 'row', gap: espacios.sm, flexWrap: 'wrap' }}>
                <BotonPortada texto="Buscar profesionales" icono={Search} onClick={() => router.push('/buscar')} />
                {!token ? (
                  <BotonPortada
                    texto="Crear cuenta"
                    icono={UserPlus}
                    variante="secundario"
                    onClick={() => router.push({ pathname: '/entrar', params: { modo: 'crear' } })}
                  />
                ) : null}
              </View>
            </View>
            <MuestraReserva estrecho={estrecho} />
          </View>
        </View>

        {/* Cómo funciona */}
        <View nativeID="como" style={{ paddingHorizontal: margen, paddingTop: 96 }}>
          <View style={[estilos.columna, { gap: espacios.xl }]}>
            <Encabezado titulo="Cómo funciona" texto="Tres pasos, desde la búsqueda hasta la puerta del consultorio." />
            <ComoFunciona estrecho={estrecho} />
          </View>
        </View>

        {/* Para profesionales */}
        <View nativeID="profesionales" style={{ paddingHorizontal: margen, paddingTop: 96 }}>
          <div
            style={{
              width: '100%',
              maxWidth: 1200,
              margin: '0 auto',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: espacios.xl,
              padding: estrecho ? espacios.lg : espacios.xxl,
              borderRadius: radios.xl,
              background: fondosWeb.vivo,
              boxShadow: `0 30px 60px -30px rgba(${tonoSombra}, 0.55)`,
            }}>
            <Encabezado
              sobreAzul
              titulo="Para profesionales y establecimientos"
              texto="Publica tu ficha en el directorio y recibe las citas de tus pacientes. Profesionales, clínicas, farmacias, laboratorios, ambulancias y técnicos ya pueden registrarse."
            />
            <ParaProfesionales estrecho={estrecho} dosColumnas={columnas} />
          </div>
        </View>

        {/* App móvil: el momento central de la portada */}
        <View nativeID="app" style={{ paddingHorizontal: margen, paddingTop: 96 }}>
          <View style={estilos.columna}>
            <DescargaApp estrecho={estrecho} dosColumnas={columnas} />
          </View>
        </View>

        {/* Pie */}
        <View style={{ paddingHorizontal: margen, paddingVertical: espacios.xxl, marginTop: 64 }}>
          <View style={[estilos.columna, estilos.pie]}>
            <View style={estilos.marca}>
              <MarcaSanu tamano={30} />
              <Texto variante="encabezado">sanu</Texto>
            </View>
            <EnlacesLegales />
            <Texto variante="cuerpoSm" color={colores.tenue}>
              © {new Date().getFullYear()} Sanu · Venezuela
            </Texto>
          </View>
        </View>
      </ScrollView>
    </>
  );
}

function Encabezado({ titulo, texto, sobreAzul }: { titulo: string; texto: string; sobreAzul?: boolean }) {
  return (
    <View style={{ gap: espacios.sm, maxWidth: 640 }}>
      <Texto variante="display" accessibilityRole="header" aria-level={2} color={sobreAzul ? colores.sobreAgua : colores.tinta}>
        {titulo}
      </Texto>
      <Texto variante="cuerpo" color={sobreAzul ? '#E6ECFF' : colores.tinta2} style={{ fontSize: 17 }}>
        {texto}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  columna: { width: '100%', maxWidth: 1200, alignSelf: 'center' },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  tarjeta: { backgroundColor: colores.superficie, borderRadius: radios.lg, padding: espacios.lg, gap: espacios.sm, ...sombras.tarjeta },
  icono: {
    width: 48,
    height: 48,
    borderRadius: radios.md,
    backgroundColor: colores.aguaSuave,
    alignItems: 'center',
    justifyContent: 'center',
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
