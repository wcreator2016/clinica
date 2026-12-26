import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BellOff, CalendarCheck2, Lock, Megaphone, MessagesSquare, Stethoscope, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { type AvisoBandeja, ErrorApi, pedir } from '@/api/cliente';
import { Cuenta, IconoRedondo, Pestanas } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { AvatarContacto } from '@/componentes/mensajes/avatar';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { rutaDeAviso } from '@/datos/avisos-rutas';
import { type Conversacion, refrescarInsignia, useConversaciones, useNoLeidos } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { bordeVidrio, colores, espacios, fuentes } from '@/tema/tokens';
import { diaHablado, formatoHora, horaLista } from '@/util/fechas';

export default function Avisos() {
  return <RequiereSesion titulo="Bandeja">{(token) => <Bandeja token={token} />}</RequiereSesion>;
}

/** Mensajes (con médicos o pacientes y con el equipo de Sanu) y avisos, en dos pestañas como en la web. */
function Bandeja({ token }: { token: string }) {
  const { pestana } = useLocalSearchParams<{ pestana?: string }>();
  const enAvisos = pestana === 'avisos';
  const noLeidos = useNoLeidos(token);
  const enLaBarra = useSesion().usuario?.rol !== 'paciente';
  const etiqueta = (texto: string, n: number) => (n > 0 ? `${texto}, ${n} sin leer` : texto);

  return (
    <Pantalla>
      {/* El paciente llega desde Inicio; el médico y el negocio la tienen en la barra. */}
      {enLaBarra ? null : <Volver />}
      <Texto variante="display" accessibilityRole="header">
        {enLaBarra ? 'Bandeja' : 'Mensajes'}
      </Texto>
      <Pestanas
        opciones={[
          { id: 'mensajes', texto: 'Mensajes', cuenta: noLeidos.mensajes, etiqueta: etiqueta('Mensajes', noLeidos.mensajes) },
          { id: 'avisos', texto: 'Avisos', cuenta: noLeidos.avisos, etiqueta: etiqueta('Avisos', noLeidos.avisos) },
        ]}
        activa={enAvisos ? 'avisos' : 'mensajes'}
        onCambio={(id) => router.setParams({ pestana: id === 'avisos' ? 'avisos' : undefined })}
      />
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
    <View style={{ gap: 12 }}>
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
      style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.85 }]}>
      <AvatarContacto id={c.contraparteId} nombre={c.nombre} fotoUrl={c.fotoUrl} tamano={56} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={estilos.filaArriba}>
          <Texto variante="encabezado" style={{ flex: 1 }}>
            {c.nombre}
          </Texto>
        </View>
        <View style={estilos.filaArriba}>
          <Texto
            variante="cuerpoSm"
            numberOfLines={2}
            color={c.noLeidos > 0 ? colores.tinta : colores.tenue}
            style={[{ flex: 1 }, c.noLeidos > 0 && { fontFamily: fuentes.semi }]}>
            {ultimo}
          </Texto>
          {c.noLeidos > 0 ? (
            <Cuenta n={c.noLeidos} />
          ) : c.cerrada ? (
            <Lock size={22} color={colores.tenue} strokeWidth={2.2} />
          ) : null}
        </View>
        {c.ultimoMensaje ? (
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {horaLista(c.ultimoMensaje.creadoEn)}
          </Texto>
        ) : null}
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
    const ruta = rutaDeAviso(a.destino, rol);
    if (ruta) router.push(ruta);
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
        style={({ pressed }) => [estilos.fila, { alignItems: 'flex-start' }, pressed && { opacity: 0.85 }]}>
        <IconoRedondo icono={Icono} />
        <View style={{ flex: 1, gap: 2 }}>
          {delEquipo ? (
            <Texto style={{ fontFamily: fuentes.semi, fontSize: 17, color: colores.agua }}>Del equipo de Sanu</Texto>
          ) : null}
          <View style={estilos.filaArriba}>
            <Texto variante="encabezado" style={{ flex: 1, fontSize: 20 }}>
              {a.titulo}
            </Texto>
            {/* El punto azul marca lo que no se ha leído. */}
            {a.leidoEn ? null : <View style={estilos.punto} />}
          </View>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {a.cuerpo}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue} style={{ fontSize: 17 }}>
            {`${diaHablado(a.creadoEn)}, ${formatoHora(a.creadoEn)}`}
          </Texto>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 12 }}>
      {nuevos.length > 0 ? <Texto style={estilos.seccion}>Nuevos</Texto> : null}
      {nuevos.map(fila)}
      {leidos.length > 0 ? <Texto style={[estilos.seccion, { marginTop: espacios.md }]}>Anteriores</Texto> : null}
      {leidos.map(fila)}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
  },
  filaArriba: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  punto: { width: 16, height: 16, borderRadius: 8, backgroundColor: colores.relleno },
  seccion: { fontFamily: fuentes.semi, fontSize: 20, lineHeight: 26, color: colores.tinta },
});
