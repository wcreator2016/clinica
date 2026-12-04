import { router } from 'expo-router';
import { ArrowRight, Building2, ChevronRight, Clock, MapPin, Wallet, Zap } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MedicoListado, ProximaHora, TasaBcv } from '@/api/cliente';
import { colores, espacios, lavadoDe, radios, sombras } from '@/tema/tokens';
import { cuandoAmigable, distancia, formatoFechaHora } from '@/util/fechas';
import { formatoPrecio } from '@/util/precio';
import { Texto } from './base';

/** Iniciales sobre el lavado: nunca una foto de archivo (DESIGN.md). */
export function Iniciales({ nombre, id, tamano = 72 }: { nombre: string; id: string; tamano?: number }) {
  const iniciales = nombre
    .replace(/^(dr|dra)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: tamano,
        height: tamano,
        borderRadius: tamano / 2,
        borderWidth: tamano > 40 ? 3 : 2,
        borderColor: '#FFFFFF',
        backgroundColor: lavadoDe(id),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Texto
        variante={tamano > 56 ? 'subtitulo' : 'encabezado'}
        color={colores.tinta2}
        style={tamano < 48 ? { fontSize: 14 } : undefined}>
        {iniciales}
      </Texto>
    </View>
  );
}

const abrirPerfil = (medicoId: string) => router.push({ pathname: '/medico/[id]', params: { id: medicoId } });

