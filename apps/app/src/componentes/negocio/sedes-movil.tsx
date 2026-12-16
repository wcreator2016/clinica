import { Hourglass, MapPin, Stethoscope, UserPlus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { type EquipoSede, ErrorApi, pedir, type SedeNegocio } from '@/api/cliente';
import { Boton, Campo, Cargando, Tarjeta, Texto } from '@/componentes/base';
import { colores, espacios, fuentes, radios } from '@/tema/tokens';

const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);

/**
 * Las sedes de una clínica en el teléfono y los médicos de cada una: invitar por correo, quitar y retirar
 * invitaciones. Las sedes se crean y se mueven en la web, porque piden marcar el lugar en el mapa.
 */
export function SedesClinicaMovil({ token }: { token: string }) {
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

  const alCambiarEquipo = (sedeId: string, e: EquipoSede[]) => {
    setEquipo(e);
    const activos = e.find((x) => x.sedeId === sedeId)?.medicos.filter((m) => m.activo).length ?? 0;
    setSedes((l) => l?.map((x) => (x.id === sedeId ? { ...x, medicos: activos } : x)) ?? null);
  };

  return (
    <View style={{ gap: espacios.sm }}>
      <View style={{ gap: 4, marginTop: espacios.sm }}>
        <Texto variante="encabezado" accessibilityRole="header" style={{ fontSize: 17 }}>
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
      ) : sedes.length === 0 ? (
        <Tarjeta>
          <Texto variante="cuerpoSm" color={colores.tinta2}>
            Aún no tienes sedes. Añade la primera desde la web, en Mi negocio, marcando el lugar en el mapa.
          </Texto>
        </Tarjeta>
      ) : (
        sedes.map((s) => (
          <Sede key={s.id} token={token} sede={s} equipo={equipo.find((e) => e.sedeId === s.id)} onEquipo={(e) => alCambiarEquipo(s.id, e)} />
        ))
      )}
    </View>
  );
}

function Sede({ token, sede, equipo, onEquipo }: { token: string; sede: SedeNegocio; equipo: EquipoSede | undefined; onEquipo: (e: EquipoSede[]) => void }) {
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
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colores.superficie2, alignItems: 'center', justifyContent: 'center' }}>
          <MapPin size={18} color={colores.tinta} strokeWidth={2} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="encabezado" style={{ fontSize: 16 }}>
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
        <View style={{ borderTopWidth: 1, borderColor: colores.linea }}>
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
          <View style={{ flexDirection: 'row', gap: espacios.sm }}>
            <Boton titulo="Enviar invitación" compacto style={{ flex: 1 }} cargando={ocupado === 'invitar'} desactivado={!correo.trim()} onPress={() => void invitar()} />
            <Boton titulo="Cancelar" compacto variante="secundario" onPress={() => (setInvitando(false), setError(null))} />
          </View>
        </View>
      ) : (
        <Boton titulo="Invitar a un médico" icono={UserPlus} compacto variante="secundario" onPress={() => (setInvitando(true), setHecho(null))} />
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: colores.linea }}>
      <Icono size={16} color={colores.tenue} strokeWidth={2.2} />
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
          minHeight: 44,
          paddingHorizontal: 12,
          justifyContent: 'center',
          borderRadius: radios.md,
          backgroundColor: pressed ? colores.superficie2 : 'transparent',
          opacity: desactivada ? 0.5 : 1,
        })}>
        <Texto variante="cuerpoSm" color={accion === 'Quitar' ? colores.error : colores.tinta} style={{ fontFamily: fuentes.semi }}>
          {accion}
        </Texto>
      </Pressable>
    </View>
  );
}
