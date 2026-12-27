import { Home, Pencil } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { View } from 'react-native';
import { ErrorApi, pedir } from '@/api/cliente';
import { IconoRedondo } from '@/componentes/app';
import { Boton, Campo, Cargando, Tarjeta, Texto } from '@/componentes/base';
import { ElegirLugar, type Punto } from '@/componentes/elegir-lugar';
import { Casilla, Fichas, TextoError } from '@/componentes/formularios';
import { colores, espacios } from '@/tema/tokens';
import { useAtras } from '@/util/atras';

interface RespuestaZona {
  zona: {
    activo: boolean;
    ciudad: string | null;
    estadoRegion: string | null;
    lat: number;
    lng: number;
    radioKm: number;
    margenMinutos: number;
    precioUsd: number | null;
  } | null;
  radiosKm: number[];
  margenesMinutos: number[];
}

const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);

/**
 * Atención a domicilio en el teléfono: el centro de la zona en el mapa, hasta dónde llega, el tiempo entre
 * visitas y el precio. Al guardarla, «A domicilio» aparece entre los consultorios para ponerle horario.
 */
export function ZonaDomicilioMovil({ token, onGuardada }: { token: string; onGuardada: () => void }) {
  const [datos, setDatos] = useState<RespuestaZona | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setDatos(await pedir<RespuestaZona>('/medico/domicilio', { token }));
      setError(null);
    } catch (e) {
      setError(mensaje(e, 'No pudimos cargar tu atención a domicilio.'));
    }
  }, [token]);
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  if (!datos) {
    return error ? (
      <View style={{ gap: espacios.sm }}>
        <TextoError>{error}</TextoError>
        <Boton titulo="Reintentar" variante="secundario" compacto onPress={() => void cargar()} />
      </View>
    ) : (
      <Cargando />
    );
  }
  const z = datos.zona;
  if (abierta) {
    return (
      <Formulario
        token={token}
        datos={datos}
        onCancelar={() => setAbierta(false)}
        onGuardada={(r) => {
          setDatos(r);
          setAbierta(false);
          onGuardada();
        }}
      />
    );
  }
  return (
    <Tarjeta style={{ gap: espacios.md }}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <IconoRedondo icono={Home} />
        <Texto variante="cuerpo" style={{ flex: 1 }}>
          {!z
            ? 'Si visitas a tus pacientes en su casa, dinos hasta dónde llegas.'
            : z.activo
              ? `Atiendes en ${z.ciudad ?? 'tu zona'}, hasta ${z.radioKm} km.`
              : 'En pausa: nadie puede pedirte una visita.'}
        </Texto>
      </View>
      <Boton
        titulo={z ? 'Cambiar' : 'Atender a domicilio'}
        etiquetaAccesible={z ? 'Cambiar la atención a domicilio' : undefined}
        icono={z ? Pencil : undefined}
        variante="secundario"
        compacto
        onPress={() => setAbierta(true)}
      />
    </Tarjeta>
  );
}

function Formulario({
  token,
  datos,
  onCancelar,
  onGuardada,
}: {
  token: string;
  datos: RespuestaZona;
  onCancelar: () => void;
  onGuardada: (r: RespuestaZona) => void;
}) {
  const z = datos.zona;
  const [activo, setActivo] = useState(z?.activo ?? true);
  const [ciudad, setCiudad] = useState(z?.ciudad ?? '');
  const [centro, setCentro] = useState<Punto | null>(z ? { lat: z.lat, lng: z.lng } : null);
  const [radioKm, setRadio] = useState(z?.radioKm ?? 10);
  const [margen, setMargen] = useState(z?.margenMinutos ?? 30);
  const [precio, setPrecio] = useState(z?.precioUsd ? String(z.precioUsd) : '');
  const [error, setError] = useState<string | null>(null);
  useAtras(
    useCallback(() => {
      onCancelar();
      return true;
    }, [onCancelar]),
  );
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (ciudad.trim().length < 2) return setError('Escribe la ciudad donde atiendes.');
    if (!centro) return setError('Marca en el mapa el centro de tu zona.');
    const precioUsd = precio.trim() ? Number(precio.replace(',', '.')) : null;
    if (precioUsd !== null && !(precioUsd > 0)) return setError('El precio debe ser un número mayor que cero, o déjalo vacío.');
    setGuardando(true);
    setError(null);
    try {
      onGuardada(
        await pedir<RespuestaZona>('/medico/domicilio', {
          metodo: 'PUT',
          token,
          cuerpo: { activo, ciudad: ciudad.trim(), estadoRegion: z?.estadoRegion ?? undefined, ...centro, radioKm, margenMinutos: margen, precioUsd },
        }),
      );
    } catch (e) {
      setError(mensaje(e, 'No pudimos guardar. Inténtalo de nuevo.'));
      setGuardando(false);
    }
  };

  return (
    <Tarjeta style={{ gap: espacios.md }}>
      {z ? (
        <Casilla marcada={activo} onCambiar={setActivo}>
          Atiendo a domicilio
        </Casilla>
      ) : null}
      <Campo etiqueta="Ciudad" placeholder="Caracas" value={ciudad} maxLength={80} onChangeText={setCiudad} />
      <Fichas etiqueta="Hasta dónde llegas" opciones={datos.radiosKm.map((r) => ({ valor: r, texto: `${r} km` }))} elegida={radioKm} onElegir={setRadio} />
      <ElegirLugar valor={centro} onCambiar={setCentro} ciudad={ciudad} radioKm={radioKm} que="el centro de tu zona" />
      <Fichas
        etiqueta="Tiempo libre entre una visita y otra"
        opciones={datos.margenesMinutos.map((m) => ({ valor: m, texto: m === 0 ? 'Ninguno' : `${m} min` }))}
        elegida={margen}
        onElegir={setMargen}
      />
      <Campo etiqueta="Precio de la visita (US$)" placeholder="Opcional" keyboardType="decimal-pad" value={precio} onChangeText={setPrecio} />
      <TextoError>{error}</TextoError>
      {!z ? (
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          Después, en «Tu semana», elige «A domicilio» y pon los días y las horas en que visitas.
        </Texto>
      ) : null}
      <View style={{ gap: espacios.sm }}>
        <Boton titulo="Guardar" compacto cargando={guardando} onPress={() => void guardar()} />
        <Boton titulo="Cancelar" compacto variante="secundario" onPress={onCancelar} />
      </View>
    </Tarjeta>
  );
}
