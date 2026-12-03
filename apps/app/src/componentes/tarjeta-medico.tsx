import { router } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MedicoListado } from '@/api/cliente';
import { colores, espacios, lavadoDe, radios, sombras } from '@/tema/tokens';
import { distancia } from '@/util/fechas';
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
        borderWidth: 3,
        borderColor: '#FFFFFF',
        backgroundColor: lavadoDe(id),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Texto variante={tamano > 56 ? 'subtitulo' : 'encabezado'} color={colores.tinta2}>
        {iniciales}
      </Texto>
    </View>
  );
}

export function TarjetaMedico({ medico }: { medico: MedicoListado }) {
  const abrir = () =>
    router.push({
      pathname: '/medico/[id]',
      params: {
        id: medico.medicoConsultorioId,
        nombre: medico.nombre,
        consultorio: medico.consultorioNombre,
        especialidades: medico.especialidades.join(', '),
      },
    });
  const lejos = distancia(medico.distanciaMetros);
  return (
    <Pressable
      onPress={abrir}
      accessibilityRole="button"
      accessibilityLabel={`${medico.nombre}, ${medico.especialidades.join(', ')}, ${medico.consultorioNombre}. Ver horas`}
      style={({ pressed }) => [estilos.tarjeta, pressed && { opacity: 0.92 }]}>
      <View style={[estilos.lavado, { backgroundColor: lavadoDe(medico.medicoId) }]}>
        <Iniciales nombre={medico.nombre} id={medico.medicoId} />
      </View>
      <View style={estilos.datos}>
        <Texto variante="encabezado" style={{ textAlign: 'center' }}>
          {medico.nombre}
        </Texto>
        {medico.especialidades.length > 0 ? (
          <Texto variante="cuerpoSm" color={colores.tenue} style={{ textAlign: 'center' }}>
            {medico.especialidades.join(' · ')}
          </Texto>
        ) : null}
        <View style={estilos.lugar}>
          <MapPin size={16} color={colores.tenue} strokeWidth={1.9} />
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {medico.consultorioNombre}
            {lejos ? ` · ${lejos}` : ''}
          </Texto>
        </View>
      </View>
      <View style={estilos.pie}>
        <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
          {medico.direccion}
        </Texto>
        <Boton titulo="Ver horas" onPress={abrir} compacto soloVisual />
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: colores.superficie, borderRadius: radios.lg, padding: espacios.md, ...sombras.tarjeta },
  lavado: { height: 96, borderRadius: radios.md, alignItems: 'center', justifyContent: 'center' },
  datos: { paddingVertical: 12, gap: 2, alignItems: 'center' },
  lugar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  pie: {
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacios.sm,
  },
});
