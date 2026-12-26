import { useLocalSearchParams } from 'expo-router';
import { Hospital, MapPin, MessageCircle, Navigation, Phone, Stethoscope, WifiOff } from 'lucide-react-native';
import { Linking } from 'react-native';
import type { PerfilClinica } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { CabezaFicha, Dato, Volver } from '@/componentes/cristal';
import { FilaMedico } from '@/componentes/tarjeta-medico';
import { VerMas } from '@/componentes/ver-mas';
import { useTasa } from '@/datos/tasa';
import { useDatos } from '@/datos/usar-datos';
import { enlaceWhatsapp } from '@/util/contacto';
import { abrirRuta } from '@/util/ruta';

/** Una clínica en la app: cómo llegar a cada sede, cómo hablar con ella y qué médicos atienden. */
export default function ClinicaPantalla() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { datos, error, recargar } = useDatos<PerfilClinica>(`/clinicas/${slug}`, 'No pudimos cargar la clínica.');
  const tasa = useTasa();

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
  const { telefono, whatsapp } = datos;
  const varias = datos.sedes.length > 1;

  return (
    <Pantalla>
      <Volver />
      <CabezaFicha
        icono={Hospital}
        titulo={datos.nombre}
        detalle={[...new Set(datos.sedes.map((s) => s.ciudad).filter(Boolean))].join(', ') || 'Clínica'}
      />
      {varias ? (
        <Texto variante="subtitulo" accessibilityRole="header">
          ¿A dónde quieres ir?
        </Texto>
      ) : null}
      {datos.sedes.map((s) => (
        <Tarjeta key={s.id} style={{ gap: 14 }}>
          {varias ? <Texto variante="encabezado">{s.nombre}</Texto> : null}
          <Dato icono={MapPin}>{s.ciudad && !s.direccion.includes(s.ciudad) ? `${s.direccion}, ${s.ciudad}` : s.direccion}</Dato>
          <Boton
            titulo="Cómo llegar"
            etiquetaAccesible={`Cómo llegar a ${s.nombre}`}
            icono={Navigation}
            compacto
            onPress={() => abrirRuta(s.lat, s.lng)}
          />
        </Tarjeta>
      ))}
      {telefono ? <Boton titulo="Llamar" icono={Phone} variante="secundario" onPress={() => void Linking.openURL(`tel:${telefono}`)} /> : null}
      {whatsapp ? (
        <Boton titulo="Escribir por WhatsApp" icono={MessageCircle} variante="secundario" onPress={() => void Linking.openURL(enlaceWhatsapp(whatsapp))} />
      ) : null}
      {datos.descripcion ? <Texto variante="cuerpo">{datos.descripcion}</Texto> : null}

      <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: 12 }}>
        Médicos que atienden aquí
      </Texto>
      {datos.medicos.length === 0 ? (
        <Aviso icono={Stethoscope} titulo="Todavía no hay médicos" texto="Esta clínica aún no tiene médicos en Sanu." />
      ) : (
        <VerMas lista={datos.medicos} dibujar={(m) => <FilaMedico key={m.medicoConsultorioId} medico={m} tasa={tasa} />} />
      )}
    </Pantalla>
  );
}
