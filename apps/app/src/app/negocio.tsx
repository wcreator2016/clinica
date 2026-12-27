import { Ambulance, BadgeCheck, CircleAlert, ExternalLink, Hourglass, MessagesSquare, ShieldOff, Store, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { type CuentaNegocio, ErrorApi, pedir } from '@/api/cliente';
import { CabeceraVolver, FilaMenu, Nota } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { FichaNegocioMovil } from '@/componentes/negocio/ficha-movil';
import { CorregirRif, LugarNegocioMovil } from '@/componentes/negocio/lugar-movil';
import { SedesClinicaMovil } from '@/componentes/negocio/sedes-movil';
import { SolicitudesProveedorMovil } from '@/componentes/negocio/solicitudes-proveedor-movil';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { SubirDocumentoMovil } from '@/componentes/subir-documento';
import { EQUIPO_ID } from '@/datos/mensajes';
import { fechaCorta } from '@/datos/registro-profesional';
import { colores, espacios, fuentes } from '@/tema/tokens';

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
 * El negocio en la app: el estado de su cuenta, la foto del RIF, la ficha, su lugar en el mapa y, según lo
 * que sea, las sedes con sus médicos o las solicitudes de su zona.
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
      <CabeceraVolver titulo="Mi negocio" siNoHay="/perfil" />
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
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Store size={24} color={colores.tenue} strokeWidth={2.2} />
              <Texto variante="cuerpoSm" color={colores.tenue} style={{ fontFamily: fuentes.semi }}>
                {MARCA[cuenta.tipo]}
              </Texto>
            </View>
            <Texto variante="titulo">{cuenta.ficha.nombre}</Texto>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              RIF {cuenta.rif}
              {cuenta.ficha.ciudad ? ` · ${cuenta.ficha.ciudad}` : ''}
            </Texto>
          </View>
          <Estado token={token} cuenta={cuenta} onCuenta={setCuenta} />
          {esProveedor(cuenta) ? <SolicitudesProveedorMovil token={token} /> : null}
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
          {cuenta.tipo === 'clinica' ? (
            <SedesClinicaMovil token={token} onSedes={() => void cargar()} />
          ) : (
            <LugarNegocioMovil token={token} cuenta={cuenta} onCuenta={setCuenta} />
          )}
          {esProveedor(cuenta) ? null : (
            <FilaMenu icono={Ambulance} titulo="Traslados y técnicos" detalle="Pide una ambulancia o quien repare un equipo" onPress={() => router.push('/servicios')} />
          )}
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
      <Nota icono={BadgeCheck}>
        {esProveedor(c) ? 'Recibes las solicitudes de tu zona.' : 'Tu ficha está publicada en Sanu.'}{' '}
        {enPrueba && c.pruebaHasta
          ? `Prueba gratis hasta el ${fechaCorta(c.pruebaHasta)}.`
          : c.pagadoHasta
            ? `Suscripción pagada hasta el ${fechaCorta(c.pagadoHasta)}.`
            : ''}
      </Nota>
    ) : (
      <Nota icono={CircleAlert} alerta>
        {esProveedor(c)
          ? 'Tu suscripción no está vigente: no recibes solicitudes. Escríbenos para renovarla.'
          : 'Tu suscripción no está vigente: tu ficha no aparece en el directorio. Escríbenos para renovarla.'}
      </Nota>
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
    <Tarjeta style={{ gap: espacios.sm, borderWidth: 1, borderColor: rechazado ? colores.error : colores.linea }}>
      <Cabeza
        icono={rechazado ? CircleAlert : Hourglass}
        titulo={rechazado ? 'Necesitamos revisar tu registro' : c.documento && !faltaSede ? 'Tu registro está en revisión' : 'Completa tu registro'}
      />
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        {rechazado
          ? 'No pudimos aprobar tu negocio tal como está. Corrige lo que te indicamos y lo revisaremos de nuevo.'
          : !c.documento
            ? 'Sube una foto del RIF o del permiso sanitario para que el equipo de Sanu pueda verificar tu negocio.'
            : faltaSede
              ? 'Añade al menos una sede, más abajo: sin ella no podemos publicar tu ficha.'
              : 'Te avisaremos en tu bandeja en cuanto lo revisemos. Tu ficha aún no aparece en el directorio.'}
      </Texto>
      {rechazado && c.motivo ? <Texto variante="cuerpoSm">Motivo: {c.motivo}</Texto> : null}
      {rechazado ? <CorregirRif token={token} cuenta={c} onCuenta={onCuenta} /> : null}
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
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colores.superficie2, alignItems: 'center', justifyContent: 'center' }}>
        <Icono size={26} color={colores.tinta} strokeWidth={2} />
      </View>
      <Texto variante="encabezado" style={{ flex: 1, fontSize: 22 }}>
        {titulo}
      </Texto>
    </View>
  );
}
