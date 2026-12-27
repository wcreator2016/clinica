import * as Location from 'expo-location';
import { Home, LocateFixed, Plus, RotateCw, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Direccion } from '@/api/cliente';
import { Boton, Campo, Tarjeta, Texto } from '@/componentes/base';
import { ElegirLugar } from '@/componentes/elegir-lugar';
import { dentroDeZona, distanciaKm } from '@/datos/reserva-logica';
import { colores, ES_APP, espacios, radios } from '@/tema/tokens';

type Punto = { lat: number; lng: number };
type Zona = Punto & { radioKm: number | null };

/**
 * Paso «¿Dónde te atienden?» de la reserva a domicilio en la app (Android e iOS): elegir una dirección
 * guardada o añadir una nueva. La casa se marca con la ubicación del teléfono («Estoy en casa») o en el
 * mapa, si se pide desde otro sitio. Sin sesión solo avisa: la dirección se pide después de entrar.
 */
export function DireccionDomicilioNativa({
  conSesion,
  direcciones,
  errorCarga,
  onReintentar,
  elegida,
  onElegir,
  onAgregar,
  zona,
  ciudad,
}: {
  conSesion: boolean;
  direcciones: Direccion[] | null;
  /** No se pudieron cargar las direcciones (no es lo mismo que no tener ninguna). */
  errorCarga: boolean;
  onReintentar: () => void;
  elegida: string | null;
  onElegir: (id: string) => void;
  onAgregar: (d: Omit<Direccion, 'id'>) => Promise<string | null>;
  zona: Zona | null;
  ciudad: string | null;
}) {
  const [formulario, setFormulario] = useState(false);
  const radio = zona?.radioKm ?? null;

  if (!conSesion) {
    return (
      <Tarjeta>
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          Te atiende en tu casa{ciudad ? `, en ${ciudad}` : ''}
          {radio ? ` (hasta ${radio} km)` : ''}. Al reservar te pediremos la dirección.
        </Texto>
      </Tarjeta>
    );
  }
  if (errorCarga && direcciones === null) {
    return (
      <Tarjeta style={{ gap: espacios.sm }}>
        <View style={estilos.aviso} accessibilityRole="alert">
          <TriangleAlert size={18} color="#7A4F00" strokeWidth={2.2} />
          <Texto variante="cuerpoSm" color="#7A4F00" style={{ flexShrink: 1 }}>
            No pudimos cargar tus direcciones. Revisa tu conexión e inténtalo de nuevo.
          </Texto>
        </View>
        <Boton titulo="Reintentar" icono={RotateCw} variante="secundario" compacto onPress={onReintentar} />
      </Tarjeta>
    );
  }
  if (direcciones === null) {
    return (
      <Tarjeta>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          Cargando tus direcciones…
        </Texto>
      </Tarjeta>
    );
  }

  const fuera = (d: Direccion) => !dentroDeZona(d, zona);
  const elegidaFuera = direcciones.some((d) => d.id === elegida && fuera(d));
  const mostrarFormulario = formulario || direcciones.length === 0;

  return (
    <View style={{ gap: espacios.sm }}>
      {direcciones.length > 0 ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Tus direcciones" style={{ gap: espacios.sm }}>
          {direcciones.map((d) => {
            const activa = d.id === elegida;
            const esFuera = fuera(d);
            return (
              <Pressable
                key={d.id}
                onPress={() => onElegir(d.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: activa }}
                accessibilityLabel={`${d.nombre}, ${d.direccion}${esFuera ? ', fuera de cobertura' : ''}`}
                style={[estilos.opcion, activa && estilos.opcionActiva, esFuera && activa && estilos.opcionFuera]}>
                <Home size={18} color={colores.tinta} strokeWidth={2} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Texto variante="encabezado" style={{ fontSize: 20 }}>
                    {d.nombre}
                  </Texto>
                  <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
                    {d.direccion}
                  </Texto>
                </View>
                {esFuera ? (
                  <View style={estilos.sello}>
                    <Texto variante="etiqueta" color="#7A4F00">
                      Fuera de cobertura
                    </Texto>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {elegidaFuera ? (
        <View style={estilos.aviso} accessibilityRole="alert">
          <TriangleAlert size={18} color="#7A4F00" strokeWidth={2.2} />
          <Texto variante="cuerpoSm" color="#7A4F00" style={{ flexShrink: 1 }}>
            Esta dirección queda fuera de la zona del profesional{radio ? ` (hasta ${radio} km${ciudad ? ` en ${ciudad}` : ''})` : ''}.
            Elige otra dirección u otro profesional a domicilio.
          </Texto>
        </View>
      ) : null}

      {mostrarFormulario ? (
        <NuevaDireccion
          primera={direcciones.length === 0}
          ciudad={ciudad}
          zona={zona}
          onCancelar={direcciones.length > 0 ? () => setFormulario(false) : undefined}
          onGuardar={async (d) => {
            const error = await onAgregar(d);
            if (!error) setFormulario(false);
            return error;
          }}
        />
      ) : (
        <Boton titulo="Otra dirección" icono={Plus} variante="secundario" compacto onPress={() => setFormulario(true)} />
      )}

      <Texto variante="cuerpoSm" color={colores.tenue}>
        Solo la ve el profesional cuando la cita está confirmada.
        {radio ? ` Atiende hasta ${radio} km${ciudad ? ` en ${ciudad}` : ''}.` : ''}
      </Texto>
    </View>
  );
}

function NuevaDireccion({
  primera,
  ciudad,
  zona,
  onGuardar,
  onCancelar,
}: {
  primera: boolean;
  ciudad: string | null;
  zona: Zona | null;
  onGuardar: (d: Omit<Direccion, 'id'>) => Promise<string | null>;
  onCancelar?: () => void;
}) {
  const [nombre, setNombre] = useState(primera ? 'Casa' : '');
  const [direccion, setDireccion] = useState('');
  const [referencia, setReferencia] = useState('');
  const [punto, setPunto] = useState<Punto | null>(null);
  const [ubicando, setUbicando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const ubicar = async () => {
    setUbicando(true);
    setError(null);
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        setError('Sin permiso de ubicación no podemos marcar tu casa. Puedes darlo en los ajustes del teléfono.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setPunto({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      setError('No pudimos obtener tu ubicación. Revisa que el GPS esté activo e inténtalo de nuevo.');
    } finally {
      setUbicando(false);
    }
  };

  const guardar = async () => {
    if (!nombre.trim() || direccion.trim().length < 5 || referencia.trim().length < 3) {
      setError('Completa el nombre, la dirección y un punto de referencia.');
      return;
    }
    if (!punto) {
      setError('Marca tu casa con «Estoy en casa» o en el mapa: así comprobamos que el profesional llega hasta ella.');
      return;
    }
    setGuardando(true);
    setError(await onGuardar({ nombre, direccion, referencia, ciudad, ...punto }));
    setGuardando(false);
  };

  const distancia = punto && zona ? distanciaKm(punto, zona) : null;
  const puntoFuera = punto ? !dentroDeZona(punto, zona) : false;

  return (
    <Tarjeta style={{ gap: espacios.md }}>
      <Texto variante="encabezado">{primera ? '¿Dónde te atienden?' : 'Nueva dirección'}</Texto>
      <Campo etiqueta="Nombre" value={nombre} maxLength={40} placeholder="Casa, Casa de mamá…" onChangeText={setNombre} />
      <Campo
        etiqueta="Dirección"
        value={direccion}
        maxLength={200}
        placeholder="Calle, edificio o casa, piso, apartamento"
        onChangeText={setDireccion}
      />
      <Campo
        etiqueta="Punto de referencia"
        value={referencia}
        maxLength={200}
        placeholder="Frente a la panadería, portón verde…"
        onChangeText={setReferencia}
      />
      <View style={{ gap: 6 }}>
        {punto ? null : <Boton titulo="Estoy en casa" etiquetaAccesible="Estoy en casa: usar mi ubicación" icono={LocateFixed} compacto cargando={ubicando} onPress={() => void ubicar()} />}
        <ElegirLugar
          valor={punto}
          ciudad={ciudad ?? undefined}
          que="tu casa"
          onCambiar={(p) => {
            setPunto(p);
            setError(null);
          }}
        />
        {puntoFuera ? (
          <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
            Queda a {distancia?.toFixed(1)} km, fuera de la zona de este profesional.
          </Texto>
        ) : null}
      </View>
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : null}
      <View style={{ gap: espacios.sm }}>
        <Boton titulo="Guardar dirección" compacto cargando={guardando} onPress={() => void guardar()} />
        {onCancelar ? <Boton titulo="Cancelar" variante="secundario" compacto onPress={onCancelar} /> : null}
      </View>
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radios.md,
    borderWidth: 1.5,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    ...(ES_APP && { borderRadius: 16, padding: 14, borderColor: 'transparent', backgroundColor: colores.superficie2 }),
  },
  opcionActiva: { borderColor: colores.tinta, backgroundColor: ES_APP ? colores.superficie2 : colores.aguaSuave },
  opcionFuera: { borderColor: '#B26A00', backgroundColor: '#FFF6E8' },
  sello: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radios.completo, backgroundColor: '#FFF1DC' },
  aviso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: radios.md,
    backgroundColor: '#FFF1DC',
  },
});

