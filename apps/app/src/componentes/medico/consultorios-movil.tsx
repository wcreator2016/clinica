import { Building2, Hospital, Pencil, Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { type ConsultorioPropio, ErrorApi, pedir } from '@/api/cliente';
import { Boton, Campo, Cargando, Tarjeta, Texto } from '@/componentes/base';
import { ElegirLugar, type Punto } from '@/componentes/elegir-lugar';
import { TextoError } from '@/componentes/formularios';
import { colores, espacios, fuentes } from '@/tema/tokens';
import { precioHablado } from '@/util/precio';
import { useAtras } from '@/util/atras';

const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);
const precioTexto = (p: number | null) => (p ? `${precioHablado(p, null)} la consulta` : 'Sin precio publicado');

/**
 * Los consultorios del médico en el teléfono: añadirlos, pausarlos o activarlos, el precio y, si el lugar
 * es solo suyo, el nombre, la dirección y su sitio en el mapa.
 */
export function ConsultoriosMovil({ token, onCambio }: { token: string; onCambio: () => void }) {
  const [lista, setLista] = useState<ConsultorioPropio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setLista(await pedir<ConsultorioPropio[]>('/medico/consultorios', { token }));
      setError(null);
    } catch (e) {
      setError(mensaje(e, 'No pudimos cargar tus consultorios.'));
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const guardado = (r: ConsultorioPropio[]) => {
    setLista(r);
    setEditando(null);
    onCambio();
  };

  return (
    <View style={{ gap: espacios.sm }}>
      <Encabezado titulo="Consultorios" texto="Pausa un consultorio y sus horas dejan de ofrecerse; las citas ya reservadas se mantienen." />
      {error && !lista ? (
        <Tarjeta style={{ gap: espacios.sm }}>
          <Texto variante="cuerpoSm" color={colores.error}>
            {error}
          </Texto>
          <Boton titulo="Reintentar" variante="secundario" compacto onPress={() => void cargar()} />
        </Tarjeta>
      ) : !lista ? (
        <Cargando />
      ) : lista.length === 0 && editando !== 'nuevo' ? (
        <Texto variante="cuerpo" color={colores.tinta2}>
          Aún no tienes consultorios.
        </Texto>
      ) : (
        lista.map((c) =>
          editando === c.medicoConsultorioId ? (
            <Formulario key={c.medicoConsultorioId} token={token} actual={c} onCancelar={() => setEditando(null)} onGuardado={guardado} />
          ) : (
            <Fila key={c.medicoConsultorioId} token={token} consultorio={c} onEditar={() => setEditando(c.medicoConsultorioId)} onGuardado={guardado} />
          ),
        )
      )}
      {!lista ? null : editando === 'nuevo' ? (
        <Formulario token={token} actual={null} onCancelar={() => setEditando(null)} onGuardado={guardado} />
      ) : (
        <Boton titulo="Añadir consultorio" icono={Plus} variante="secundario" compacto onPress={() => setEditando('nuevo')} />
      )}
    </View>
  );
}

export function Encabezado({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <View style={{ gap: 4, marginTop: espacios.sm }}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {titulo}
      </Texto>
      {texto ? (
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          {texto}
        </Texto>
      ) : null}
    </View>
  );
}

/** Lo que la API pide para cambiar un consultorio: los datos que ya tiene más lo que cambia. */
const cuerpoDe = (c: ConsultorioPropio, cambios: Partial<{ nombre: string; direccion: string; ciudad: string; lat: number; lng: number; precioUsd: number | null; activo: boolean }>) => ({
  nombre: c.nombre,
  direccion: c.direccion,
  ciudad: c.ciudad ?? '',
  estadoRegion: c.estadoRegion ?? undefined,
  lat: c.lat,
  lng: c.lng,
  precioUsd: c.precioUsd,
  activo: c.activo,
  ...cambios,
});

