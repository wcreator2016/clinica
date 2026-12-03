import { router } from 'expo-router';
import { Building2, ChevronRight, Clock, MapPin, Zap } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MedicoListado, ProximaHora, TasaBcv } from '@/api/cliente';
import { colores, espacios, lavadoDe, radios, sombras } from '@/tema/tokens';
import { distancia, formatoFechaHora } from '@/util/fechas';
import { formatoPrecio } from '@/util/precio';
import { Boton, Texto } from './base';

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

/** Tarjeta de médico de la web (rejilla estilo Curava, DESIGN.md). */
export function TarjetaMedico({ medico, tasa, ancho }: { medico: MedicoListado; tasa: TasaBcv | null; ancho?: number }) {
  const precio = formatoPrecio(medico.precioUsd, tasa);
  const lejos = distancia(medico.distanciaMetros);
  return (
    <Pressable
      onPress={() => abrirPerfil(medico.medicoId)}
      accessibilityRole="link"
      accessibilityLabel={`${medico.nombre}, ${lineaEspecialidad(medico)}, ${medico.consultorioNombre}. Ver horas`}
      style={({ hovered, pressed }) => [
        estilos.tarjeta,
        ancho ? { width: ancho } : null,
        hovered && { transform: [{ translateY: -2 }] },
        pressed && { opacity: 0.94 },
      ]}>
      <View style={[estilos.lavado, { backgroundColor: lavadoDe(medico.medicoId) }]}>
        <Iniciales nombre={medico.nombre} id={medico.medicoId} />
      </View>
      <View style={estilos.datos}>
        <Texto variante="encabezado" style={{ textAlign: 'center' }} numberOfLines={2}>
          {medico.nombre}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue} style={{ textAlign: 'center' }} numberOfLines={2}>
          {lineaEspecialidad(medico)}
        </Texto>
        <Texto variante="cuerpoSm" style={{ textAlign: 'center', marginTop: 6 }}>
          {precio ? (
            <>
              <Texto variante="cuerpoSm" style={{ fontFamily: 'Urbanist_700Bold' }}>
                {precio.usd}
              </Texto>
              {precio.bs ? (
                <Texto variante="cuerpoSm" color={colores.tenue}>
                  {' '}
                  · {precio.bs}
                </Texto>
              ) : null}
            </>
          ) : (
            <Texto variante="cuerpoSm" color={colores.tenue}>
              Consultar precio
            </Texto>
          )}
        </Texto>
        <View style={estilos.lugar}>
          <MapPin size={14} color={colores.tenue} strokeWidth={1.9} />
          <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1} style={{ flexShrink: 1 }}>
            {medico.consultorioNombre}
            {lejos ? ` · ${lejos}` : medico.ciudad && !medico.consultorioNombre.includes(medico.ciudad) ? ` · ${medico.ciudad}` : ''}
          </Texto>
        </View>
        {medico.clinicaNombre ? (
          <View style={estilos.chipClinica}>
            <Building2 size={13} color={colores.aguaTexto} strokeWidth={2} />
            <Texto variante="etiqueta" color={colores.aguaTexto} numberOfLines={1}>
              {medico.clinicaNombre}
            </Texto>
          </View>
        ) : null}
      </View>
      <View style={estilos.pie}>
        <View style={{ flex: 1 }}>
          <TextoProximaHora proxima={medico.proximaHora} apilado />
        </View>
        <Boton titulo="Reservar" onPress={() => abrirPerfil(medico.medicoId)} compacto soloVisual />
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
    padding: 12,
    ...sombras.tarjeta,
  },
  lavado: { height: 96, borderRadius: radios.md, alignItems: 'center', justifyContent: 'center' },
  datos: { paddingVertical: 12, paddingHorizontal: 4, gap: 2, alignItems: 'center', flex: 1 },
  lugar: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, maxWidth: '100%' },
  chipClinica: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radios.completo,
    backgroundColor: colores.aguaSuave,
    maxWidth: '100%',
  },
  pie: {
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacios.sm,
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
