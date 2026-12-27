import { useFocusEffect } from 'expo-router';
import { CalendarClock, MapPin, MessageCircle, Navigation, Phone, Route } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { ErrorApi, pedir, type SolicitudProveedor } from '@/api/cliente';
import { Boton, Campo, Cargando, Tarjeta, Texto } from '@/componentes/base';
import { Dato } from '@/componentes/cristal';
import { Fichas, TextoError } from '@/componentes/formularios';
import { categoria, enlaceWhatsapp, fechaServicio, montoServicio } from '@/datos/servicios';
import { colores, espacios, fuentes } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

interface Respuesta {
  activo: boolean;
  solicitudes: SolicitudProveedor[];
}
const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);

/** Las solicitudes que ve un proveedor en el teléfono: las que lo eligieron, las abiertas de su zona y las cerradas. */
export function SolicitudesProveedorMovil({ token }: { token: string }) {
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    try {
      setDatos(await pedir<Respuesta>('/proveedor/solicitudes', { token }));
      setError(null);
    } catch (e) {
      setError(mensaje(e, 'No pudimos cargar las solicitudes.'));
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
  const elegidas = datos.solicitudes.filter((s) => s.miPresupuesto?.estado === 'elegido' && s.estado === 'asignada');
  const abiertas = datos.solicitudes.filter((s) => s.estado === 'abierta' && s.miPresupuesto?.estado !== 'elegido');
  const cerradas = datos.solicitudes.filter((s) => s.estado !== 'abierta' && !elegidas.includes(s));
  const grupo = (titulo: string, lista: SolicitudProveedor[], vacio?: string) =>
    lista.length || vacio ? (
      <View style={{ gap: espacios.sm, marginTop: espacios.sm }}>
        <Texto variante="subtitulo" accessibilityRole="header">
          {titulo}
        </Texto>
        {lista.length ? (
          lista.map((s) => <Solicitud key={s.id} s={s} token={token} onDatos={setDatos} />)
        ) : (
          <Texto variante="cuerpo" color={colores.tinta2}>
            {vacio}
          </Texto>
        )}
      </View>
    ) : null;

  return (
    <>
      {grupo('Te eligieron', elegidas)}
      {datos.activo ? grupo('Solicitudes de tu zona', abiertas, 'Ahora no hay ninguna. Te avisaremos cuando llegue.') : null}
      {grupo('Ya cerradas', cerradas)}
    </>
  );
}

function Solicitud({ s, token, onDatos }: { s: SolicitudProveedor; token: string; onDatos: (r: Respuesta) => void }) {
  const [editando, setEditando] = useState(false);
  const mio = s.miPresupuesto;
  const puede = s.estado === 'abierta' && (!mio || mio.estado === 'enviado' || mio.estado === 'retirado');
  const contacto = s.contacto;
  const sello =
    mio?.estado === 'elegido' && s.estado === 'cumplida'
      ? 'Servicio cumplido'
      : mio?.estado === 'elegido' && s.estado === 'cancelada'
        ? 'Lo cancelaron'
        : mio?.estado === 'descartado'
          ? 'Eligieron a otro'
          : null;
  return (
    <Tarjeta style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Texto variante="encabezado">{categoria(s.linea, s.categoria)}</Texto>
        {sello ? (
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {sello}
          </Texto>
        ) : null}
      </View>
      <Texto variante="cuerpo">{s.descripcion}</Texto>
      <Dato icono={s.destinoCiudad ? Route : MapPin}>
        {s.destinoCiudad
          ? `De ${s.ciudad} a ${s.destinoCiudad}${s.trayectoKm !== null ? `, ${s.trayectoKm.toLocaleString('es-VE')} km` : ''}${s.idaYVuelta ? ', ida y vuelta' : ''}`
          : s.ciudad}
      </Dato>
      {s.fechaDeseada ? <Dato icono={CalendarClock}>{fechaServicio(s.fechaDeseada)}</Dato> : null}
      <Dato icono={Navigation}>A {s.distanciaKm.toLocaleString('es-VE')} km de ti</Dato>
      {s.motivoCancelacion ? <Texto variante="cuerpo">Por qué lo cancelaron: {s.motivoCancelacion}</Texto> : null}

      {contacto ? (
        <View style={{ gap: 12 }}>
          <Texto variante="cuerpo" style={{ fontFamily: fuentes.negrita }}>
            Ponte de acuerdo con {contacto.nombre}
          </Texto>
          <Texto variante="cuerpo">
            {s.destinoCiudad ? 'Se recoge en: ' : 'Dirección: '}
            {contacto.direccion}
          </Texto>
          <Boton titulo={`Llamar al ${contacto.telefono}`} icono={Phone} compacto onPress={() => void Linking.openURL(`tel:${contacto.telefono.replace(/\s/g, '')}`)} />
          <Boton titulo="WhatsApp" icono={MessageCircle} variante="secundario" compacto onPress={() => void Linking.openURL(enlaceWhatsapp(contacto.telefono))} />
          <Boton titulo="Cómo llegar" icono={Navigation} variante="secundario" compacto onPress={() => abrirRuta(contacto.lat, contacto.lng)} />
          {contacto.destinoDireccion && contacto.destinoLat !== null && contacto.destinoLng !== null ? (
            <>
              <Texto variante="cuerpo">Se lleva a: {contacto.destinoDireccion}</Texto>
              <Boton titulo="Ver el destino" icono={Navigation} variante="secundario" compacto onPress={() => abrirRuta(contacto.destinoLat!, contacto.destinoLng!)} />
            </>
          ) : null}
        </View>
      ) : editando && puede ? (
        <Presupuesto
          id={s.id}
          token={token}
          inicial={mio}
          onCancelar={() => setEditando(false)}
          onListo={(r) => {
            setEditando(false);
            onDatos(r);
          }}
        />
      ) : (
        <>
          {mio && mio.estado !== 'retirado' ? (
            <Texto variante="cuerpo">
              Tu precio: <Texto style={{ fontFamily: fuentes.negrita }}>{montoServicio(mio.monto, mio.moneda)}</Texto>
              {mio.mensaje ? `. ${mio.mensaje}` : ''}
            </Texto>
          ) : null}
          {puede ? (
            <Boton
              titulo={mio?.estado === 'enviado' ? 'Cambiar mi precio' : 'Enviar mi precio'}
              variante={mio?.estado === 'enviado' ? 'secundario' : 'primario'}
              compacto
              onPress={() => setEditando(true)}
            />
          ) : null}
        </>
      )}
    </Tarjeta>
  );
}

function Presupuesto({
  id,
  token,
  inicial,
  onCancelar,
  onListo,
}: {
  id: string;
  token: string;
  inicial: SolicitudProveedor['miPresupuesto'];
  onCancelar: () => void;
  onListo: (r: Respuesta) => void;
}) {
  const [monto, setMonto] = useState(inicial ? String(inicial.monto).replace('.', ',') : '');
  const [moneda, setMoneda] = useState<'USD' | 'VES'>(inicial?.moneda ?? 'USD');
  const [texto, setTexto] = useState(inicial?.mensaje ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enviar = async () => {
    const limpio = monto.trim();
    const valor = Number(limpio.includes(',') ? limpio.replace(/\./g, '').replace(',', '.') : limpio);
    if (!(valor > 0)) return setError('Escribe tu precio.');
    setEnviando(true);
    setError(null);
    try {
      onListo(
        await pedir<Respuesta>(`/proveedor/solicitudes/${id}/presupuesto`, {
          metodo: 'PUT',
          token,
          cuerpo: { monto: valor, moneda, mensaje: texto.trim() || undefined },
        }),
      );
    } catch (e) {
      setError(mensaje(e, 'No pudimos enviar tu precio.'));
      setEnviando(false);
    }
  };
  return (
    <View style={{ gap: espacios.md }}>
      <Fichas
        etiqueta="Cobras en"
        opciones={[
          { valor: 'USD', texto: 'Dólares' },
          { valor: 'VES', texto: 'Bolívares' },
        ]}
        elegida={moneda}
        onElegir={(m) => setMoneda(m as 'USD' | 'VES')}
      />
      <Campo etiqueta="Tu precio" placeholder="45" keyboardType="decimal-pad" value={monto} onChangeText={setMonto} />
      <Campo
        etiqueta="Mensaje (opcional)"
        placeholder="Qué incluye, cuándo puedes ir…"
        value={texto}
        maxLength={600}
        multiline
        textAlignVertical="top"
        style={{ minHeight: 100, paddingTop: 14 }}
        onChangeText={setTexto}
      />
      <TextoError>{error}</TextoError>
      <View style={{ gap: espacios.sm }}>
        <Boton titulo={inicial?.estado === 'enviado' ? 'Guardar' : 'Enviar'} compacto cargando={enviando} onPress={() => void enviar()} />
        <Boton titulo="Cancelar" compacto variante="secundario" onPress={onCancelar} />
      </View>
    </View>
  );
}
