import { router } from 'expo-router';
import { Building2, CalendarPlus, Clock, Home, MapPin, Stethoscope, UserRound, Wallet, Zap } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import type { MedicoListado, ProximaHora, TasaBcv } from '@/api/cliente';
import { crearEstilos } from '@/tema/estilos';
import { bordeVidrio, colores, ES_APP, fuentes, lavadoDe, sombras, tintaLavado } from '@/tema/tokens';
import { cuandoAmigable, diaHablado, distancia, formatoFechaHora, horaHablada } from '@/util/fechas';
import { formatoPrecio, precioHablado } from '@/util/precio';
import { Texto } from './base';
import { BotonTarjeta } from './boton-tarjeta';
import { fotoValida, iniciales } from './directorio/portada';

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
        borderWidth: ES_APP ? 0 : tamano > 40 ? 3 : 2,
        borderColor: '#FFFFFF',
        backgroundColor: lavadoDe(id),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Texto
        variante={tamano > 56 ? 'subtitulo' : 'encabezado'}
        color={tintaLavado}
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

/** Foto del médico en círculo con aro blanco; si no hay foto, sus iniciales. */
function Avatar({ medico, tamano }: { medico: MedicoListado; tamano: number }) {
  const [fallo, setFallo] = useState(false);
  if (fotoValida(medico.fotoUrl) && !fallo) {
    return (
      <View style={[estilos.aro, { width: tamano, height: tamano, borderRadius: tamano / 2 }]}>
        <Image
          source={{ uri: medico.fotoUrl }}
          accessibilityLabel={`Foto de ${medico.nombre}`}
          resizeMode="cover"
          onError={() => setFallo(true)}
          style={{ width: '100%', height: '100%', borderRadius: tamano / 2 }}
        />
      </View>
    );
  }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.aro, { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: 'rgba(255,255,255,0.75)' }]}>
      <Texto variante="titulo" color={colores.tinta} style={{ fontSize: tamano * 0.32, lineHeight: tamano * 0.4, letterSpacing: 1 }}>
        {iniciales(medico.nombre) || '?'}
      </Texto>
    </View>
  );
}

/** Casilla pequeña con etiqueta arriba y el dato debajo (día, hora). */
function Casilla({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.casilla}>
      <Texto variante="etiqueta" color={colores.aguaTexto}>
        {etiqueta}
      </Texto>
      <Texto variante="encabezado" numberOfLines={1} style={{ fontSize: 15, lineHeight: 20 }}>
        {valor}
      </Texto>
    </View>
  );
}

/** Dónde atiende, en una línea: la zona si la tarjeta es a domicilio; si no, la clínica o el consultorio. */
function lugarDe(medico: MedicoListado): string {
  if (medico.modalidad === 'domicilio') {
    return `A domicilio${medico.ciudad ? ` en ${medico.ciudad}` : ''}${medico.radioKm ? ` · hasta ${medico.radioKm} km` : ''}`;
  }
  return medico.clinicaNombre ?? medico.consultorioNombre;
}

/**
 * Tarjeta de médico de la web: arriba un bloque de su color con la foto o las iniciales, el nombre y la
 * especialidad; debajo dónde atiende y cuánto cuesta, la próxima hora libre en dos casillas (día y hora)
 * y el botón de reservar.
 */
