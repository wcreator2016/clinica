import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  BellOff,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  Headset,
  Inbox,
  Lock,
  LockOpen,
  Mail,
  Megaphone,
  MessagesSquare,
  SendHorizontal,
  ShieldCheck,
  Stethoscope,
  WifiOff,
} from 'lucide-react-native';
import { type KeyboardEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { type AvisoBandeja, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { BotonTarjeta } from '@/componentes/boton-tarjeta';
import { fotoValida, iniciales } from '@/componentes/directorio/portada';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { FormulariosSinCuenta } from '@/componentes/web/admin-soporte';
import { Cifra, CSS_CITAS } from '@/componentes/web/citas-web';
import { PaginaWeb } from '@/componentes/web/marco';
import {
  type Conversacion,
  EQUIPO_ID,
  type Mensaje,
  refrescarInsignia,
  useConversacion,
  useConversaciones,
  useNoLeidos,
} from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes, lavadoDe, tonoSombra, sombrasWeb } from '@/tema/tokens';
import { claveDia, cuandoAmigable, formatoFechaHora, formatoHora } from '@/util/fechas';
import { useVentana } from '@/componentes/web/use-ventana';

const ZONA = 'America/Caracas';
const fmtDia = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' });
const fmtCorto = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, day: 'numeric', month: 'short' });

