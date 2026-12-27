import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Clock3, FlaskConical, MapPin, MessageCircle, Navigation, Phone, Pill, ScanLine, WifiOff } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { Establecimiento } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { PaginaWeb } from '@/componentes/web/marco';
import { MetaPagina } from '@/componentes/web/metadatos';
import { useDatos } from '@/datos/usar-datos';
import { colores, ES_APP, espacios, radios } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

const ES_WEB = Platform.OS === 'web';

function Envoltura({ children }: { children: ReactNode }) {
  return ES_WEB ? <PaginaWeb ancho={820}>{children}</PaginaWeb> : <Pantalla>{children}</Pantalla>;
}

/** Ficha pública de una farmacia, un laboratorio o un centro de imagen (directorio y ruta). */
export default function LugarPantalla() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { datos, error, recargar } = useDatos<Establecimiento>(`/establecimientos/${slug}`, 'No pudimos cargar la ficha.');

  if (error) {
    return (
      <Envoltura>
        <title>Farmacias y laboratorios · Sanu</title>
        <Volver />
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar la ficha"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void recargar()} />}
        />
      </Envoltura>
    );
  }
  if (!datos) {
    return (
      <Envoltura>
        <title>Farmacias y laboratorios · Sanu</title>
        <Cargando />
      </Envoltura>
    );
  }
  const Icono = datos.tipo === 'farmacia' ? Pill : datos.tipo === 'imagen' ? ScanLine : FlaskConical;

  return (
    <Envoltura>
      <MetaPagina
        titulo={`${datos.nombre}${datos.ciudad ? ` en ${datos.ciudad}` : ''} · Sanu`}
        descripcion={datos.descripcion ?? `Dirección, horario y cómo llegar a ${datos.nombre}.`}
        ruta={`/lugar/${slug}`}
      />
      <Volver />
      <Tarjeta plana style={{ gap: espacios.md }}>
        <View style={{ flexDirection: 'row', gap: espacios.md, alignItems: 'center' }}>
          <View style={estilos.icono}>
            <Icono size={30} color={ES_APP ? colores.tinta : colores.aguaTexto} strokeWidth={1.8} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Texto variante="titulo" accessibilityRole="header">
              {datos.nombre}
            </Texto>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {datos.tipo === 'farmacia' ? 'Farmacia' : datos.tipo === 'imagen' ? 'Centro de imagen' : 'Laboratorio'}
              {datos.ciudad ? ` · ${datos.ciudad}` : ''}
            </Texto>
          </View>
        </View>
        {datos.descripcion ? (
          <Texto variante="cuerpo" color={colores.tinta2}>
            {datos.descripcion}
          </Texto>
        ) : null}
        <View style={{ gap: 8 }}>
          <View style={estilos.linea}>
            <MapPin size={16} color={colores.tenue} strokeWidth={1.9} />
            <Texto variante="cuerpo" color={colores.tinta2} style={{ flexShrink: 1 }}>
              {datos.direccion}
            </Texto>
          </View>
          {datos.horario ? (
            <View style={estilos.linea}>
              <Clock3 size={16} color={colores.tenue} strokeWidth={1.9} />
              <Texto variante="cuerpo" color={colores.tinta2} style={{ flexShrink: 1 }}>
                {datos.horario}
              </Texto>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: espacios.sm, flexWrap: 'wrap' }}>
          <Boton titulo="Cómo llegar" icono={Navigation} onPress={() => abrirRuta(datos.lat, datos.lng)} />
          {datos.whatsapp ? (
            <Boton
              titulo="WhatsApp"
              icono={MessageCircle}
              variante="secundario"
              onPress={() => void Linking.openURL(`https://wa.me/${(datos.whatsapp as string).replace(/\D/g, '')}`)}
            />
          ) : null}
          {datos.telefono ? (
            <Boton
              titulo="Llamar"
              icono={Phone}
              variante="secundario"
              onPress={() => void Linking.openURL(`tel:${datos.telefono}`)}
            />
          ) : null}
        </View>
      </Tarjeta>
    </Envoltura>
  );
}

function Volver() {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/buscar'))}
      accessibilityRole="button"
      accessibilityLabel="Volver"
      style={estilos.volver}>
      <ChevronLeft size={22} color={colores.tinta} strokeWidth={2} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  volver: {
    width: 44,
    height: 44,
    borderRadius: 22,
    ...(ES_APP ? { backgroundColor: colores.superficie2 } : { backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.linea }),
    alignItems: 'center',
    justifyContent: 'center',
  },
  icono: {
    width: 64,
    height: 64,
    borderRadius: radios.lg,
    backgroundColor: ES_APP ? colores.superficie2 : colores.aguaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