/** «Próxima: jue. 4 dic., 9:00 a. m.» o el aviso de que no hay horas. */
export function TextoProximaHora({
  proxima,
  centrado,
  apilado,
}: {
  proxima: ProximaHora | null;
  centrado?: boolean;
  /** En la tarjeta de la web: etiqueta arriba y fecha debajo, para que no se corte. */
  apilado?: boolean;
}) {
  if (!proxima) {
    return (
      <Texto variante="cuerpoSm" color={colores.tenue} style={centrado ? { textAlign: 'center' } : undefined}>
        Sin horas en 14 días
      </Texto>
    );
  }
  const Icono = proxima.tipo === 'automatica' ? Zap : Clock;
  if (apilado) {
    return (
      <View style={{ flexShrink: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icono size={13} color={colores.aguaTexto} strokeWidth={2} />
          <Texto variante="etiqueta" color={colores.tenue}>
            Próxima hora
          </Texto>
        </View>
        <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={1}>
          {formatoFechaHora(proxima.inicio)}
        </Texto>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
      <Icono size={14} color={colores.aguaTexto} strokeWidth={2} />
      <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={1} style={{ flexShrink: 1 }}>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          Próxima{' '}
        </Texto>
        {formatoFechaHora(proxima.inicio)}
      </Texto>
    </View>
  );
}

function lineaEspecialidad(m: Pick<MedicoListado, 'especialidades' | 'profesion'>) {
  return m.especialidades.length > 0 ? m.especialidades.join(' · ') : m.profesion;
}

/** Iniciales en un cuadrado redondeado sobre el lavado del médico (tarjetas de la web). */
function Avatar({ nombre, id }: { nombre: string; id: string }) {
  const iniciales = nombre
    .replace(/^(dr|dra)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.avatar, { backgroundColor: lavadoDe(id) }]}>
      <Texto variante="encabezado" color={colores.tinta} style={{ fontSize: 18, letterSpacing: 0.5 }}>
        {iniciales}
      </Texto>
    </View>
  );
}

/** Tarjeta de médico de la web: quién es, dónde atiende, cuánto cuesta y cuándo hay hora. */
export function TarjetaMedico({ medico, tasa, ancho }: { medico: MedicoListado; tasa: TasaBcv | null; ancho?: number }) {
  const precio = formatoPrecio(medico.precioUsd, tasa);
  const lejos = distancia(medico.distanciaMetros);
  const [principal, ...otras] = medico.especialidades.length > 0 ? medico.especialidades : [medico.profesion];
  const lugar = medico.clinicaNombre ?? medico.consultorioNombre;
  const extra = lejos ?? (medico.ciudad && !lugar.includes(medico.ciudad) ? medico.ciudad : null);
  const IconoLugar = medico.clinicaNombre ? Building2 : MapPin;
  return (
    <Pressable
      onPress={() => abrirPerfil(medico.medicoId)}
      accessibilityRole="link"
      accessibilityLabel={`${medico.nombre}, ${lineaEspecialidad(medico)}, ${lugar}. Ver horas`}
      style={({ hovered, pressed }) => [
        estilos.tarjeta,
        ancho ? { width: ancho } : null,
        hovered && estilos.tarjetaEncima,
        pressed && { transform: [{ scale: 0.99 }] },
      ]}>
      <View style={estilos.cabecera}>
        <Avatar nombre={medico.nombre} id={medico.medicoId} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Texto variante="encabezado" numberOfLines={2} style={{ lineHeight: 22 }}>
            {medico.nombre}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.aguaTexto} numberOfLines={1} style={{ fontFamily: 'Urbanist_600SemiBold' }}>
            {principal}
            {otras.length > 0 ? (
              <Texto variante="cuerpoSm" color={colores.tenue}>
                {' '}
                +{otras.length}
              </Texto>
            ) : null}
          </Texto>
        </View>
      </View>

      <View style={estilos.datos}>
        <View style={estilos.dato}>
          <IconoLugar size={15} color={colores.tenue} strokeWidth={1.9} />
          <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={1} style={{ flexShrink: 1 }}>
            {lugar}
            {extra ? <Texto variante="cuerpoSm" color={colores.tenue}>{` · ${extra}`}</Texto> : null}
          </Texto>
        </View>
        <View style={estilos.dato}>
          <Wallet size={15} color={colores.tenue} strokeWidth={1.9} />
          {precio ? (
            <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={1} style={{ flexShrink: 1 }}>
              <Texto variante="cuerpoSm" style={{ fontFamily: 'Urbanist_700Bold' }}>
                {precio.usd}
              </Texto>
              {precio.bs ? <Texto variante="cuerpoSm" color={colores.tenue}>{` · ${precio.bs}`}</Texto> : null}
            </Texto>
          ) : (
            <Texto variante="cuerpoSm" color={colores.tenue}>
              Precio a consultar
            </Texto>
          )}
        </View>
      </View>

      <View style={[estilos.cita, !medico.proximaHora && { backgroundColor: colores.superficie2 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto variante="etiqueta" color={medico.proximaHora ? colores.aguaTexto : colores.tenue}>
            {medico.proximaHora ? 'Próxima hora libre' : 'Sin horas en 14 días'}
          </Texto>
          <Texto variante="encabezado" numberOfLines={1} style={{ fontSize: 15, lineHeight: 20 }}>
            {medico.proximaHora ? cuandoAmigable(medico.proximaHora.inicio) : 'Ver el perfil'}
          </Texto>
        </View>
        <View style={estilos.reservar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Texto variante="encabezado" color={colores.sobreTinta} style={{ fontSize: 15 }}>
            {medico.proximaHora ? 'Reservar' : 'Ver'}
          </Texto>
          <ArrowRight size={16} color={colores.agua} strokeWidth={2.4} />
        </View>
      </View>
    </Pressable>
  );
}

/** Fila compacta de médico para la app móvil (DESIGN.md, Web y app móvil). */
export function FilaMedico({ medico, tasa }: { medico: MedicoListado; tasa: TasaBcv | null }) {
  const precio = formatoPrecio(medico.precioUsd, tasa);
  const lejos = distancia(medico.distanciaMetros);
  return (
    <Pressable
      onPress={() => abrirPerfil(medico.medicoId)}
      accessibilityRole="button"
      accessibilityLabel={`${medico.nombre}, ${lineaEspecialidad(medico)}, ${medico.consultorioNombre}. Ver horas`}
      style={({ pressed }) => [estilos.fila, pressed && { backgroundColor: colores.superficie2 }]}>
      <Iniciales nombre={medico.nombre} id={medico.medicoId} tamano={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="encabezado" numberOfLines={1}>
          {medico.nombre}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
          {lineaEspecialidad(medico)}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
          {medico.consultorioNombre}
          {lejos ? ` · ${lejos}` : ''} · {precio ? precio.usd : 'Consultar precio'}
        </Texto>
        <TextoProximaHora proxima={medico.proximaHora} />
      </View>
      <ChevronRight size={20} color={colores.tenue} strokeWidth={1.9} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.linea,
    padding: 16,
    gap: 14,
    ...sombras.tarjeta,
    shadowOpacity: 0.05,
    transitionProperty: 'transform, box-shadow, border-color',
    transitionDuration: '200ms',
  } as never,
  tarjetaEncima: {
    transform: [{ translateY: -3 }],
    borderColor: colores.aguaBorde,
    shadowOpacity: 0.14,
    shadowRadius: 26,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  datos: { gap: 8, flex: 1 },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  cita: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    paddingLeft: 14,
    borderRadius: radios.md,
    backgroundColor: colores.aguaSuave,
  },
  reservar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colores.tinta,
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
