import { useLocalSearchParams } from 'expo-router';
import { Clock3, FlaskConical, MapPin, MessageCircle, Navigation, Phone, Pill, ScanLine, WifiOff } from 'lucide-react-native';
import { Linking } from 'react-native';
import type { Establecimiento } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { CabezaFicha, Dato, Volver } from '@/componentes/cristal';
import { useDatos } from '@/datos/usar-datos';
import { enlaceWhatsapp } from '@/util/contacto';
import { abrirRuta } from '@/util/ruta';

const TIPO = {
  farmacia: ['Farmacia', Pill],
  laboratorio: ['Laboratorio', FlaskConical],
  imagen: ['Rayos X y ecografía', ScanLine],
} as const;

/** Una farmacia, un laboratorio o un centro de imagen en la app: dónde está y tres botones para llegar o hablar. */
export default function LugarPantalla() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { datos, error, recargar } = useDatos<Establecimiento>(`/establecimientos/${slug}`, 'No pudimos cargar la ficha.');

  if (error || !datos) {
    return (
      <Pantalla>
        <Volver />
        {error ? (
          <Aviso
            icono={WifiOff}
            titulo="No pudimos abrir esta página"
            texto={error}
            accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void recargar()} />}
          />
        ) : (
          <Cargando />
        )}
      </Pantalla>
    );
  }
  const [nombreTipo, icono] = TIPO[datos.tipo];
  const { telefono, whatsapp } = datos;

  return (
    <Pantalla>
      <Volver />
      <CabezaFicha icono={icono} titulo={datos.nombre} detalle={[nombreTipo, datos.ciudad].filter(Boolean).join(' en ')} />
      <Tarjeta style={{ gap: 14 }}>
        <Dato icono={MapPin}>{datos.direccion}</Dato>
        {datos.horario ? <Dato icono={Clock3}>{datos.horario}</Dato> : null}
      </Tarjeta>
      <Boton titulo="Cómo llegar" icono={Navigation} onPress={() => abrirRuta(datos.lat, datos.lng)} />
      {telefono ? <Boton titulo="Llamar" icono={Phone} variante="secundario" onPress={() => void Linking.openURL(`tel:${telefono}`)} /> : null}
      {whatsapp ? (
        <Boton titulo="Escribir por WhatsApp" icono={MessageCircle} variante="secundario" onPress={() => void Linking.openURL(enlaceWhatsapp(whatsapp))} />
      ) : null}
      {datos.descripcion ? <Texto variante="cuerpo">{datos.descripcion}</Texto> : null}
    </Pantalla>
  );
}
