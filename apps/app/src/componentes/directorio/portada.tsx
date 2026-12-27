import { Building2, FlaskConical, type LucideIcon, Pill, ScanLine, Stethoscope } from 'lucide-react-native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { URL_API } from '@/api/cliente';
import { crearEstilos } from '@/tema/estilos';
import { colores, lavadoDe, lavados } from '@/tema/tokens';
import { Texto } from '../base';

export type TipoFicha = 'medico' | 'clinica' | 'farmacia' | 'laboratorio' | 'imagen';

const tipos: Record<TipoFicha, { icono: LucideIcon; etiqueta: string; lavado: string }> = {
  medico: { icono: Stethoscope, etiqueta: 'Médico', lavado: lavados[0] },
  clinica: { icono: Building2, etiqueta: 'Clínica', lavado: lavados[3] },
  farmacia: { icono: Pill, etiqueta: 'Farmacia', lavado: lavados[1] },
  laboratorio: {
    icono: FlaskConical,
    etiqueta: 'Laboratorio',
    lavado: lavados[2],
  },
  imagen: { icono: ScanLine, etiqueta: 'Centro de imagen', lavado: lavados[4] },
};

/** Solo https o las fotos que sirve nuestra API: la foto la sube el propio profesional o establecimiento. */
export const fotoValida = (url: string | null | undefined): url is string =>
  !!url && (/^https:\/\/\S+$/i.test(url) || url.startsWith(`${URL_API}/archivos/`));

export function iniciales(nombre: string) {
  return nombre
    .replace(/^(dr|dra)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

/**
 * Parte de arriba de cada tarjeta del directorio: la foto o el logo que sube cada uno y, mientras no
 * haya, una portada con su color, el icono de lo que es y las iniciales o el icono grande. Nunca una
 * foto de archivo (DESIGN.md).
 */
export function Portada({
  tipo,
  nombre,
  id,
  fotoUrl,
  alto = 168,
  etiqueta,
}: {
  tipo: TipoFicha;
  nombre: string;
  /** Para que el mismo médico tenga siempre el mismo color. */
  id: string;
  fotoUrl?: string | null;
  alto?: number;
  /** Texto de la etiqueta de arriba; por defecto, el tipo. */
  etiqueta?: string;
}) {
  const [fallo, setFallo] = useState(false);
  const t = tipos[tipo];
  const Icono = t.icono;
  const fondo = tipo === 'medico' ? lavadoDe(id) : t.lavado;
  const conFoto = fotoValida(fotoUrl) && !fallo;

  return (
    <View style={[estilos.portada, { height: alto, backgroundColor: fondo }]}>
      {conFoto ? (
        <Image
          source={{ uri: fotoUrl }}
          accessibilityLabel={`Foto de ${nombre}`}
          resizeMode="cover"
          onError={() => setFallo(true)}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <View style={estilos.centro} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {/* Fondo: el icono enorme y tenue, como una marca de agua. */}
          <View style={estilos.marca}>
            <Icono size={alto * 1.05} color={colores.tinta} strokeWidth={1.2} style={{ opacity: 0.07 }} />
          </View>
          {/* Las iniciales distinguen a cada uno; el médico en círculo, los lugares en cuadrado. */}
          <View
            style={[
              estilos.sello,
              {
                width: alto * 0.52,
                height: alto * 0.52,
                borderRadius: tipo === 'medico' ? alto * 0.26 : alto * 0.15,
              },
            ]}>
            <Texto
              variante="titulo"
              color={colores.tinta}
              style={{
                fontSize: alto * 0.19,
                lineHeight: alto * 0.24,
                letterSpacing: 1,
              }}>
              {iniciales(
                nombre.replace(
                  /^(cl[ií]nica|centro m[ée]dico|farmacia|botica|laboratorio( cl[ií]nico)?|centro de diagn[óo]stico|centro de imagen|centro de rayos x|unidad de ecograf[íi]a|radiolog[íi]a|policl[ií]nica|unidad m[ée]dica)\s+/i,
                  '',
                ),
              ) || '?'}
            </Texto>
          </View>
        </View>
      )}
      <View style={estilos.etiqueta}>
        <Icono size={13} color={colores.tinta} strokeWidth={2.2} />
        <Texto variante="etiqueta" color={colores.tinta} style={{ letterSpacing: 0.2 }}>
          {etiqueta ?? t.etiqueta}
        </Texto>
      </View>
    </View>
  );
}

const estilos = crearEstilos(() => ({
  portada: { position: 'relative', overflow: 'hidden', borderRadius: 18 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  marca: {
    position: 'absolute',
    right: -24,
    bottom: -30,
    transform: [{ rotate: '-12deg' }],
  },
  sello: {
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0E2A47',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  etiqueta: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.88)',
  },
}));