export function TarjetaMedico({ medico, tasa, ancho }: { medico: MedicoListado; tasa: TasaBcv | null; ancho?: number }) {
  const precio = formatoPrecio(medico.precioUsd, tasa);
  const lejos = distancia(medico.distanciaMetros);
  const [principal, ...otras] = medico.especialidades.length > 0 ? medico.especialidades : [medico.profesion];
  const casa = medico.modalidad === 'domicilio';
  const lugar = lugarDe(medico);
  const extra = casa
    ? null
    : medico.aDomicilio
      ? 'también a domicilio'
      : (lejos ?? (medico.ciudad && !lugar.includes(medico.ciudad) ? medico.ciudad : null));
  const IconoLugar = casa ? Home : medico.clinicaNombre ? Building2 : MapPin;
  const [dia, hora] = medico.proximaHora ? cuandoAmigable(medico.proximaHora.inicio).split(' · ') : [];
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
      {({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => (
        <>
          <View style={[estilos.cabeza, { backgroundColor: lavadoDe(medico.medicoId) }]}>
            <View style={estilos.marca} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Stethoscope size={150} color={colores.tinta} strokeWidth={1.2} style={{ opacity: 0.06 }} />
            </View>
            <Avatar medico={medico} tamano={84} />
            <Texto variante="subtitulo" numberOfLines={2} style={{ textAlign: 'center', marginTop: 6 }}>
              {medico.nombre}
            </Texto>
            <View style={estilos.especialidad}>
              <Stethoscope size={14} color={colores.aguaTexto} strokeWidth={2.2} />
              <Texto variante="cuerpoSm" color={colores.tinta} numberOfLines={1} style={{ fontFamily: 'Urbanist_600SemiBold', flexShrink: 1 }}>
                {principal}
                {otras.length > 0 ? <Texto variante="cuerpoSm" color={colores.tenue}>{` +${otras.length}`}</Texto> : null}
              </Texto>
            </View>
          </View>

          <View style={estilos.datos}>
            <View style={estilos.dato}>
              <IconoLugar size={16} color={colores.tenue} strokeWidth={1.9} />
              <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={1} style={{ flexShrink: 1 }}>
                {lugar}
                {extra ? <Texto variante="cuerpoSm" color={colores.tenue}>{` · ${extra}`}</Texto> : null}
              </Texto>
            </View>
            <View style={estilos.dato}>
              <Wallet size={16} color={colores.tenue} strokeWidth={1.9} />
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

          {medico.proximaHora ? (
            <View style={estilos.casillas}>
              <Casilla etiqueta="Próximo día" valor={dia ?? ''} />
              <Casilla etiqueta="Hora" valor={hora ?? ''} />
            </View>
          ) : (
            <View style={[estilos.casilla, { backgroundColor: colores.superficie2, borderColor: colores.superficie2 }]}>
              <Texto variante="etiqueta" color={colores.tenue}>
                Sin horas en 14 días
              </Texto>
              <Texto variante="encabezado" style={{ fontSize: 15, lineHeight: 20 }}>
                Ver el perfil
              </Texto>
            </View>
          )}

          {/* En una fila: así el botón «lleno» se estira a lo ancho y no a lo alto. */}
          <View style={{ flexDirection: 'row', marginTop: 2 }}>
            <BotonTarjeta
              texto={medico.proximaHora ? 'Reservar' : 'Ver perfil'}
              icono={medico.proximaHora ? CalendarPlus : UserRound}
              claro={!medico.proximaHora}
              activo={Boolean(hovered || focused)}
              lleno
            />
          </View>
        </>
      )}
    </Pressable>
  );
}

/** Un médico en las listas de la app: una tarjeta de vidrio que se toca entera. */
export function FilaMedico({ medico, tasa }: { medico: MedicoListado; tasa: TasaBcv | null }) {
  const lejos = distancia(medico.distanciaMetros);
  const lugar = lugarDe(medico);
  const h = medico.proximaHora ? horaHablada(medico.proximaHora.inicio) : null;
  const proxima = medico.proximaHora && h ? `${diaHablado(medico.proximaHora.inicio)}, ${h.reloj} ${h.parte}` : 'Sin horas por ahora';
  const precio = medico.precioUsd === null ? null : precioHablado(medico.precioUsd, tasa);
  return (
    <Pressable
      // Si la fila es de su servicio a domicilio, la ficha abre con esa opción elegida.
      onPress={() =>
        router.push({
          pathname: '/medico/[id]',
          params: { id: medico.medicoId, ...(medico.modalidad === 'domicilio' && { mc: medico.medicoConsultorioId }) },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={[medico.nombre, lineaEspecialidad(medico), lugar, proxima, precio].filter(Boolean).join(', ')}
      style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
      <Iniciales nombre={medico.nombre} id={medico.medicoId} tamano={56} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="encabezado">{medico.nombre}</Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {lineaEspecialidad(medico)}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {lugar}
          {lejos && medico.modalidad !== 'domicilio' ? ` · ${lejos}` : ''}
        </Texto>
        <Texto variante="cuerpo" color={h ? colores.tinta : colores.tenue} style={{ fontFamily: fuentes.semi, marginTop: 4 }}>
          {proxima}
        </Texto>
        {precio ? <Texto variante="cuerpoSm">{precio}</Texto> : null}
      </View>
    </Pressable>
  );
}

const estilos = crearEstilos(() => ({
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colores.linea,
    padding: 10,
    paddingBottom: 14,
    gap: 14,
    ...sombras.tarjeta,
    shadowOpacity: 0.06,
    transitionProperty: 'transform, box-shadow, border-color',
    transitionDuration: '220ms',
  } as never,
  tarjetaEncima: {
    transform: [{ translateY: -4 }],
    borderColor: colores.aguaBorde,
    shadowOpacity: 0.16,
    shadowRadius: 28,
  },
  cabeza: {
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    gap: 4,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  marca: { position: 'absolute', right: -34, bottom: -40, transform: [{ rotate: '-12deg' }] },
  aro: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#0E2A47',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  especialidad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  // Crece para que el botón quede abajo cuando la fila tiene tarjetas más altas, pero nunca se encoge.
  datos: { gap: 10, flexGrow: 1, flexShrink: 0, paddingHorizontal: 6, paddingTop: 2 },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  casillas: { flexDirection: 'row', gap: 8 },
  casilla: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie2,
  },
  fila: {
    flexDirection: 'row',
    gap: 14,
    padding: 18,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
  },
}));
