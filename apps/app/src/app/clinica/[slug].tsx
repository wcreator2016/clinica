import { router, useLocalSearchParams } from 'expo-router';
import { Building2, ChevronLeft, MapPin, MessageCircle, Navigation, Phone, Stethoscope, WifiOff } from 'lucide-react-native';
import { Fragment, type ReactNode, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { PerfilClinica } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { FilaMedico, TarjetaMedico } from '@/componentes/tarjeta-medico';
import { PaginaWeb } from '@/componentes/web/marco';
import { useDatos } from '@/datos/usar-datos';
import { useTasa } from '@/datos/tasa';
import { colores, espacios, radios, sombras } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

const ES_WEB = Platform.OS === 'web';

function Envoltura({ children }: { children: ReactNode }) {
  return ES_WEB ? <PaginaWeb>{children}</PaginaWeb> : <Pantalla>{children}</Pantalla>;
}

/** Enlace de WhatsApp con el número tal como lo publica la clínica (solo dígitos). */
const enlaceWhatsapp = (numero: string) => `https://wa.me/${numero.replace(/\D/g, '')}`;

/** Ficha pública de la clínica: sedes con su ruta y médicos que atienden en ellas. */
export default function ClinicaPantalla() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { datos, error, recargar } = useDatos<PerfilClinica>(`/clinicas/${slug}`, 'No pudimos cargar la clínica.');
  const tasa = useTasa();
  const [ancho, setAncho] = useState(0);
  const columnas = Math.max(1, Math.floor((ancho + 20) / 275));
  const anchoTarjeta = ancho > 0 ? (ancho - 20 * (columnas - 1)) / columnas : undefined;

  if (error) {
    return (
      <Envoltura>
        <Volver />
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar la clínica"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void recargar()} />}
        />
      </Envoltura>
    );
  }
  if (!datos) {
    return (
      <Envoltura>
        <Cargando />
      </Envoltura>
    );
  }

  return (
    <Envoltura>
      <Volver />
      <Tarjeta style={{ gap: espacios.md }}>
        <View style={{ flexDirection: 'row', gap: espacios.md, alignItems: 'center' }}>
          <View style={estilos.icono}>
            <Building2 size={30} color={colores.aguaTexto} strokeWidth={1.8} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Texto variante="titulo" accessibilityRole="header">
              {datos.nombre}
            </Texto>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {datos.sedes.length} {datos.sedes.length === 1 ? 'sede' : 'sedes'} · {datos.medicos.length}{' '}
              {datos.medicos.length === 1 ? 'médico' : 'médicos'}
            </Texto>
          </View>
        </View>
        {datos.descripcion ? (
          <Texto variante="cuerpo" color={colores.tinta2}>
            {datos.descripcion}
          </Texto>
        ) : null}
        {datos.telefono || datos.whatsapp ? (
          <View style={{ flexDirection: 'row', gap: espacios.sm, flexWrap: 'wrap' }}>
            {datos.whatsapp ? (
              <Boton
                titulo="WhatsApp"
                icono={MessageCircle}
                variante="secundario"
                compacto
                onPress={() => void Linking.openURL(enlaceWhatsapp(datos.whatsapp as string))}
              />
            ) : null}
            {datos.telefono ? (
              <Boton
                titulo="Llamar"
                icono={Phone}
                variante="secundario"
                compacto
                onPress={() => void Linking.openURL(`tel:${datos.telefono}`)}
              />
            ) : null}
          </View>
        ) : null}
      </Tarjeta>

      <Texto variante="subtitulo" accessibilityRole="header">
        Sedes
      </Texto>
      <View style={{ gap: espacios.sm }}>
        {datos.sedes.map((s) => (
          <Tarjeta key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: espacios.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Texto variante="encabezado">{s.nombre}</Texto>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <MapPin size={14} color={colores.tenue} strokeWidth={1.9} />
                <Texto variante="cuerpoSm" color={colores.tenue} style={{ flexShrink: 1 }}>
                  {s.direccion}
                  {s.ciudad && !s.direccion.includes(s.ciudad) ? ` · ${s.ciudad}` : ''}
                </Texto>
              </View>
            </View>
            <Boton titulo="Cómo llegar" icono={Navigation} variante="secundario" compacto onPress={() => abrirRuta(s.lat, s.lng)} />
          </Tarjeta>
        ))}
      </View>

      <Texto variante="subtitulo" accessibilityRole="header">
        Médicos
      </Texto>
      {datos.medicos.length === 0 ? (
        <Aviso icono={Stethoscope} titulo="Sin médicos publicados" texto="Esta clínica todavía no tiene médicos en el directorio." />
      ) : ES_WEB ? (
        <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>
          {datos.medicos.map((m) => (
            <TarjetaMedico key={m.medicoId} medico={m} tasa={tasa} ancho={anchoTarjeta} />
          ))}
        </View>
      ) : (
        <View style={estilos.grupo}>
          {datos.medicos.map((m, i) => (
            <Fragment key={m.medicoId}>
              {i > 0 ? <View style={estilos.separador} /> : null}
              <FilaMedico medico={m} tasa={tasa} />
            </Fragment>
          ))}
        </View>
      )}
    </Envoltura>
  );
}

function Volver() {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/buscar', params: { ver: 'clinicas' } }))}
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
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icono: {
    width: 64,
    height: 64,
    borderRadius: radios.lg,
    backgroundColor: colores.aguaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grupo: { borderRadius: radios.lg, overflow: 'hidden', backgroundColor: colores.superficie, ...sombras.tarjeta },
  separador: { height: 1, backgroundColor: colores.linea, marginLeft: 80 },
});
