import { useLocalSearchParams } from 'expo-router';
import { Hospital, MapPin, MessageCircle, Navigation, Phone, Stethoscope, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import type { PerfilClinica } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { Dato, OpcionGrande, Volver } from '@/componentes/cristal';
import { PantallaLugar, TituloLugar } from '@/componentes/lugar-app';
import { TarjetaMedicoApp } from '@/componentes/tarjeta-medico-app';
import { VerMas } from '@/componentes/ver-mas';
import { sedeDe } from '@/datos/lugares';
import { useTasa } from '@/datos/tasa';
import { useDatos } from '@/datos/usar-datos';
import { enlaceWhatsapp } from '@/util/contacto';
import { abrirRuta } from '@/util/ruta';

/** Una clínica en la app: sus sedes, cómo llegar o hablar con ella y qué médicos atienden. */
export default function ClinicaPantalla() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { datos, error, recargar } = useDatos<PerfilClinica>(`/clinicas/${slug}`, 'No pudimos cargar la clínica.');
  const tasa = useTasa();
  const [elegida, setElegida] = useState<string | null>(null);

  // Una clínica del directorio tiene siempre al menos una sede.
  const sede = datos?.sedes.find((s) => s.id === elegida) ?? datos?.sedes[0];
  if (error || !datos || !sede) {
    return (
      <Pantalla>
        <Volver />
        {error || datos ? (
          <Aviso
            icono={WifiOff}
            titulo="No pudimos abrir esta página"
            texto={error ?? undefined}
            accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void recargar()} />}
          />
        ) : (
          <Cargando />
        )}
      </Pantalla>
    );
  }
  const { telefono, whatsapp } = datos;
  const varias = datos.sedes.length > 1;
  const ciudades = [...new Set(datos.sedes.map((s) => s.ciudad).filter(Boolean))].join(', ');

  return (
    <PantallaLugar lat={sede.lat} lng={sede.lng} compartir={`${datos.nombre}, en Sanu: https://sanuapp.com/clinica/${datos.slug}`}>
      <TituloLugar icono={Hospital} nombre={datos.nombre} detalle={['Clínica', ciudades].filter(Boolean).join(' · ')} />
      {varias ? (
        <View style={{ gap: 10 }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            Sedes
          </Texto>
          {datos.sedes.map((s) => (
            <OpcionGrande
              key={s.id}
              icono={MapPin}
              titulo={sedeDe(s.nombre, datos.nombre) ?? s.nombre}
              detalle={s.ciudad && !s.direccion.includes(s.ciudad) ? `${s.direccion}, ${s.ciudad}` : s.direccion}
              elegida={s.id === sede.id}
              onPress={() => setElegida(s.id)}
            />
          ))}
        </View>
      ) : (
        <Tarjeta>
          <Dato icono={MapPin}>{sede.direccion}</Dato>
        </Tarjeta>
      )}
      <View style={{ gap: 10 }}>
        <Boton
          titulo="Cómo llegar"
          etiquetaAccesible={varias ? `Cómo llegar a ${sede.nombre}` : undefined}
          icono={Navigation}
          variante="utilidad"
          onPress={() => abrirRuta(sede.lat, sede.lng)}
        />
        {telefono ? <Boton titulo="Llamar" icono={Phone} variante="secundario" onPress={() => void Linking.openURL(`tel:${telefono}`)} /> : null}
        {whatsapp ? (
          <Boton titulo="WhatsApp" icono={MessageCircle} variante="secundario" onPress={() => void Linking.openURL(enlaceWhatsapp(whatsapp))} />
        ) : null}
      </View>
      {datos.descripcion ? <Texto variante="cuerpo">{datos.descripcion}</Texto> : null}

      <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: 8 }}>
        Médicos
      </Texto>
      {datos.medicos.length === 0 ? (
        <Aviso icono={Stethoscope} titulo="Todavía no hay médicos" />
      ) : (
        <VerMas lista={datos.medicos} dibujar={(m) => <TarjetaMedicoApp key={m.medicoConsultorioId} m={m} tasa={tasa} conServicio />} />
      )}
    </PantallaLugar>
  );
}