function Fila({
  token,
  consultorio: c,
  onEditar,
  onGuardado,
}: {
  token: string;
  consultorio: ConsultorioPropio;
  onEditar: () => void;
  onGuardado: (r: ConsultorioPropio[]) => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Icono = c.clinica ? Building2 : Hospital;

  const cambiarActivo = async (activo: boolean) => {
    setOcupado(true);
    setError(null);
    try {
      onGuardado(await pedir<ConsultorioPropio[]>(`/medico/consultorios/${c.medicoConsultorioId}`, { metodo: 'PUT', token, cuerpo: cuerpoDe(c, { activo }) }));
    } catch (e) {
      setError(mensaje(e, 'No pudimos guardar el cambio.'));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Tarjeta style={{ gap: espacios.sm, opacity: c.activo ? 1 : 0.8 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colores.superficie2, alignItems: 'center', justifyContent: 'center' }}>
          <Icono size={26} color={colores.tinta} strokeWidth={2} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="encabezado" style={{ fontSize: 20 }}>
            {c.nombre}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {c.direccion}
            {c.ciudad && !c.direccion.includes(c.ciudad) ? `, ${c.ciudad}` : ''}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tinta2}>
            {c.clinica ? `Sede de ${c.clinica} · ` : ''}
            {precioTexto(c.precioUsd)}
          </Texto>
        </View>
      </View>
      {c.quitado ? (
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          La clínica te quitó de esta sede. Para volver a atender ahí, pídele que te invite de nuevo.
        </Texto>
      ) : (
        <View style={{ gap: espacios.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56 }}>
            <Texto variante="cuerpo" style={{ fontFamily: fuentes.semi }}>
              {c.activo ? 'Atiendo aquí' : 'En pausa'}
            </Texto>
            <Switch
              style={{ transform: [{ scale: 1.35 }], marginRight: 10 }}
              value={c.activo}
              disabled={ocupado}
              onValueChange={(v) => void cambiarActivo(v)}
              accessibilityLabel={`Atiendo en ${c.nombre}`}
              trackColor={{ true: colores.agua, false: colores.linea }}
              thumbColor={colores.superficie}
            />
          </View>
          <Boton titulo="Editar" icono={Pencil} compacto variante="secundario" onPress={onEditar} />
        </View>
      )}
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
    </Tarjeta>
  );
}

function Formulario({
  token,
  actual,
  onCancelar,
  onGuardado,
}: {
  token: string;
  /** `null`: consultorio nuevo. */
  actual: ConsultorioPropio | null;
  onCancelar: () => void;
  onGuardado: (r: ConsultorioPropio[]) => void;
}) {
  const [nombre, setNombre] = useState(actual?.nombre ?? '');
  const [direccion, setDireccion] = useState(actual?.direccion ?? '');
  const [ciudad, setCiudad] = useState(actual?.ciudad ?? '');
  const [punto, setPunto] = useState<Punto | null>(actual ? { lat: actual.lat, lng: actual.lng } : null);
  const [precio, setPrecio] = useState(actual?.precioUsd ? String(actual.precioUsd) : '');
  const [error, setError] = useState<string | null>(null);
  useAtras(
    useCallback(() => {
      onCancelar();
      return true;
    }, [onCancelar]),
  );
  const [guardando, setGuardando] = useState(false);
  const fijo = actual?.compartido ?? false;

  const guardar = async () => {
    if (!fijo) {
      if (nombre.trim().length < 2) return setError('Escribe el nombre del consultorio.');
      if (direccion.trim().length < 5) return setError('Escribe la dirección.');
      if (ciudad.trim().length < 2) return setError('Escribe la ciudad.');
      if (!punto) return setError('Marca en el mapa dónde queda.');
    }
    const precioUsd = precio.trim() ? Number(precio.replace(',', '.')) : null;
    if (precioUsd !== null && !(precioUsd > 0)) return setError('El precio debe ser un número mayor que cero, o déjalo vacío.');
    setGuardando(true);
    setError(null);
    try {
      const datos = { nombre: nombre.trim(), direccion: direccion.trim(), ciudad: ciudad.trim(), ...punto!, precioUsd };
      onGuardado(
        actual
          ? await pedir<ConsultorioPropio[]>(`/medico/consultorios/${actual.medicoConsultorioId}`, {
              metodo: 'PUT',
              token,
              cuerpo: cuerpoDe(actual, fijo ? { precioUsd } : datos),
            })
          : await pedir<ConsultorioPropio[]>('/medico/consultorios', { metodo: 'POST', token, cuerpo: datos }),
      );
    } catch (e) {
      setError(mensaje(e, 'No pudimos guardar. Inténtalo de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Tarjeta style={{ gap: espacios.md }}>
      <Texto variante="encabezado" style={{ fontSize: 20 }}>
        {actual ? `Editar ${actual.nombre}` : 'Nuevo consultorio'}
      </Texto>
      {fijo ? (
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          {actual?.clinica
            ? `Es una sede de ${actual.clinica}: su nombre y su dirección los cambia la clínica. Aquí cambias tu precio.`
            : 'Compartes este lugar con otros profesionales: su nombre y su dirección los corrige el equipo de Sanu. Aquí cambias tu precio.'}
        </Texto>
      ) : (
        <>
          <Campo etiqueta="Nombre del consultorio" placeholder="Consultorio Altamira" value={nombre} maxLength={120} onChangeText={setNombre} />
          <Campo etiqueta="Dirección" placeholder="Calle, edificio, piso" value={direccion} maxLength={300} onChangeText={setDireccion} />
          <Campo etiqueta="Ciudad" value={ciudad} maxLength={80} onChangeText={setCiudad} />
          <ElegirLugar valor={punto} onCambiar={setPunto} ciudad={ciudad} que="el consultorio" />
        </>
      )}
      <Campo
        etiqueta="Precio de la consulta (US$)"
        value={precio}
        keyboardType="decimal-pad"
        placeholder="Opcional"
        onChangeText={setPrecio}
        ayuda="Se muestra en tu ficha. Déjalo vacío si prefieres no publicarlo."
      />
      <TextoError>{error}</TextoError>
      <View style={{ gap: espacios.sm }}>
        <Boton titulo="Guardar" compacto cargando={guardando} onPress={() => void guardar()} />
        <Boton titulo="Cancelar" compacto variante="secundario" onPress={onCancelar} />
      </View>
    </Tarjeta>
  );
}
