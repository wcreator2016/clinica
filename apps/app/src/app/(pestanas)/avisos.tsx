import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Bell, BellOff, CalendarCheck2, Lock, Megaphone, MessagesSquare, Stethoscope, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { type AvisoBandeja, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { AvatarContacto } from '@/componentes/mensajes/avatar';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { type Conversacion, refrescarInsignia, useConversaciones, useNoLeidos } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, fuentes, radios, TOQUE_MINIMO } from '@/tema/tokens';
import { formatoFechaHora, horaLista } from '@/util/fechas';

/** En el teléfono las invitaciones de las clínicas se responden en la Agenda; en la web, en Horarios. */
const HORARIOS = '/agenda';

export default function Avisos() {
  return <RequiereSesion titulo="Bandeja">{(token) => <Bandeja token={token} />}</RequiereSesion>;
}

/** Mensajes (con médicos o pacientes y con el equipo de Sanu) y avisos, en dos pestañas como en la web. */
function Bandeja({ token }: { token: string }) {
  const { pestana } = useLocalSearchParams<{ pestana?: string }>();
  const enAvisos = pestana === 'avisos';
  const noLeidos = useNoLeidos(token);
  const pestanas = [
    { id: 'mensajes', texto: 'Mensajes', icono: MessagesSquare, cuenta: noLeidos.mensajes },
    { id: 'avisos', texto: 'Avisos', icono: Bell, cuenta: noLeidos.avisos },
  ] as const;

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Bandeja
      </Texto>
      <View style={estilos.pestanas} accessibilityRole="tablist">
        {pestanas.map((p) => {
          const activa = (p.id === 'avisos') === enAvisos;
          const Icono = p.icono;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              accessibilityLabel={p.cuenta > 0 ? `${p.texto}, ${p.cuenta} sin leer` : p.texto}
              onPress={() => router.setParams({ pestana: p.id === 'avisos' ? 'avisos' : undefined })}
              style={[estilos.pestana, activa && estilos.pestanaActiva]}>
              <Icono size={18} color={colores.tinta} strokeWidth={2} />
              <Texto style={{ fontFamily: fuentes.semi, fontSize: 15 }}>{p.texto}</Texto>
              {p.cuenta > 0 ? (
                <View style={estilos.cuenta}>
                  <Texto style={estilos.cuentaTexto}>{p.cuenta > 99 ? '99+' : p.cuenta}</Texto>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {enAvisos ? <ListaAvisos token={token} /> : <ListaConversaciones token={token} />}
    </Pantalla>
  );
}

// ---------------------------------------------------------------------------
// Mensajes
// ---------------------------------------------------------------------------

function ListaConversaciones({ token }: { token: string }) {
  const { usuario } = useSesion();
  const esMedico = usuario?.rol === 'medico';
  const esEquipo = usuario?.rol === 'admin';
  const { lista, error, cargar } = useConversaciones(token);

  if (error && !lista) {
    return (
      <Aviso
        icono={WifiOff}
        titulo="No pudimos cargar tus mensajes"
        texto={error}
        accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
      />
    );
  }
  if (!lista) return <Cargando />;
  if (lista.length === 0) {
    return (
      <Aviso
        icono={MessagesSquare}
        titulo={esEquipo ? 'Aún no hay mensajes de soporte' : 'Aún no tienes conversaciones'}
        texto={
          esEquipo
            ? 'Aquí llegan los mensajes de pacientes, profesionales y negocios.'
            : esMedico
              ? 'Cuando un paciente confirme una cita contigo, podrán escribirse aquí.'
              : 'Cuando tengas una cita confirmada, podrás escribirle a tu médico desde aquí.'
        }
        accion={!esMedico && !esEquipo ? <Boton titulo="Buscar un médico" icono={Stethoscope} onPress={() => router.push('/buscar')} /> : undefined}
      />
    );
  }
  return (
    <View style={{ gap: espacios.sm }}>
      {lista.map((c) => (
        <FilaConversacion key={c.contraparteId} c={c} />
      ))}
    </View>
  );
}

function FilaConversacion({ c }: { c: Conversacion }) {
  const ultimo = c.ultimoMensaje
    ? `${c.ultimoMensaje.deMi ? 'Tú: ' : ''}${c.ultimoMensaje.texto}`
    : c.puedeEscribir
      ? 'Sin mensajes todavía'
      : c.detalle;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.nombre}. ${c.noLeidos > 0 ? `${c.noLeidos} sin leer. ` : ''}${ultimo}`}
      onPress={() => router.push({ pathname: '/conversacion/[id]', params: { id: c.contraparteId } })}
      style={({ pressed }) => [estilos.fila, c.noLeidos > 0 && estilos.filaNueva, pressed && { opacity: 0.85 }]}>
      <AvatarContacto id={c.contraparteId} nombre={c.nombre} fotoUrl={c.fotoUrl} tamano={48} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={estilos.filaArriba}>
          <Texto variante="encabezado" numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>
            {c.nombre}
          </Texto>
          {c.ultimoMensaje ? (
            <Texto variante="cuerpoSm" color={colores.tenue} style={{ fontSize: 13 }}>
              {horaLista(c.ultimoMensaje.creadoEn)}
            </Texto>
          ) : null}
        </View>
        <View style={estilos.filaArriba}>
          <Texto
            variante="cuerpoSm"
            numberOfLines={1}
            color={c.noLeidos > 0 ? colores.tinta : colores.tenue}
            style={[{ flex: 1 }, c.noLeidos > 0 && { fontFamily: fuentes.semi }]}>
            {ultimo}
          </Texto>
          {c.noLeidos > 0 ? (
            <View style={estilos.cuenta}>
              <Texto style={estilos.cuentaTexto}>{c.noLeidos}</Texto>
            </View>
          ) : c.cerrada ? (
            <Lock size={14} color={colores.tenue} strokeWidth={2.2} />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Avisos
// ---------------------------------------------------------------------------

/** La bandeja es la fuente de verdad de los avisos en las tres plataformas (4.4). */
function ListaAvisos({ token }: { token: string }) {
  const [avisos, setAvisos] = useState<AvisoBandeja[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rol = useSesion().usuario?.rol;
  const esMedico = rol === 'medico';
  const esNegocio = rol === 'negocio';

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setAvisos(await pedir<AvisoBandeja[]>('/avisos', { token }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus avisos.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const abrir = (a: AvisoBandeja) => {
    if (!a.leidoEn) {
      setAvisos((lista) => lista?.map((x) => (x.id === a.id ? { ...x, leidoEn: new Date().toISOString() } : x)) ?? null);
      void pedir(`/avisos/${a.id}/leido`, { metodo: 'POST', token })
        .then(refrescarInsignia)
        .catch(() => undefined);
    }
    if (a.destino === 'cita') router.push(esMedico ? '/agenda' : '/citas');
    else if (a.destino === 'perfil' && esNegocio) router.push('/negocio');
    else if (a.destino === 'servicio') router.push(esNegocio ? '/negocio' : '/servicios');
    else if (a.destino === 'horarios') router.push(HORARIOS);
  };

  if (error) {
    return (
      <Aviso
        icono={WifiOff}
        titulo="No pudimos cargar tus avisos"
        texto={error}
        accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
      />
    );
  }
  if (avisos === null) return <Cargando />;
  if (avisos.length === 0) {
    return <Aviso icono={BellOff} titulo="No tienes avisos" texto="Aquí verás las confirmaciones y cambios de tus citas." />;
  }

  const nuevos = avisos.filter((a) => !a.leidoEn);
  const leidos = avisos.filter((a) => a.leidoEn);
  const fila = (a: AvisoBandeja) => {
    const delEquipo = a.tipo === 'equipo';
    const Icono = delEquipo ? Megaphone : CalendarCheck2;
    return (
      <Pressable
        key={a.id}
        onPress={() => abrir(a)}
        accessibilityRole="button"
        accessibilityLabel={`${a.leidoEn ? '' : 'Nuevo. '}${delEquipo ? 'Del equipo de Sanu. ' : ''}${a.titulo}. ${a.cuerpo}`}
        style={[estilos.fila, !a.leidoEn && estilos.filaNueva]}>
        <View style={estilos.icono}>
          <Icono size={20} color={colores.tinta2} strokeWidth={1.9} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          {delEquipo ? (
            <Texto style={{ fontFamily: fuentes.semi, fontSize: 12.5, color: colores.agua }}>Del equipo de Sanu</Texto>
          ) : null}
          <View style={estilos.filaArriba}>
            <Texto variante="encabezado" style={{ flex: 1, fontSize: 16 }}>
              {a.titulo}
            </Texto>
            <Texto variante="cuerpoSm" color={colores.tenue} style={{ fontSize: 13 }}>
              {formatoFechaHora(a.creadoEn)}
            </Texto>
          </View>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {a.cuerpo}
          </Texto>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: espacios.sm }}>
      {nuevos.length > 0 ? <Texto style={estilos.seccion}>Nuevos</Texto> : null}
      {nuevos.map(fila)}
      {leidos.length > 0 ? <Texto style={[estilos.seccion, { marginTop: 6 }]}>Anteriores</Texto> : null}
      {leidos.map(fila)}
    </View>
  );
}

const estilos = StyleSheet.create({
  pestanas: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radios.completo,
    backgroundColor: colores.superficie2,
    alignSelf: 'flex-start',
  },
  pestana: {
    minHeight: TOQUE_MINIMO - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: radios.completo,
  },
  pestanaActiva: { backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.linea },
  cuenta: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: colores.relleno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuentaTexto: { fontFamily: fuentes.negrita, fontSize: 12, color: colores.sobreTinta },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
  },
  filaNueva: { backgroundColor: colores.aguaSuave, borderColor: colores.aguaBorde },
  filaArriba: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  icono: {
    width: 40,
    height: 40,
    borderRadius: radios.completo,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seccion: { fontFamily: fuentes.semi, fontSize: 14, color: colores.tinta2 },
});
