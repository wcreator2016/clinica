import { router } from 'expo-router';
import { Building2, Clock3, FlaskConical, MapPin, Navigation, Pill, ScanLine } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import type { ClinicaListada, Establecimiento } from '@/api/cliente';
import { crearEstilos } from '@/tema/estilos';
import { colores, espacios, radios, sombras } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';
import { Texto } from '../base';
import { BotonTarjeta } from '../boton-tarjeta';
import { Portada } from './portada';

function resumenClinica(c: ClinicaListada) {
  const partes = [
    `${c.sedes} ${c.sedes === 1 ? 'sede' : 'sedes'}`,
    `${c.medicos} ${c.medicos === 1 ? 'médico' : 'médicos'}`,
  ];
  return partes.join(' · ');
}

const abrirClinica = (slug: string) => router.push({ pathname: '/clinica/[slug]', params: { slug } });
const abrirLugar = (slug: string) => router.push({ pathname: '/lugar/[slug]', params: { slug } });

/** Clínica en la rejilla de la web. */
export function TarjetaClinica({ clinica, ancho }: { clinica: ClinicaListada; ancho?: number }) {
  return (
    <Pressable
      onPress={() => abrirClinica(clinica.slug)}
      accessibilityRole="link"
      accessibilityLabel={`${clinica.nombre}, ${resumenClinica(clinica)}`}
      style={({ hovered }) => [estilos.tarjeta, ancho ? { width: ancho } : null, hovered && { transform: [{ translateY: -2 }] }]}>
      {({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => (
        <>
          <Portada tipo="clinica" nombre={clinica.nombre} id={clinica.slug} fotoUrl={clinica.fotoUrl} />
          <View style={estilos.cuerpo}>
            <Texto variante="subtitulo" numberOfLines={2}>
              {clinica.nombre}
            </Texto>
            {clinica.ciudades.length > 0 ? (
              <View style={estilos.lugar}>
                <MapPin size={17} color={colores.tenue} strokeWidth={1.9} />
                <Texto variante="cuerpo" color={colores.tinta2} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {clinica.ciudades.join(', ')}
                </Texto>
              </View>
            ) : null}
            {clinica.descripcion ? (
              <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={2}>
                {clinica.descripcion}
              </Texto>
            ) : null}
          </View>
          <View style={estilos.pie}>
            <Texto variante="cuerpo" color={colores.tinta2} style={{ flex: 1, fontFamily: 'Urbanist_600SemiBold' }}>
              {resumenClinica(clinica)}
            </Texto>
            <BotonTarjeta texto="Ver clínica" icono={Building2} activo={Boolean(hovered || focused)} />
          </View>
        </>
      )}
    </Pressable>
  );
}

/** Farmacia, laboratorio o centro de imagen en la rejilla de la web. */
export function TarjetaLugar({ lugar, ancho }: { lugar: Establecimiento; ancho?: number }) {
  return (
    <View style={[estilos.tarjeta, ancho ? { width: ancho } : null]}>
      <Pressable
        onPress={() => abrirLugar(lugar.slug)}
        accessibilityRole="link"
        accessibilityLabel={`${lugar.nombre}, ver ficha`}
        style={{ gap: 16 }}>
        <Portada tipo={lugar.tipo} nombre={lugar.nombre} id={lugar.slug} fotoUrl={lugar.fotoUrl} />
        <View style={estilos.cuerpo}>
          <Texto variante="subtitulo" numberOfLines={2}>
            {lugar.nombre}
          </Texto>
          {lugar.ciudad ? (
            <Texto variante="cuerpo" color={colores.aguaTexto} style={{ fontFamily: 'Urbanist_600SemiBold' }}>
              {lugar.ciudad}
            </Texto>
          ) : null}
        </View>
      </Pressable>
      <View style={[estilos.cuerpo, { gap: 10 }]}>
        <View style={estilos.lugar}>
          <MapPin size={17} color={colores.tenue} strokeWidth={1.9} />
          <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={2} style={{ flexShrink: 1 }}>
            {lugar.direccion}
          </Texto>
        </View>
        {lugar.horario ? (
          <View style={estilos.lugar}>
            <Clock3 size={17} color={colores.tenue} strokeWidth={1.9} />
            <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={2} style={{ flexShrink: 1 }}>
              {lugar.horario}
            </Texto>
          </View>
        ) : null}
      </View>
      <View style={[estilos.pie, { flexWrap: 'wrap' }]}>
        <BotonTarjeta texto="Cómo llegar" claro lleno icono={Navigation} onPress={() => abrirRuta(lugar.lat, lugar.lng)} />
        <BotonTarjeta texto="Ver ficha" lleno icono={lugar.tipo === 'farmacia' ? Pill : lugar.tipo === 'imagen' ? ScanLine : FlaskConical} onPress={() => abrirLugar(lugar.slug)} />
      </View>
    </View>
  );
}

const estilos = crearEstilos(() => ({
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.linea,
    padding: 12,
    paddingBottom: 14,
    gap: 16,
    ...sombras.tarjeta,
    shadowOpacity: 0.05,
  },
  cuerpo: { gap: 6, paddingHorizontal: 4 },
  lugar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pie: {
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    paddingTop: 14,
    marginHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacios.sm,
    marginTop: 'auto',
  },
}));
