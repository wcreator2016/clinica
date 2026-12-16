import { ArrowLeft, BadgeCheck, CircleAlert, ExternalLink, Hourglass, MessagesSquare, Monitor, ShieldOff, Store, WifiOff } from 'lucide-react-native';
import { type ReactNode, useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { type CuentaNegocio, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { FichaNegocioMovil } from '@/componentes/negocio/ficha-movil';
import { SedesClinicaMovil } from '@/componentes/negocio/sedes-movil';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { SubirDocumentoMovil } from '@/componentes/subir-documento';
import { EQUIPO_ID } from '@/datos/mensajes';
import { fechaCorta } from '@/datos/registro-profesional';
import { colores, espacios, fuentes, radios } from '@/tema/tokens';

const MARCA: Record<CuentaNegocio['tipo'], string> = {
  clinica: 'Sanu Clínica',
  farmacia: 'Sanu Farma',
  laboratorio: 'Sanu Lab',
  imagen: 'Sanu Lab',
  traslados: 'Sanu Traslados',
  tecnica: 'Sanu Técnica',
};

const hoyCaracas = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());
const esProveedor = (c: CuentaNegocio) => c.tipo === 'traslados' || c.tipo === 'tecnica';
const escribirEquipo = () => router.push({ pathname: '/conversacion/[id]', params: { id: EQUIPO_ID } });

/**
 * El negocio en la app: el estado de su cuenta, la foto del RIF, la ficha y, en las clínicas, los médicos
 * de cada sede. Lo que pide el mapa (crear o mover sedes, la ubicación, la zona) y las solicitudes de los
 * proveedores siguen en la web.
 */
export default function PanelNegocio() {
  return <RequiereSesion titulo="Mi negocio">{(token) => <Contenido token={token} />}</RequiereSesion>;
}

function Contenido({ token }: { token: string }) {
  const [cuenta, setCuenta] = useState<CuentaNegocio | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setCuenta(await pedir<CuentaNegocio>('/negocio/cuenta', { token }));
      setError(null);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tu negocio.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: espacios.sm }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/perfil'))}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={6}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 }}>
          <ArrowLeft size={20} color={colores.tinta} strokeWidth={2.2} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header">
          Mi negocio
        </Texto>
      </View>
      {error && !cuenta ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tu negocio"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : !cuenta ? (
        <Cargando />
      ) : (
        <>
          <Tarjeta style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Store size={14} color={colores.agua} strokeWidth={2.4} />
              <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }}>
                {MARCA[cuenta.tipo]}
              </Texto>
            </View>
            <Texto variante="encabezado" style={{ fontSize: 19 }}>
              {cuenta.ficha.nombre}
            </Texto>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              RIF {cuenta.rif}
              {cuenta.ficha.ciudad ? ` · ${cuenta.ficha.ciudad}` : ''}
            </Texto>
          </Tarjeta>
          <Estado token={token} cuenta={cuenta} onCuenta={setCuenta} />
          {cuenta.visible && !esProveedor(cuenta) ? (
            <Boton
              titulo="Ver mi ficha pública"
              icono={ExternalLink}
              variante="secundario"
              onPress={() =>
                router.push(
                  cuenta.tipo === 'clinica'
                    ? { pathname: '/clinica/[slug]', params: { slug: cuenta.ficha.slug } }
                    : { pathname: '/lugar/[slug]', params: { slug: cuenta.ficha.slug } },
                )
              }
            />
          ) : null}
          <FichaNegocioMovil key={cuenta.ficha.slug} token={token} cuenta={cuenta} onCuenta={setCuenta} />
          {cuenta.tipo === 'clinica' ? <SedesClinicaMovil token={token} /> : null}
          <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: radios.md, backgroundColor: colores.superficie2 }}>
            <Monitor size={18} color={colores.tinta2} strokeWidth={2} />
            <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
              {esProveedor(cuenta)
                ? 'Tu zona y las solicitudes de tus clientes se gestionan en Sanu desde un computador.'
                : cuenta.tipo === 'clinica'
                  ? 'Para añadir una sede o cambiar su lugar en el mapa, entra en Sanu desde un computador.'
                  : 'Para cambiar el lugar de tu local en el mapa, entra en Sanu desde un computador.'}
            </Texto>
          </View>
          <Boton titulo="Escribir al equipo de Sanu" icono={MessagesSquare} variante="secundario" onPress={escribirEquipo} />
        </>
      )}
    </Pantalla>
  );
}

