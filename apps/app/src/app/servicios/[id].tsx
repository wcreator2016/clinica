import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CalendarClock, CircleAlert, CircleCheck, Flag, MapPin, MessageCircle, Phone, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { ErrorApi, pedir, type PresupuestoRecibido, type SolicitudDetalle } from '@/api/cliente';
import { Nota } from '@/componentes/app';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { Dato, Volver } from '@/componentes/cristal';
import { TextoError } from '@/componentes/formularios';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { categoria, enlaceWhatsapp, ESTADO_SOLICITUD, fechaServicio, montoServicio } from '@/datos/servicios';
import { colores, espacios, fuentes } from '@/tema/tokens';

const volver = () => (router.canGoBack() ? router.back() : router.replace('/servicios'));

/** Una solicitud propia: qué se pidió, los precios que llegan y la elección. */
export default function Solicitud() {
  const { id, nueva } = useLocalSearchParams<{ id: string; nueva?: string }>();
  return <RequiereSesion titulo="Lo que pediste">{(token) => <Detalle key={id} token={token} id={id} nueva={nueva === '1'} />}</RequiereSesion>;
}

function Detalle({ token, id, nueva }: { token: string; id: string; nueva: boolean }) {
  const [s, setS] = useState<SolicitudDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preguntando, setPreguntando] = useState<'cancelar' | 'cumplida' | null>(null);
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setS(await pedir<SolicitudDetalle>(`/servicios/solicitudes/${id}`, { token }));
      setError(null);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar lo que pediste.');
    }
  }, [id, token]);
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const accion = async (ruta: string, cuerpo?: unknown) => {
    setEnviando(true);
    setError(null);
    try {
      setS(await pedir<SolicitudDetalle>(`/servicios/solicitudes/${id}/${ruta}`, { metodo: 'POST', token, cuerpo }));
      setPreguntando(null);
      setEligiendo(null);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar el cambio.');
    } finally {
      setEnviando(false);
    }
  };
  const preguntar = (q: typeof preguntando) => {
    setPreguntando(q);
    setError(null);
  };

  if (!s) {
    return (
      <Pantalla>
        <Volver onPress={volver} />
        {error ? <Aviso icono={WifiOff} titulo="No pudimos cargarlo" texto={error} accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />} /> : <Cargando />}
      </Pantalla>
    );
  }
  const abierta = s.estado === 'abierta';

  return (
    <Pantalla>
      <Volver onPress={volver} />
      <View style={{ gap: 4 }}>
        <Texto variante="titulo" accessibilityRole="header">
          {categoria(s.linea, s.categoria)}
        </Texto>
        <Texto variante="cuerpo" color={colores.tenue}>
          {abierta ? (s.presupuestos.length === 0 ? 'Esperando precios' : 'Elige el que prefieras') : ESTADO_SOLICITUD[s.estado]}
        </Texto>
      </View>
      {nueva && abierta && s.presupuestos.length === 0 ? <Nota icono={CircleCheck}>Listo. Ya avisamos a los de tu zona.</Nota> : null}
      {s.estado === 'cumplida' ? <Nota icono={CircleCheck}>El servicio ya se hizo. Gracias por contárnoslo.</Nota> : null}
      {s.estado === 'cancelada' ? <Nota icono={CircleAlert}>{s.motivoCierre ? `Lo cancelaste: ${s.motivoCierre}` : 'Lo cancelaste.'}</Nota> : null}

      <Texto variante="subtitulo" accessibilityRole="header">
        {s.estado === 'asignada' || s.estado === 'cumplida' ? 'A quién elegiste' : 'Precios'}
      </Texto>
      {s.presupuestos.length === 0 ? (
        <Texto variante="cuerpo" color={colores.tinta2}>
          {abierta ? 'Aún no ha llegado ninguno. Te avisaremos en la app.' : s.estado === 'vencida' ? 'Nadie respondió a tiempo.' : 'Se cerró sin precios.'}
        </Texto>
      ) : (
        s.presupuestos.map((p) => (
          <Precio
            key={p.id}
            p={p}
            abierta={abierta}
            confirmando={eligiendo === p.id}
            enviando={enviando}
            onElegir={(v) => {
              setEligiendo(v ? p.id : null);
              setError(null);
            }}
            onConfirmar={() => void accion('elegir', { presupuestoId: p.id })}
          />
        ))
      )}
      <TextoError>{error}</TextoError>

      {s.estado === 'asignada' ? (
        preguntando === 'cancelar' ? (
          <Tarjeta style={{ gap: espacios.md }}>
            <Campo etiqueta="¿Por qué lo cancelas?" placeholder="Cambiaron la fecha del alta" ayuda="Se lo contamos a quien elegiste." value={motivo} maxLength={300} multiline onChangeText={setMotivo} />
            <Boton titulo="Cancelar el servicio" variante="peligro" compacto cargando={enviando} desactivado={motivo.trim().length < 5} onPress={() => void accion('cancelar', { motivo: motivo.trim() })} />
            <Boton titulo="No, dejarlo" variante="secundario" compacto onPress={() => preguntar(null)} />
          </Tarjeta>
        ) : preguntando === 'cumplida' ? (
          <Tarjeta style={{ gap: espacios.md }}>
            <Texto variante="cuerpo">¿Ya hicieron el servicio?</Texto>
            <Boton titulo="Sí, ya lo hicieron" compacto cargando={enviando} onPress={() => void accion('cumplida')} />
            <Boton titulo="Todavía no" variante="secundario" compacto onPress={() => preguntar(null)} />
          </Tarjeta>
        ) : (
          <>
            <Boton titulo="Ya hicieron el servicio" icono={CircleCheck} variante="secundario" onPress={() => preguntar('cumplida')} />
            <Boton titulo="Cancelar el servicio" variante="peligro" onPress={() => preguntar('cancelar')} />
          </>
        )
      ) : null}

      <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Lo que pediste
      </Texto>
      <Dato icono={MapPin}>
        {s.destinoDireccion ? 'Desde: ' : ''}
        {s.direccion}, {s.ciudad}
      </Dato>
      {s.destinoDireccion ? (
        <Dato icono={Flag}>
          Hasta: {s.destinoDireccion}, {s.destinoCiudad}
          {s.idaYVuelta ? ' (ida y vuelta)' : ''}
        </Dato>
      ) : null}
      {s.fechaDeseada ? <Dato icono={CalendarClock}>{fechaServicio(s.fechaDeseada)}</Dato> : null}
      <Dato icono={Phone}>{s.telefono}</Dato>
      <Texto variante="cuerpo" color={colores.tinta2}>
        {s.descripcion}
      </Texto>

      {abierta ? (
        preguntando === 'cancelar' ? (
          <Tarjeta style={{ gap: espacios.md }}>
            <Texto variante="cuerpo">¿Seguro que ya no lo necesitas?</Texto>
            <Boton titulo="Sí, cancelar" variante="peligro" compacto cargando={enviando} onPress={() => void accion('cancelar')} />
            <Boton titulo="No, dejarlo" variante="secundario" compacto onPress={() => preguntar(null)} />
          </Tarjeta>
        ) : (
          <Boton titulo="Ya no lo necesito" variante="peligro" onPress={() => preguntar('cancelar')} />
        )
      ) : null}
      {s.estado === 'vencida' ? <Boton titulo="Pedirlo otra vez" onPress={() => router.replace({ pathname: '/servicios/nueva', params: { linea: s.linea } })} /> : null}
    </Pantalla>
  );
}