/** «Hoy», «Ayer» o «sábado, 12 de diciembre». */
function nombreDia(iso: string): string {
  const dia = claveDia(iso);
  if (dia === claveDia(new Date().toISOString())) return 'Hoy';
  if (dia === claveDia(new Date(Date.now() - 86_400_000).toISOString())) return 'Ayer';
  const t = fmtDia.format(new Date(iso));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** La hora si es de hoy, «Ayer», o el día corto. */
function horaLista(iso: string): string {
  const d = nombreDia(iso);
  if (d === 'Hoy') return formatoHora(iso);
  if (d === 'Ayer') return 'Ayer';
  return fmtCorto.format(new Date(iso)).replace('.', '');
}

export default function BandejaWeb() {
  return <RequiereSesion titulo="Bandeja">{(token) => <Bandeja token={token} />}</RequiereSesion>;
}

function Bandeja({ token }: { token: string }) {
  const { pestana, con } = useLocalSearchParams<{ pestana?: string; con?: string }>();
  const { usuario } = useSesion();
  const esMedico = usuario?.rol === 'medico';
  // El equipo de Sanu ve aquí el soporte: mensajes de todos y formularios de gente sin cuenta.
  const esEquipo = usuario?.rol === 'admin';
  const enAvisos = pestana === 'avisos' && !esEquipo;
  const enFormularios = pestana === 'formularios' && esEquipo;
  const [formulariosPendientes, setFormulariosPendientes] = useState(0);
  const noLeidos = useNoLeidos(token);
  const estrecho = useVentana().width < 760;
  // En el móvil, con un chat abierto, la cabecera se reduce para dejarle sitio.
  const compacta = estrecho && !enAvisos && !enFormularios && Boolean(con);
  const segunda = esEquipo
    ? { id: 'formularios', texto: 'Formularios sin cuenta', icono: Mail, cuenta: formulariosPendientes }
    : { id: 'avisos', texto: 'Avisos', icono: Bell, cuenta: noLeidos.avisos };
  const enSegunda = enAvisos || enFormularios;
  const pestanas = [{ id: 'mensajes', texto: 'Mensajes', icono: MessagesSquare, cuenta: noLeidos.mensajes }, segunda];

  return (
    <PaginaWeb ancho={1200}>
      <style>{CSS_CITAS + CSS}</style>
      <header
        className="mc-cabeza bj-cabeza"
        data-compacta={compacta || undefined}
        style={{ padding: compacta ? '14px 16px' : estrecho ? '24px 20px 20px' : '30px 36px 26px', borderRadius: estrecho ? 24 : 32 }}>
        <div className="mc-cabeza-texto">
          <span className="mc-etiqueta">
            {esEquipo ? <Headset size={14} color={colores.agua} strokeWidth={2.4} /> : <Inbox size={14} color={colores.agua} strokeWidth={2.4} />}
            {esEquipo ? 'Soporte' : esMedico ? 'Tus pacientes' : 'Tus médicos'}
          </span>
          <h1 className="mc-titulo" style={{ fontSize: compacta ? 24 : estrecho ? 34 : 46 }}>
            Bandeja
          </h1>
          <p className="bj-sub">
            {esEquipo
              ? 'Mensajes de pacientes, profesionales y negocios al equipo. Respondes como «Equipo de Sanu»; nunca ves sus conversaciones con médicos.'
              : esMedico
                ? 'Conversa con tus pacientes, escribe al equipo de Sanu y revisa los avisos de tu agenda.'
                : 'Escribe a tus médicos desde tu primera cita confirmada, o al equipo de Sanu, y revisa tus avisos.'}
          </p>
          <div className="bj-pestanas" role="tablist" aria-label="Secciones de la bandeja">
            {pestanas.map((p) => {
              const activa = (p.id !== 'mensajes') === enSegunda;
              const Icono = p.icono;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  className="bj-pestana"
                  onClick={() => router.setParams({ pestana: p.id === 'mensajes' ? undefined : p.id, con: undefined })}>
                  <Icono size={17} color="currentColor" strokeWidth={2.1} />
                  {p.texto}
                  {p.cuenta > 0 ? <span className="bj-cuenta">{p.cuenta > 99 ? '99+' : p.cuenta}</span> : null}
                </button>
              );
            })}
          </div>
        </div>
        {!estrecho ? (
          <div className="mc-cabeza-lado">
            <div className="mc-cifras">
              <Cifra icono={MessagesSquare} valor={noLeidos.mensajes} texto="Mensajes sin leer" resaltar={noLeidos.mensajes > 0} />
              <Cifra
                icono={segunda.icono}
                valor={segunda.cuenta}
                texto={esEquipo ? 'Formularios pendientes' : 'Avisos nuevos'}
                resaltar={segunda.cuenta > 0}
              />
            </div>
          </div>
        ) : null}
      </header>
      {esEquipo ? (
        // Montado siempre, para que la cifra de pendientes se vea también desde Mensajes.
        <div hidden={!enFormularios}>
          <FormulariosSinCuenta token={token} alCambiar={setFormulariosPendientes} />
        </div>
      ) : null}
      {enAvisos ? (
        <ListaAvisos token={token} esMedico={esMedico} />
      ) : enFormularios ? null : (
        <Mensajes token={token} esMedico={esMedico} esEquipo={esEquipo} seleccion={con ?? null} estrecho={estrecho} />
      )}
    </PaginaWeb>
  );
}

// ---------------------------------------------------------------------------
// Mensajes
// ---------------------------------------------------------------------------

function Avatar({ id, nombre, fotoUrl, tamano }: { id: string; nombre: string; fotoUrl: string | null; tamano: number }) {
  if (id === EQUIPO_ID) {
    return (
      <span className="bj-avatar bj-avatar-equipo" style={{ width: tamano, height: tamano }} aria-hidden>
        <MarcaSanu tamano={tamano * 0.66} />
      </span>
    );
  }
  return (
    <span className="bj-avatar" style={{ width: tamano, height: tamano, background: lavadoDe(id), fontSize: tamano * 0.36 }} aria-hidden>
      {fotoValida(fotoUrl) ? <img src={fotoUrl} alt="" /> : iniciales(nombre)}
    </span>
  );
}