function Estado({ token, cuenta: c, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  const hoy = hoyCaracas();
  if (c.estado === 'aprobado') {
    const enPrueba = c.pruebaHasta && c.pruebaHasta >= hoy && !(c.pagadoHasta && c.pagadoHasta >= hoy);
    return c.visible ? (
      <Franja icono={BadgeCheck} alerta={false}>
        {esProveedor(c) ? 'Recibes las solicitudes de tu zona.' : 'Tu ficha está publicada en Sanu.'}{' '}
        {enPrueba && c.pruebaHasta
          ? `Prueba gratis hasta el ${fechaCorta(c.pruebaHasta)}.`
          : c.pagadoHasta
            ? `Suscripción pagada hasta el ${fechaCorta(c.pagadoHasta)}.`
            : ''}
      </Franja>
    ) : (
      <Franja icono={CircleAlert} alerta>
        {esProveedor(c)
          ? 'Tu suscripción no está vigente: no recibes solicitudes. Escríbenos para renovarla.'
          : 'Tu suscripción no está vigente: tu ficha no aparece en el directorio. Escríbenos para renovarla.'}
      </Franja>
    );
  }
  if (c.estado === 'suspendido') {
    return (
      <Tarjeta style={{ gap: espacios.sm, borderWidth: 1, borderColor: colores.error }}>
        <Cabeza icono={ShieldOff} titulo="Tu negocio está suspendido" />
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          Tu ficha no aparece en el directorio de Sanu.
        </Texto>
        {c.motivo ? <Texto variante="cuerpoSm">Motivo: {c.motivo}</Texto> : null}
      </Tarjeta>
    );
  }

  const rechazado = c.estado === 'rechazado';
  const faltaSede = c.tipo === 'clinica' && c.sedes === 0;
  return (
    <Tarjeta style={{ gap: espacios.sm, borderWidth: 1, borderColor: rechazado ? colores.error : colores.aguaBorde }}>
      <Cabeza
        icono={rechazado ? CircleAlert : Hourglass}
        titulo={rechazado ? 'Necesitamos revisar tu registro' : c.documento && !faltaSede ? 'Tu registro está en revisión' : 'Completa tu registro'}
      />
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        {rechazado
          ? 'No pudimos aprobar tu negocio tal como está. Corrige lo que te indicamos y lo revisaremos de nuevo. Si hay que cambiar el RIF, hazlo desde la web.'
          : !c.documento
            ? 'Sube una foto del RIF o del permiso sanitario para que el equipo de Sanu pueda verificar tu negocio.'
            : faltaSede
              ? 'Marca al menos una sede en el mapa desde la web: sin ella no podemos publicar tu ficha.'
              : 'Te avisaremos en tu bandeja en cuanto lo revisemos. Tu ficha aún no aparece en el directorio.'}
      </Texto>
      {rechazado && c.motivo ? <Texto variante="cuerpoSm">Motivo: {c.motivo}</Texto> : null}
      {!c.documento || rechazado ? (
        <SubirDocumentoMovil<CuentaNegocio>
          token={token}
          ruta="/negocio/documento"
          pista="Una foto nítida donde se lean la razón social y el número de RIF. Solo la ve el equipo de Sanu."
          yaSubido={c.documento}
          onSubido={onCuenta}
        />
      ) : null}
    </Tarjeta>
  );
}

function Cabeza({ icono: Icono, titulo }: { icono: typeof Hourglass; titulo: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colores.superficie2, alignItems: 'center', justifyContent: 'center' }}>
        <Icono size={19} color={colores.tinta} strokeWidth={2} />
      </View>
      <Texto variante="encabezado" style={{ flex: 1, fontSize: 17 }}>
        {titulo}
      </Texto>
    </View>
  );
}

function Franja({ icono: Icono, alerta, children }: { icono: typeof Hourglass; alerta: boolean; children: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        padding: 12,
        borderRadius: radios.md,
        borderWidth: 1,
        backgroundColor: alerta ? colores.superficie : colores.aguaSuave,
        borderColor: alerta ? colores.error : colores.aguaBorde,
      }}>
      <Icono size={18} color={colores.tinta} strokeWidth={2.2} />
      <Texto variante="cuerpoSm" style={{ flex: 1 }}>
        {children}
      </Texto>
    </View>
  );
}