function Precio({
  p,
  abierta,
  confirmando,
  enviando,
  onElegir,
  onConfirmar,
}: {
  p: PresupuestoRecibido;
  abierta: boolean;
  confirmando: boolean;
  enviando: boolean;
  onElegir: (v: boolean) => void;
  onConfirmar: () => void;
}) {
  const { telefono, whatsapp } = p.contacto ?? { telefono: null, whatsapp: null };
  return (
    <Tarjeta style={{ gap: 12 }}>
      <Texto variante="titulo">{montoServicio(p.monto, p.moneda)}</Texto>
      <View>
        <Texto variante="encabezado">{p.proveedor.nombre}</Texto>
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          {p.proveedor.ciudad}
          {p.proveedor.descripcion ? `. ${p.proveedor.descripcion}` : ''}
        </Texto>
      </View>
      {p.mensaje ? <Texto variante="cuerpo">«{p.mensaje}»</Texto> : null}
      {telefono ? <Boton titulo="Llamar" etiquetaAccesible={`Llamar a ${p.proveedor.nombre}`} icono={Phone} onPress={() => void Linking.openURL(`tel:${telefono.replace(/\s/g, '')}`)} /> : null}
      {whatsapp ? <Boton titulo="WhatsApp" icono={MessageCircle} variante="secundario" onPress={() => void Linking.openURL(enlaceWhatsapp(whatsapp))} /> : null}
      {p.contacto && !telefono && !whatsapp ? <Texto variante="cuerpo">Correo: {p.contacto.correo}</Texto> : null}
      {!abierta ? null : confirmando ? (
        <>
          <Texto variante="cuerpo" style={{ fontFamily: fuentes.semi }}>
            Le daremos tu teléfono y tu dirección, y tú recibirás los suyos.
          </Texto>
          <Boton titulo="Sí, elegir este" compacto cargando={enviando} onPress={onConfirmar} />
          <Boton titulo="Volver" variante="secundario" compacto onPress={() => onElegir(false)} />
        </>
      ) : (
        <Boton titulo="Elegir este" etiquetaAccesible={`Elegir a ${p.proveedor.nombre} por ${montoServicio(p.monto, p.moneda)}`} compacto onPress={() => onElegir(true)} />
      )}
    </Tarjeta>
  );
}
