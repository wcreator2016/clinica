import { router } from 'expo-router';
import { Building2, ChevronRight, Clock3, FlaskConical, MapPin, Navigation, Pill, ScanLine } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ClinicaListada, Establecimiento } from '@/api/cliente';
import { colores, espacios, radios, sombras } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';
import { Texto } from '../base';
import { BotonTarjeta } from '../boton-tarjeta';
import { Portada } from './portada';

function Icono({ tipo }: { tipo: 'clinica' | 'farmacia' | 'laboratorio' | 'imagen' }) {
  const Elegido = tipo === 'clinica' ? Building2 : tipo === 'farmacia' ? Pill : tipo === 'imagen' ? ScanLine : FlaskConical;
  return (
    <View style={estilos.icono}>
      <Elegido size={22} color={colores.aguaTexto} strokeWidth={1.9} />
    </View>
  );
}

function resumenClinica(c: ClinicaListada) {
  const partes = [
    `${c.sedes} ${c.sedes === 1 ? 'sede' : 'sedes'}`,
    `${c.medicos} ${c.medicos === 1 ? 'médico' : 'médicos'}`,
  ];
  return partes.join(' · ');
}

const abrirClinica = (slug: string) => router.push({ pathname: '/clinica/[slug]', params: { slug } });
const abrirLugar = (slug: string) => router.push({ pathname: '/lugar/[slug]', params: { slug } });

/** Clínica en la rejilla web o como fila en el móvil. */
export function TarjetaClinica({ clinica, compacta, ancho }: { clinica: ClinicaListada; compacta?: boolean; ancho?: number }) {
  if (compacta) {
    return (
      <Pressable
        onPress={() => abrirClinica(clinica.slug)}
        accessibilityRole="button"
        accessibilityLabel={`${clinica.nombre}, ${resumenClinica(clinica)}`}
        style={({ pressed }) => [estilos.fila, pressed && { backgroundColor: colores.superficie2 }]}>
        <Icono tipo="clinica" />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="encabezado" numberOfLines={1}>
            {clinica.nombre}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
            {[clinica.ciudades.join(', '), resumenClinica(clinica)].filter(Boolean).join(' · ')}
          </Texto>
        </View>
        <ChevronRight size={20} color={colores.tenue} strokeWidth={1.9} />
      </Pressable>
    );
  }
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

/** Farmacia, laboratorio o centro de imagen en la rejilla web o como fila en el móvil. */
export function TarjetaLugar({ lugar, compacta, ancho }: { lugar: Establecimiento; compacta?: boolean; ancho?: number }) {
  if (compacta) {
    return (
      <Pressable
        onPress={() => abrirLugar(lugar.slug)}
        accessibilityRole="button"
        accessibilityLabel={`${lugar.nombre}, ${lugar.direccion}`}
        style={({ pressed }) => [estilos.fila, pressed && { backgroundColor: colores.superficie2 }]}>
        <Icono tipo={lugar.tipo} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="encabezado" numberOfLines={1}>
            {lugar.nombre}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
            {lugar.direccion}
          </Texto>
        </View>
        <ChevronRight size={20} color={colores.tenue} strokeWidth={1.9} />
      </Pressable>
    );
  }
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

const estilos = StyleSheet.create({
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
  icono: {
    width: 48,
    height: 48,
    borderRadius: radios.md,
    backgroundColor: colores.aguaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: espacios.md,
    backgroundColor: colores.superficie,
  },
});
