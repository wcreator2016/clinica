import { Hourglass, MapPin, Pencil, Plus, Stethoscope, UserPlus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { type EquipoSede, ErrorApi, pedir, type SedeNegocio } from '@/api/cliente';
import { Boton, Campo, Cargando, Tarjeta, Texto } from '@/componentes/base';
import { ElegirLugar, type Punto } from '@/componentes/elegir-lugar';
import { TextoError } from '@/componentes/formularios';
import { colores, espacios, fuentes } from '@/tema/tokens';
import { useAtras } from '@/util/atras';

const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);

/**
 * Las sedes de una clínica en el teléfono (añadirlas, cambiarlas y moverlas en el mapa) y los médicos de
 * cada una: invitar por correo, quitar y retirar invitaciones.
 */
export function SedesClinicaMovil({ token, onSedes }: { token: string; /** Al añadir o cambiar una sede. */ onSedes?: () => void }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [sedes, setSedes] = useState<SedeNegocio[] | null>(null);
  const [equipo, setEquipo] = useState<EquipoSede[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [s, e] = await Promise.all([
        pedir<SedeNegocio[]>('/negocio/sedes', { token }),
        pedir<EquipoSede[]>('/negocio/sedes/equipo', { token }),
      ]);
      setSedes(s);
      setEquipo(e);
      setError(null);
    } catch (e) {
      setError(mensaje(e, 'No pudimos cargar tus sedes.'));
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const guardada = (l: SedeNegocio[]) => {
    setSedes(l);
    setEditando(null);
    onSedes?.();
  };
  const alCambiarEquipo = (sedeId: string, e: EquipoSede[]) => {
    setEquipo(e);
    const activos = e.find((x) => x.sedeId === sedeId)?.medicos.filter((m) => m.activo).length ?? 0;
    setSedes((l) => l?.map((x) => (x.id === sedeId ? { ...x, medicos: activos } : x)) ?? null);
  };

  return (
    <View style={{ gap: espacios.sm }}>
      <View style={{ gap: 4, marginTop: espacios.sm }}>
        <Texto variante="subtitulo" accessibilityRole="header">
          Sedes y médicos
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          Invita a los médicos que atienden en cada sede con el correo de su cuenta de Sanu Pro. Al aceptar, la sede pasa a ser uno de sus consultorios.
        </Texto>
      </View>
      {error && !sedes ? (
        <Tarjeta style={{ gap: espacios.sm }}>
          <Texto variante="cuerpoSm" color={colores.error}>
            {error}
          </Texto>
          <Boton titulo="Reintentar" variante="secundario" compacto onPress={() => void cargar()} />
        </Tarjeta>
      ) : !sedes ? (
        <Cargando />
      ) : sedes.length === 0 && editando !== 'nueva' ? (
        <Texto variante="cuerpo" color={colores.tinta2}>
          Aún no tienes sedes.
        </Texto>
      ) : (
        sedes.map((s) =>
          editando === s.id ? (
            <FormularioSede key={s.id} token={token} actual={s} onCancelar={() => setEditando(null)} onGuardada={guardada} />
          ) : (
            <Sede
              key={s.id}
              token={token}
              sede={s}
              equipo={equipo.find((e) => e.sedeId === s.id)}
              onEquipo={(e) => alCambiarEquipo(s.id, e)}
              onEditar={() => setEditando(s.id)}
            />
          ),
        )
      )}
      {!sedes ? null : editando === 'nueva' ? (
        <FormularioSede token={token} actual={null} onCancelar={() => setEditando(null)} onGuardada={guardada} />
      ) : (
        <Boton titulo="Añadir sede" icono={Plus} variante="secundario" compacto onPress={() => setEditando('nueva')} />
      )}
    </View>
  );
}

function FormularioSede({
  token,
  actual,
  onCancelar,
  onGuardada,
}: {
  token: string;
  /** `null`: sede nueva. */
  actual: SedeNegocio | null;
  onCancelar: () => void;
  onGuardada: (l: SedeNegocio[]) => void;
}) {
  const [nombre, setNombre] = useState(actual?.nombre ?? '');
  const [direccion, setDireccion] = useState(actual?.direccion ?? '');
  const [ciudad, setCiudad] = useState(actual?.ciudad ?? '');
  const [punto, setPunto] = useState<Punto | null>(actual ? { lat: actual.lat, lng: actual.lng } : null);
  const [error, setError] = useState<string | null>(null);
  useAtras(
    useCallback(() => {
      onCancelar();
      return true;
    }, [onCancelar]),
  );
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (nombre.trim().length < 2) return setError('Escribe el nombre de la sede.');
    if (direccion.trim().length < 5) return setError('Escribe la dirección.');
    if (ciudad.trim().length < 2) return setError('Escribe la ciudad.');
    if (!punto) return setError('Marca en el mapa dónde queda.');
    setGuardando(true);
    setError(null);
    try {
      onGuardada(
        await pedir<SedeNegocio[]>(actual ? `/negocio/sedes/${actual.id}` : '/negocio/sedes', {
          metodo: actual ? 'PUT' : 'POST',
          token,
          cuerpo: { nombre: nombre.trim(), direccion: direccion.trim(), ciudad: ciudad.trim(), estadoRegion: actual?.estadoRegion ?? undefined, ...punto },
        }),
      );
    } catch (e) {
      setError(mensaje(e, 'No pudimos guardar. Inténtalo de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Tarjeta style={{ gap: espacios.md }}>
      <Texto variante="encabezado">{actual ? `Editar ${actual.nombre}` : 'Nueva sede'}</Texto>
      <Campo etiqueta="Nombre de la sede" placeholder="Sede Altamira" value={nombre} maxLength={120} onChangeText={setNombre} />
      <Campo etiqueta="Dirección" placeholder="Calle, edificio, piso" value={direccion} maxLength={300} onChangeText={setDireccion} />
      <Campo etiqueta="Ciudad" value={ciudad} maxLength={80} onChangeText={setCiudad} />
      <ElegirLugar valor={punto} onCambiar={setPunto} ciudad={ciudad} que="la sede" />
      <TextoError>{error}</TextoError>
      <View style={{ gap: espacios.sm }}>
        <Boton titulo="Guardar" compacto cargando={guardando} onPress={() => void guardar()} />
        <Boton titulo="Cancelar" compacto variante="secundario" onPress={onCancelar} />
      </View>
    </Tarjeta>
  );
}

function Sede({
  token,
  sede,
  equipo,
  onEquipo,
  onEditar,
}: {
  token: string;
  sede: SedeNegocio;
  equipo: EquipoSede | undefined;
  onEquipo: (e: EquipoSede[]) => void;
  onEditar: () => void;
}) {
  const [invitando, setInvitando] = useState(false);
  const [correo, setCorreo] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const medicos = equipo?.medicos.filter((m) => !m.quitado) ?? [];
  const invitaciones = equipo?.invitaciones ?? [];

  const accion = async (clave: string, ruta: string, cuerpo?: unknown, listo?: string) => {
    setOcupado(clave);
    setError(null);
    setHecho(null);
    try {
      onEquipo(await pedir<EquipoSede[]>(ruta, { metodo: 'POST', token, cuerpo }));
      if (listo) setHecho(listo);
      return true;
    } catch (e) {
      setError(mensaje(e, 'No pudimos hacerlo. Inténtalo de nuevo.'));
      return false;
    } finally {
      setOcupado(null);
    }
  };

  const invitar = async () => {
    const limpio = correo.trim();
    if (!/^\S+@\S+\.\S+$/.test(limpio)) return setError('Escribe un correo válido.');
    const ok = await accion('invitar', `/negocio/sedes/${sede.id}/invitaciones`, { correo: limpio }, 'Invitación enviada: le llega un aviso en su bandeja.');
    if (ok) {
      setCorreo('');
      setInvitando(false);
    }
  };

  const quitar = (m: EquipoSede['medicos'][number]) =>
    Alert.alert(`¿Quitar a ${m.nombre}?`, `Dejará de ofrecer horas en ${sede.nombre}. Sus citas ya reservadas se mantienen.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Quitar', style: 'destructive', onPress: () => void accion(m.medicoConsultorioId, `/negocio/sedes/${sede.id}/medicos/${m.medicoConsultorioId}/quitar`) },
    ]);

  return (
    <Tarjeta style={{ gap: espacios.sm }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colores.superficie2, alignItems: 'center', justifyContent: 'center' }}>
          <MapPin size={26} color={colores.tinta} strokeWidth={2} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="encabezado" style={{ fontSize: 20 }}>
            {sede.nombre}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {sede.direccion}
            {sede.ciudad ? `, ${sede.ciudad}` : ''} · {sede.medicos === 1 ? '1 médico' : `${sede.medicos} médicos`}
          </Texto>
        </View>
      </View>

      {medicos.length === 0 && invitaciones.length === 0 ? (
        <Texto variante="cuerpoSm" color={colores.tenue}>
          Aún no hay médicos en esta sede.
        </Texto>
      ) : (
        <View>
          {medicos.map((m) => (
            <Fila
              key={m.medicoConsultorioId}
              icono={Stethoscope}
              nombre={m.nombre}
              detalle={`${m.profesion}${m.activo ? '' : ' · Pausó esta sede'}`}
              accion="Quitar"
              etiqueta={`Quitar a ${m.nombre} de ${sede.nombre}`}
              desactivada={ocupado !== null}
              onAccion={() => quitar(m)}
            />
          ))}
          {invitaciones.map((i) => (
            <Fila
              key={i.id}
              icono={Hourglass}
              nombre={i.nombre}
              detalle={`Invitación pendiente · ${i.correo}`}
              accion="Retirar"
              etiqueta={`Retirar la invitación a ${i.nombre}`}
              desactivada={ocupado !== null}
              onAccion={() => void accion(i.id, `/negocio/invitaciones/${i.id}/retirar`)}
            />
          ))}
        </View>
      )}

      {invitando ? (
        <View style={{ gap: espacios.sm }}>
          <Campo
            etiqueta="Correo del médico en Sanu"
            value={correo}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="off"
            returnKeyType="send"
            onSubmitEditing={() => void invitar()}
            onChangeText={(t) => {
              setCorreo(t);
              setError(null);
            }}
          />
          <View style={{ gap: espacios.sm }}>
            <Boton titulo="Enviar invitación" compacto cargando={ocupado === 'invitar'} desactivado={!correo.trim()} onPress={() => void invitar()} />
            <Boton titulo="Cancelar" compacto variante="secundario" onPress={() => (setInvitando(false), setError(null))} />
          </View>
        </View>
      ) : (
        <View style={{ gap: espacios.sm }}>
          <Boton titulo="Invitar a un médico" icono={UserPlus} compacto variante="secundario" onPress={() => (setInvitando(true), setHecho(null))} />
          <Boton titulo="Editar la sede" etiquetaAccesible={`Editar ${sede.nombre}`} icono={Pencil} compacto variante="secundario" onPress={onEditar} />
        </View>
      )}

      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : hecho ? (
        <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }} accessibilityLiveRegion="polite">
          {hecho}
        </Texto>
      ) : null}
    </Tarjeta>
  );
}

function Fila({
  icono: Icono,
  nombre,
  detalle,
  accion,
  etiqueta,
  desactivada,
  onAccion,
}: {
  icono: typeof MapPin;
  nombre: string;
  detalle: string;
  accion: string;
  etiqueta: string;
  desactivada: boolean;
  onAccion: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
      <Icono size={24} color={colores.tenue} strokeWidth={2.2} />
      <View style={{ flex: 1, gap: 1 }}>
        <Texto variante="cuerpo" style={{ fontFamily: fuentes.semi }}>
          {nombre}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {detalle}
        </Texto>
      </View>
      <Pressable
        onPress={onAccion}
        disabled={desactivada}
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
        accessibilityState={{ disabled: desactivada }}
        hitSlop={8}
        style={({ pressed }) => ({
          minHeight: 56,
          paddingHorizontal: 16,
          justifyContent: 'center',
          borderRadius: 22,
          backgroundColor: pressed ? colores.linea : colores.superficie2,
          opacity: desactivada ? 0.5 : 1,
        })}>
        <Texto variante="cuerpo" color={accion === 'Quitar' ? colores.error : colores.tinta} style={{ fontFamily: fuentes.semi }}>
          {accion}
        </Texto>
      </Pressable>
    </View>
  );
}