function Mensajes({
  token,
  esMedico,
  esEquipo,
  seleccion,
  estrecho,
}: {
  token: string;
  esMedico: boolean;
  esEquipo: boolean;
  seleccion: string | null;
  estrecho: boolean;
}) {
  const { lista, error, cargar, actualizar } = useConversaciones(token);
  const elegir = useCallback((id: string | null) => router.setParams({ con: id ?? undefined }), []);

  // En pantalla ancha se abre la primera conversación si no hay ninguna elegida.
  const primera = lista?.[0]?.contraparteId;
  useEffect(() => {
    if (!estrecho && !seleccion && primera) elegir(primera);
  }, [estrecho, seleccion, primera, elegir]);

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
  // Sin conversaciones, salvo que el equipo abra una nueva desde la ficha de alguien («Escribirle»).
  if (lista.length === 0 && !seleccion) {
    return (
      <div className="bj-vacio">
        <span className="bj-vacio-icono">
          <MessagesSquare size={30} color={colores.tinta} strokeWidth={2} />
        </span>
        <h2>{esEquipo ? 'Aún no hay mensajes de soporte' : 'Aún no tienes conversaciones'}</h2>
        <p>
          {esEquipo
            ? 'Aquí llegan los mensajes de pacientes, profesionales y negocios. Para escribir primero, usa «Escribirle» en su ficha del panel.'
            : esMedico
            ? 'Aquí aparecerán tus pacientes en cuanto tengan una cita confirmada contigo.'
            : 'Podrás escribirle a un médico en cuanto tengas una cita confirmada con él.'}
        </p>
        {!esMedico && !esEquipo ? <BotonTarjeta texto="Buscar un médico" icono={Stethoscope} onPress={() => router.push('/buscar')} /> : null}
      </div>
    );
  }

  const mostrarLista = !estrecho || !seleccion;
  const mostrarChat = !estrecho || !!seleccion;

  return (
    <div className="bj-panel" style={{ gridTemplateColumns: estrecho ? '1fr' : 'minmax(260px, 340px) 1fr' }}>
      {mostrarLista ? (
        <ul className="bj-lista" aria-label="Conversaciones" style={estrecho ? { borderRight: 0 } : undefined}>
          {lista.map((c) => (
            <li key={c.contraparteId}>
              <button
                type="button"
                className="bj-item"
                aria-current={c.contraparteId === seleccion ? 'true' : undefined}
                onClick={() => elegir(c.contraparteId)}>
                <Avatar id={c.contraparteId} nombre={c.nombre} fotoUrl={c.fotoUrl} tamano={46} />
                <span className="bj-item-texto">
                  <span className="bj-item-fila">
                    <span className="bj-item-nombre">{c.nombre}</span>
                    {c.ultimoMensaje ? <span className="bj-item-hora">{horaLista(c.ultimoMensaje.creadoEn)}</span> : null}
                  </span>
                  <span className="bj-item-fila">
                    <span className={c.noLeidos ? 'bj-item-ultimo bj-fuerte' : 'bj-item-ultimo'}>
                      {c.ultimoMensaje
                        ? `${c.ultimoMensaje.deMi ? 'Tú: ' : ''}${c.ultimoMensaje.texto}`
                        : c.puedeEscribir
                          ? 'Sin mensajes todavía'
                          : c.detalle}
                    </span>
                    {c.noLeidos > 0 ? (
                      <span className="bj-item-cuenta" aria-label={`${c.noLeidos} sin leer`}>
                        {c.noLeidos}
                      </span>
                    ) : c.cerrada ? (
                      <Lock size={14} color={colores.tenue} strokeWidth={2.2} aria-label="Cerrada" />
                    ) : null}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {mostrarChat ? (
        seleccion ? (
          <Chat
            key={seleccion}
            token={token}
            esMedico={esMedico}
            esEquipo={esEquipo}
            contraparteId={seleccion}
            resumen={lista.find((c) => c.contraparteId === seleccion) ?? null}
            alCambiar={actualizar}
            volver={estrecho ? () => elegir(null) : null}
            estrecho={estrecho}
          />
        ) : (
          <div className="bj-chat bj-chat-vacio">Elige una conversación.</div>
        )
      ) : null}
    </div>
  );
}

function Chat({
  token,
  esMedico,
  esEquipo,
  contraparteId,
  resumen,
  alCambiar,
  volver,
  estrecho,
}: {
  token: string;
  esMedico: boolean;
  esEquipo: boolean;
  contraparteId: string;
  resumen: Conversacion | null;
  alCambiar: (id: string, cambio: Partial<Conversacion>) => void;
  volver: (() => void) | null;
  estrecho: boolean;
}) {
  const { conversacion, mensajes, error, enviar, reintentar, cerrar } = useConversacion(token, contraparteId, alCambiar);
  const c = conversacion ?? resumen;
  const soporte = esEquipo || c?.tipo === 'soporte';
  const [texto, setTexto] = useState('');
  const [cerrando, setCerrando] = useState(false);
  const cuerpo = useRef<HTMLDivElement>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const pegado = useRef(true);

  // Baja al último mensaje al abrir y cuando llega algo nuevo, salvo si el usuario subió a leer.
  useLayoutEffect(() => {
    const el = cuerpo.current;
    if (el && pegado.current) el.scrollTop = el.scrollHeight;
  }, [mensajes?.length]);

  // La caja crece con el texto hasta un tope.
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    el.style.overflowY = el.scrollHeight > 140 ? 'auto' : 'hidden';
  }, [texto]);

  const mandar = () => {
    if (enviar(texto)) {
      setTexto('');
      pegado.current = true;
      caja.current?.focus();
    }
  };
  const alTeclear = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      mandar();
    }
  };

  if (!c) {
    return (
      <div className="bj-chat bj-chat-vacio">
        {error ? <span className="bj-error">{error}</span> : <Cargando />}
      </div>
    );
  }

  return (
    <section className="bj-chat" aria-label={`Conversación con ${c.nombre}`}>
      <header className="bj-chat-cabeza">
        {volver ? (
          <button type="button" className="bj-redondo" onClick={volver} aria-label="Volver a las conversaciones">
            <ArrowLeft size={18} color={colores.tinta} strokeWidth={2.2} />
          </button>
        ) : null}
        <Avatar id={c.contraparteId} nombre={c.nombre} fotoUrl={c.fotoUrl} tamano={44} />
        <div className="bj-chat-quien">
          <strong>{c.nombre}</strong>
          <span>
            {c.detalle}
            {c.proximaCita ? (
              <span className="bj-chip">
                <CalendarClock size={13} color={colores.tinta} strokeWidth={2.2} />
                {cuandoAmigable(c.proximaCita)}
              </span>
            ) : null}
          </span>
        </div>
        {soporte ? null : esMedico ? (
          <button
            type="button"
            className={estrecho ? 'bj-pildora bj-solo-icono' : 'bj-pildora'}
            aria-label={c.cerrada ? 'Reabrir la conversación' : 'Cerrar la conversación'}
            disabled={cerrando}
            onClick={() => {
              setCerrando(true);
              void cerrar(!c.cerrada).finally(() => setCerrando(false));
            }}>
            {c.cerrada ? <LockOpen size={15} color="currentColor" strokeWidth={2.2} /> : <Lock size={15} color="currentColor" strokeWidth={2.2} />}
            {estrecho ? null : c.cerrada ? 'Reabrir' : 'Cerrar conversación'}
          </button>
        ) : (
          <button
            type="button"
            className={estrecho ? 'bj-pildora bj-solo-icono' : 'bj-pildora'}
            aria-label={`Reservar una cita con ${c.nombre}`}
            onClick={() => router.push(`/medico/${c.contraparteId}`)}>
            <CalendarPlus size={15} color="currentColor" strokeWidth={2.2} />
            {estrecho ? null : 'Reservar'}
          </button>
        )}
      </header>

      <div
        className="bj-cuerpo"
        ref={cuerpo}
        onScroll={(e) => {
          const el = e.currentTarget;
          pegado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}>
        <p className="bj-seguro">
          <ShieldCheck size={14} color={colores.tenue} strokeWidth={2.2} />
          {esEquipo
            ? 'Respondes como «Equipo de Sanu»: la persona no ve quién del equipo escribe. Los mensajes se guardan cifrados.'
            : soporte
              ? 'Te responde el equipo de Sanu, en horario de oficina. Ante una urgencia médica, llama al 911 o acude a emergencias.'
              : 'Los mensajes se guardan cifrados. Ante una urgencia, no esperes respuesta: llama al 911 o acude a emergencias.'}
        </p>
        {mensajes === null ? (
          <Cargando />
        ) : mensajes.length === 0 ? (
          <p className="bj-primero">
            {soporte && !esEquipo
              ? 'Cuéntanos en qué podemos ayudarte: una duda, un problema con la app o una sugerencia. Te respondemos aquí.'
              : c.puedeEscribir
                ? `Escribe tu primer mensaje a ${c.nombre}.`
                : 'Esta conversación no tiene mensajes.'}
          </p>
        ) : (
          mensajes.map((m, i) => {
            const dia = nombreDia(m.creadoEn);
            const nuevoDia = i === 0 || nombreDia(mensajes[i - 1].creadoEn) !== dia;
            const mismoAutor = i > 0 && !nuevoDia && mensajes[i - 1].deMi === m.deMi;
            return (
              <div key={m.id} className="bj-grupo">
                {nuevoDia ? <span className="bj-dia">{dia}</span> : null}
                <Burbuja m={m} junta={mismoAutor} reintentar={reintentar} />
              </div>
            );
          })
        )}
      </div>

      {error && mensajes ? (
        <p className="bj-error bj-error-pie" role="alert">
          {error}
        </p>
      ) : null}

      {c.puedeEscribir ? (
        <div className="bj-redactar">
          <textarea
            ref={caja}
            rows={1}
            value={texto}
            maxLength={2000}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={alTeclear}
            placeholder={soporte && !esEquipo ? 'Escribe al equipo de Sanu…' : `Escribe a ${c.nombre}…`}
            aria-label={`Mensaje para ${c.nombre}`}
          />
          <button type="button" className="bj-enviar" onClick={mandar} disabled={!texto.trim()} aria-label="Enviar">
            <SendHorizontal size={19} color="currentColor" strokeWidth={2.2} />
          </button>
        </div>
      ) : (
        <div className="bj-bloqueo">
          <Lock size={16} color={colores.tinta2} strokeWidth={2.2} />
          <span>{c.motivoBloqueo ?? 'No puedes escribir en esta conversación.'}</span>
          {!esMedico ? (
            <BotonTarjeta texto="Reservar cita" icono={CalendarPlus} onPress={() => router.push(`/medico/${c.contraparteId}`)} />
          ) : null}
        </div>
      )}
    </section>
  );
}

function Burbuja({ m, junta, reintentar }: { m: Mensaje; junta: boolean; reintentar: (m: Mensaje) => void }) {
  return (
    <div className={`bj-fila ${m.deMi ? 'bj-mia' : 'bj-suya'}${junta ? ' bj-junta' : ''}`}>
      <div className={`bj-burbuja${m.estado === 'fallido' ? ' bj-fallida' : ''}`}>
        <span className="bj-texto">{m.texto}</span>
        <span className="bj-hora">
          {m.estado === 'enviando' ? 'Enviando…' : m.estado === 'fallido' ? 'No se envió' : formatoHora(m.creadoEn)}
        </span>
      </div>
      {m.estado === 'fallido' ? (
        <button type="button" className="bj-reintentar" onClick={() => reintentar(m)}>
          Reintentar
        </button>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Avisos
// ---------------------------------------------------------------------------

/** La bandeja de avisos es la fuente de verdad en las tres plataformas (4.4). */
function ListaAvisos({ token, esMedico }: { token: string; esMedico: boolean }) {
  const esNegocio = useSesion().usuario?.rol === 'negocio';
  const [avisos, setAvisos] = useState<AvisoBandeja[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
  if (!avisos) return <Cargando />;
  if (avisos.length === 0) {
    return <Aviso icono={BellOff} titulo="No tienes avisos" texto="Aquí verás las confirmaciones y cambios de tus citas." />;
  }

  const nuevos = avisos.filter((a) => !a.leidoEn);
  const leidos = avisos.filter((a) => a.leidoEn);
  const fila = (a: AvisoBandeja) => (
    <li key={a.id}>
      <button type="button" className={a.leidoEn ? 'bj-aviso' : 'bj-aviso bj-aviso-nuevo'} onClick={() => abrir(a)}>
        <span className="bj-aviso-icono" aria-hidden>
          {a.tipo === 'equipo' ? (
            <Megaphone size={19} color={colores.tinta} strokeWidth={2.1} />
          ) : (
            <CalendarCheck2 size={19} color={colores.tinta} strokeWidth={2.1} />
          )}
        </span>
        <span className="bj-aviso-texto">
          {a.tipo === 'equipo' ? <span className="bj-aviso-de">Del equipo de Sanu</span> : null}
          <span className="bj-item-fila">
            <strong>
              {a.leidoEn ? null : <span className="bj-punto" aria-label="Nuevo" />}
              {a.titulo}
            </strong>
            <span className="bj-item-hora">{formatoFechaHora(a.creadoEn)}</span>
          </span>
          <span className="bj-aviso-cuerpo">{a.cuerpo}</span>
        </span>
      </button>
    </li>
  );

  return (
    <div className="bj-avisos">
      {nuevos.length > 0 ? (
        <section>
          <h2 className="bj-seccion">Nuevos</h2>
          <ul>{nuevos.map(fila)}</ul>
        </section>
      ) : null}
      {leidos.length > 0 ? (
        <section>
          <h2 className="bj-seccion">Anteriores</h2>
          <ul>{leidos.map(fila)}</ul>
        </section>
      ) : null}
    </div>
  );
}

const CSS = `
.bj-cabeza { align-items: flex-end; }
.bj-cabeza[data-compacta] .mc-cabeza-texto { flex-direction: row; align-items: center; justify-content: space-between; width: 100%; gap: 10px; }
.bj-cabeza[data-compacta] .mc-etiqueta, .bj-cabeza[data-compacta] .bj-sub { display: none; }
.bj-cabeza[data-compacta] .bj-pestanas { margin-top: 0; align-self: center; }
.bj-cabeza[data-compacta] .bj-pestana { min-height: 34px; padding: 0 10px; font-size: 13px; }
/* Sin la cabecera grande, el chat aprovecha la pantalla (deja libres los botones flotantes de abajo). */
:root:has(.bj-cabeza[data-compacta]) .bj-panel { height: max(380px, calc(100dvh - 285px)); }
.bj-sub { margin: 0; max-width: 520px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tenue}; }
.bj-pestanas {
  align-self: flex-start; display: inline-flex; gap: 4px; margin-top: 6px; padding: 4px; border-radius: 16px;
  background: ${colores.superficie2}; border: 1px solid ${colores.linea};
}
.bj-pestana {
  display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 16px; border-radius: 12px;
  background: none; border: 0; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta2}; transition: background-color 160ms ease, color 160ms ease;
}
.bj-pestana:hover { color: ${colores.tinta}; background: rgba(255,255,255,0.7); }
.bj-pestana[aria-selected="true"] { background: #fff; color: ${colores.tinta}; box-shadow: ${sombrasWeb.tarjeta}; }
.bj-cuenta { min-width: 20px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #FFB86B; color: ${colores.tinta}; font-size: 12px; line-height: 20px; text-align: center; }
.bj-pestana[aria-selected="true"] .bj-cuenta { background: ${colores.relleno}; color: ${colores.sobreTinta}; }
.bj-pestana:focus-visible, .bj-item:focus-visible, .bj-pildora:focus-visible, .bj-enviar:focus-visible, .bj-redondo:focus-visible, .bj-aviso:focus-visible, .bj-reintentar:focus-visible {
  outline: 3px solid ${colores.agua}; outline-offset: 2px;
}

.bj-panel {
  display: grid; height: clamp(420px, calc(100vh - 360px), 820px); overflow: hidden; border-radius: 28px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 24px 50px -36px rgba(${tonoSombra}, 0.45);
}
.bj-lista { list-style: none; margin: 0; padding: 10px; overflow-y: auto; border-right: 1px solid ${colores.linea}; display: flex; flex-direction: column; gap: 4px; }
.bj-item {
  width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px; border-radius: 18px; border: 1px solid transparent;
  background: none; cursor: pointer; text-align: left; transition: background-color 160ms ease;
}
.bj-item:hover { background: ${colores.superficie2}; }
.bj-item[aria-current="true"] { background: ${colores.aguaSuave}; border-color: ${colores.aguaBorde}; }
.bj-avatar {
  flex-shrink: 0; border-radius: 50%; overflow: hidden; display: inline-grid; place-items: center;
  font-family: ${fuentes.negrita}; color: ${colores.tinta}; box-shadow: 0 0 0 2px #fff, 0 6px 14px -8px rgba(${tonoSombra},0.5);
}
.bj-avatar-equipo { background: ${colores.superficie}; }
.bj-avatar img { width: 100%; height: 100%; object-fit: cover; }
.bj-item-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.bj-item-fila { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.bj-item-nombre { font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bj-item-hora { flex-shrink: 0; font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tenue}; }
.bj-item-ultimo { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bj-fuerte { color: ${colores.tinta}; font-family: ${fuentes.semi}; }
.bj-item-cuenta { flex-shrink: 0; min-width: 20px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.negrita}; font-size: 11px; line-height: 20px; text-align: center; }

.bj-chat { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.bj-chat-vacio { align-items: center; justify-content: center; font-family: ${fuentes.media}; color: ${colores.tenue}; }
.bj-chat-cabeza { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid ${colores.linea}; }
.bj-chat-quien { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.bj-chat-quien strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bj-chat-quien > span { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.bj-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; background: ${colores.aguaSuave}; color: ${colores.tinta}; font-size: 12px; }
.bj-pildora, .bj-redondo {
  flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; padding: 0 14px; border-radius: 999px;
  background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea}; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 14px; transition: background-color 160ms ease;
}
.bj-redondo, .bj-solo-icono { width: 38px; padding: 0; }
.bj-pildora:hover, .bj-redondo:hover { background: ${colores.superficie2}; }
.bj-pildora:disabled { opacity: 0.6; cursor: progress; }

.bj-cuerpo { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 18px 10px; display: flex; flex-direction: column; background: ${colores.superficie2}; }
.bj-seguro { align-self: center; max-width: 460px; margin: 0 0 10px; display: flex; gap: 7px; align-items: flex-start; padding: 8px 12px; border-radius: 14px; background: ${colores.superficie}; font-family: ${fuentes.media}; font-size: 12px; line-height: 1.45; color: ${colores.tenue}; text-align: left; }
.bj-seguro svg { flex-shrink: 0; margin-top: 1px; }
.bj-primero { margin: auto; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.bj-grupo { display: flex; flex-direction: column; }
.bj-dia { align-self: center; margin: 14px 0 8px; padding: 4px 12px; border-radius: 999px; background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta2}; }
.bj-fila { display: flex; flex-direction: column; margin-top: 10px; max-width: min(78%, 560px); }
.bj-junta { margin-top: 3px; }
.bj-mia { align-self: flex-end; align-items: flex-end; }
.bj-suya { align-self: flex-start; align-items: flex-start; }
.bj-burbuja { display: flex; flex-direction: column; gap: 4px; padding: 10px 14px 7px; border-radius: 20px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.45; }
.bj-mia .bj-burbuja { background: ${colores.relleno}; color: ${colores.sobreAgua}; border-bottom-right-radius: 6px; }
.bj-suya .bj-burbuja { background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea}; border-bottom-left-radius: 6px; }
.bj-junta.bj-mia .bj-burbuja { border-top-right-radius: 8px; }
.bj-junta.bj-suya .bj-burbuja { border-top-left-radius: 8px; }
.bj-texto { white-space: pre-wrap; overflow-wrap: anywhere; }
.bj-hora { align-self: flex-end; font-size: 11px; opacity: 0.7; }
.bj-fallida { opacity: 0.75; outline: 2px solid ${colores.error}; }
.bj-reintentar { margin-top: 4px; background: none; border: 0; padding: 2px 4px; cursor: pointer; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.error}; text-decoration: underline; }

.bj-redactar { display: flex; align-items: flex-end; gap: 10px; padding: 12px 14px; border-top: 1px solid ${colores.linea}; }
.bj-redactar textarea {
  flex: 1; resize: none; min-height: 46px; box-sizing: border-box; padding: 12px 18px; border-radius: 24px; border: 1px solid ${colores.linea};
  background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.4; color: ${colores.tinta}; outline: none;
  transition: border-color 160ms ease, background-color 160ms ease;
}
.bj-redactar textarea:focus { border-color: ${colores.aguaBorde}; background: ${colores.superficie}; box-shadow: 0 0 0 3px ${colores.aguaSuave}; }
.bj-enviar {
  flex-shrink: 0; width: 46px; height: 46px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center;
  background: linear-gradient(145deg, #FFFFFF -40%, ${colores.agua}); color: ${colores.sobreAgua}; box-shadow: 0 10px 22px -12px ${colores.agua};
  transition: transform 160ms ease, opacity 160ms ease;
}
.bj-enviar:hover:not(:disabled) { transform: translateY(-1px) scale(1.03); }
.bj-enviar:disabled { opacity: 0.45; cursor: default; box-shadow: none; }
.bj-bloqueo { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding: 14px 18px; border-top: 1px solid ${colores.linea}; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.bj-bloqueo > span { flex: 1; min-width: 200px; }
.bj-error { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
.bj-error-pie { margin: 0; padding: 8px 18px 0; }

.bj-vacio { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 48px 20px; border-radius: 28px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; text-align: center; }
.bj-vacio h2 { margin: 6px 0 0; font-family: ${fuentes.negrita}; font-weight: normal; font-size: 22px; color: ${colores.tinta}; }
.bj-vacio p { margin: 0 0 8px; max-width: 420px; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tenue}; }
.bj-vacio-icono { width: 64px; height: 64px; border-radius: 22px; display: grid; place-items: center; background: linear-gradient(145deg, #FFFFFF, #8EC5FF); box-shadow: 0 14px 28px -14px #8EC5FF; }

.bj-avisos { display: flex; flex-direction: column; gap: 18px; }
.bj-avisos ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.bj-seccion { margin: 0 0 8px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 14px; color: ${colores.tinta2}; text-transform: uppercase; letter-spacing: 0.6px; }
.bj-aviso {
  width: 100%; display: flex; gap: 14px; align-items: flex-start; padding: 14px 16px; border-radius: 20px; cursor: pointer; text-align: left;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; transition: transform 180ms ease, box-shadow 180ms ease;
}
.bj-aviso:hover { transform: translateY(-1px); box-shadow: 0 14px 30px -24px rgba(${tonoSombra},0.5); }
.bj-aviso-nuevo { border-color: ${colores.aguaBorde}; background: linear-gradient(120deg, ${colores.aguaSuave}, ${colores.superficie} 70%); }
.bj-aviso-icono { flex-shrink: 0; width: 40px; height: 40px; border-radius: 14px; display: grid; place-items: center; background: linear-gradient(145deg, #FFFFFF, #8EC5FF); box-shadow: 0 8px 18px -10px #8EC5FF; }
.bj-aviso-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.bj-aviso-texto strong { display: inline-flex; align-items: center; gap: 8px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta}; }
.bj-aviso-cuerpo { font-family: ${fuentes.media}; font-size: 14px; line-height: 1.45; color: ${colores.tenue}; }
.bj-aviso-de { font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.agua}; }
.bj-punto { width: 8px; height: 8px; border-radius: 50%; background: ${colores.agua}; box-shadow: 0 0 8px ${colores.agua}; }

@media (prefers-reduced-motion: reduce) {
  .bj-pestana, .bj-item, .bj-enviar, .bj-aviso, .bj-pildora { transition: none; }
  .bj-enviar:hover:not(:disabled), .bj-aviso:hover { transform: none; }
}
`;
