import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, BadgeCheck, CircleCheck, FileText, MapPin, Store } from 'lucide-react-native';
import { type FormEvent, useState } from 'react';
import { View } from 'react-native';
import { type CuentaNegocio, ErrorApi, type TipoNegocio } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { SubirDocumento } from '@/componentes/web/documento-verificacion';
import { CampoClaveWeb } from '@/componentes/web/campo-clave';
import { CSS_REGISTRO } from '@/componentes/web/registro-estilos';
import { type Punto, SelectorUbicacion } from '@/componentes/web/selector-ubicacion';
import { DIAS_PRUEBA } from '@/datos/registro-profesional';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes } from '@/tema/tokens';
import { useVentana } from '@/componentes/web/use-ventana';

type Linea = 'clinica' | 'farmacia' | 'laboratorio' | 'traslados' | 'tecnica';

/** Radios de zona que se ofrecen a los proveedores, en km. */
const RADIOS = [10, 25, 50, 100, 200];

/** Cómo se presenta cada línea en el registro. */
const LINEAS: Record<Linea, { marca: string; titular: string; texto: string; tipos: { tipo: TipoNegocio; nombre: string }[] }> = {
  clinica: {
    marca: 'Sanu Clínica',
    titular: 'Tu clínica, con sus sedes y sus médicos.',
    texto: 'Publica la ficha de tu clínica o centro médico, marca sus sedes en el mapa y vincula a tus médicos.',
    tipos: [{ tipo: 'clinica', nombre: 'Clínica o centro médico' }],
  },
  farmacia: {
    marca: 'Sanu Farma',
    titular: 'Que te encuentren cuando más te necesitan.',
    texto: 'Tu farmacia en el mapa de Sanu, con su horario, su teléfono y su WhatsApp.',
    tipos: [{ tipo: 'farmacia', nombre: 'Farmacia' }],
  },
  laboratorio: {
    marca: 'Sanu Lab',
    titular: 'Tu laboratorio, a un toque de cada paciente.',
    texto: 'Laboratorios clínicos y centros de imagen: tu ficha en el directorio y en el mapa.',
    tipos: [
      { tipo: 'laboratorio', nombre: 'Laboratorio clínico' },
      { tipo: 'imagen', nombre: 'Centro de imagen' },
    ],
  },
  traslados: {
    marca: 'Sanu Traslados',
    titular: 'Cada traslado, con quien está más cerca.',
    texto: 'Ambulancias y paramédicos: recibe las solicitudes de traslado de tu zona y envía tu presupuesto.',
    tipos: [{ tipo: 'traslados', nombre: 'Traslados' }],
  },
  tecnica: {
    marca: 'Sanu Técnica',
    titular: 'Que ningún equipo se quede parado.',
    texto: 'Ingeniería biomédica: recibe las solicitudes de mantenimiento y reparación de tu zona y envía tu presupuesto.',
    tipos: [{ tipo: 'tecnica', nombre: 'Servicio técnico' }],
  },
};

const esLinea = (t: string | undefined): t is Linea => !!t && t in LINEAS;
const esProveedor = (l: Linea) => l === 'traslados' || l === 'tecnica';

/** Registro de negocios (Sanu Clínica, Farma y Lab): cuenta, datos del negocio, documento y siguiente paso. */
export default function RegistroNegocioWeb() {
  const params = useLocalSearchParams<{ tipo?: string }>();
  const linea: Linea = esLinea(params.tipo) ? params.tipo : 'clinica';
  const info = LINEAS[linea];
  const { cargando, token, usuario, cerrar } = useSesion();
  const { width } = useVentana();
  const ancho = width >= 980;
  const [paso, setPaso] = useState<'datos' | 'documento' | 'listo'>('datos');
  const [documento, setDocumento] = useState(false);
  const [creando, setCreando] = useState(false);

  if (cargando) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo, justifyContent: 'center' }}>
        <Cargando />
      </View>
    );
  }
  if (token && usuario?.rol === 'negocio' && paso === 'datos' && !creando) return <Redirect href="/negocio" />;

  const pasos = [
    { icono: Store, texto: esProveedor(linea) ? 'Crea la cuenta con tus datos, tu RIF y tu zona.' : 'Crea la cuenta con los datos de tu negocio y su RIF.' },
    {
      icono: FileText,
      texto: esProveedor(linea) ? 'Sube una foto del RIF o de tu credencial.' : 'Sube una foto del RIF o del permiso sanitario.',
    },
    linea === 'clinica'
      ? { icono: MapPin, texto: 'Marca tus sedes en el mapa.' }
      : esProveedor(linea)
        ? { icono: MapPin, texto: 'Recibe las solicitudes de tu zona y envía tus presupuestos.' }
        : { icono: MapPin, texto: 'Revisa tu ficha: horario, teléfono y WhatsApp.' },
    { icono: BadgeCheck, texto: `El equipo de Sanu te aprueba y empiezas con ${DIAS_PRUEBA} días gratis.` },
  ];
  const hecho = paso === 'datos' ? 0 : paso === 'documento' ? 1 : 2;

  return (
    <div className="rp" style={{ flexDirection: ancho ? 'row' : 'column' }}>
      <style>{CSS_REGISTRO + CSS}</style>
      {ancho ? (
        <aside className="rp-panel">
          <a className="rp-marca" href="/" onClick={(e) => (e.preventDefault(), router.replace('/'))}>
            <MarcaSanu tamano={36} variante="oscura" />
            <span>sanu</span>
          </a>
          <div className="rp-panel-texto">
            <span className="rp-sello">{info.marca}</span>
            <h1>{info.titular}</h1>
            <p>{info.texto}</p>
          </div>
          <ol className="rp-pasos">
            {pasos.map(({ icono: Icono, texto }, i) => (
              <li key={texto} className={i <= hecho ? 'rp-paso-hecho' : undefined}>
                <span className="rp-paso-icono">
                  <Icono size={18} color={i <= hecho ? colores.aguaTexto : colores.sobreAgua} strokeWidth={2.2} />
                </span>
                {texto}
              </li>
            ))}
          </ol>
        </aside>
      ) : null}

      <main className="rp-lado">
        <div className="rp-columna" style={{ maxWidth: linea === 'clinica' ? 560 : 640 }}>
          {!ancho ? (
            <div className="rp-marca-movil">
              <MarcaSanu tamano={34} />
              <span>{info.marca}</span>
            </div>
          ) : null}
          {paso === 'datos' ? (
            <a
              className="rp-volver"
              href={`/profesionales/${linea}`}
              onClick={(e) => (e.preventDefault(), router.push({ pathname: '/profesionales/[tipo]', params: { tipo: linea } }))}>
              <ArrowLeft size={18} color={colores.tinta2} strokeWidth={2} />
              Volver a {info.marca}
            </a>
          ) : null}

          {paso === 'datos' && token && usuario && usuario.rol !== 'negocio' && !creando ? (
            <section className="rp-tarjeta">
              <h2>Ya tienes una sesión abierta</h2>
              <p className="rp-texto">
                Estás dentro como {usuario.nombre}. La cuenta del negocio es aparte: cierra esta sesión para crearla con otro correo.
              </p>
              <button type="button" className="rp-primario" onClick={() => void cerrar()}>
                Cerrar sesión
              </button>
            </section>
          ) : paso === 'datos' ? (
            <FormularioNegocio
              linea={linea}
              onInicio={() => setCreando(true)}
              onFallo={() => setCreando(false)}
              onCreada={() => {
                setPaso('documento');
                setCreando(false);
              }}
            />
          ) : paso === 'documento' && token ? (
            <section className="rp-tarjeta">
              <span className="rp-etiqueta">Paso 2 de 3</span>
              <h2>Verifica tu negocio</h2>
              <p className="rp-texto">
                {esProveedor(linea)
                  ? 'Para aprobar tu cuenta, el equipo de Sanu comprueba el RIF y tu credencial (paramédico, ingeniero o técnico) con una foto.'
                  : 'Para aprobar tu cuenta, el equipo de Sanu comprueba el RIF con una foto del documento o del permiso sanitario.'}
              </p>
              <SubirDocumento<CuentaNegocio>
                token={token}
                ruta="/negocio/documento"
                boton={esProveedor(linea) ? 'Subir foto del RIF o de la credencial' : 'Subir foto del RIF o del permiso'}
                pista="Una foto nítida donde se lean el nombre y el número. Solo la ve el equipo de Sanu."
                yaSubido={documento}
                onSubido={() => setDocumento(true)}
              />
              <div className="rp-acciones">
                <button type="button" className="rp-primario" onClick={() => setPaso('listo')} disabled={!documento}>
                  Continuar
                </button>
                {!documento ? (
                  <button type="button" className="rp-secundario" onClick={() => setPaso('listo')}>
                    Lo haré después
                  </button>
                ) : null}
              </div>
            </section>
          ) : (
            <section className="rp-tarjeta">
              <span className="rp-listo-icono" aria-hidden>
                <CircleCheck size={30} color={colores.tinta} strokeWidth={2} />
              </span>
              <h2>Tu registro está en revisión</h2>
              <p className="rp-texto">
                {documento
                  ? 'Te avisaremos en tu bandeja en cuanto lo revisemos, normalmente en uno o dos días hábiles.'
                  : 'Cuando subas la foto del documento desde tu panel, lo revisaremos y te avisaremos en tu bandeja.'}{' '}
                {linea === 'clinica'
                  ? 'Mientras tanto, marca tus sedes en el mapa: sin ellas no podemos publicar tu ficha.'
                  : esProveedor(linea)
                    ? 'En cuanto te aprobemos empezarás a recibir las solicitudes de tu zona.'
                    : 'Mientras tanto, puedes completar tu ficha: descripción, horario y WhatsApp.'}
              </p>
              <div className="rp-acciones">
                <button type="button" className="rp-primario" onClick={() => router.replace('/negocio')}>
                  <Store size={18} color={colores.sobreAgua} strokeWidth={2.2} />
                  {linea === 'clinica' ? 'Marcar mis sedes' : 'Ir a mi panel'}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function FormularioNegocio({
  linea,
  onInicio,
  onFallo,
  onCreada,
}: {
  linea: Linea;
  onInicio: () => void;
  onFallo: () => void;
  onCreada: () => void;
}) {
  const { registrarNegocio } = useSesion();
  const tipos = LINEAS[linea].tipos;
  const [tipo, setTipo] = useState<TipoNegocio>(tipos[0].tipo);
  const [datos, setDatos] = useState({
    nombre: '',
    correo: '',
    telefono: '',
    clave: '',
    negocio: '',
    rif: '',
    telefonoNegocio: '',
    horario: '',
    direccion: '',
    ciudad: '',
    descripcion: '',
  });
  const [punto, setPunto] = useState<Punto | null>(null);
  const [radioKm, setRadioKm] = useState(50);
  const conZona = esProveedor(linea);
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conLugar = linea === 'farmacia' || linea === 'laboratorio';

  const cambiar = (campo: keyof typeof datos) => (e: { target: { value: string } }) => setDatos((d) => ({ ...d, [campo]: e.target.value }));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (datos.negocio.trim().length < 2) return setError('Escribe el nombre del negocio.');
    if (conLugar && datos.direccion.trim().length < 5) return setError('Escribe la dirección.');
    if (conLugar && datos.ciudad.trim().length < 2) return setError('Escribe la ciudad.');
    if (conLugar && !punto) return setError('Marca en el mapa dónde está.');
    if (conZona && datos.ciudad.trim().length < 2) return setError('Escribe la ciudad desde la que sales.');
    if (conZona && !punto) return setError('Marca en el mapa desde dónde sales.');
    if (!acepta) return setError('Marca la casilla de abajo para continuar.');
    setEnviando(true);
    setError(null);
    onInicio();
    try {
      await registrarNegocio({
        nombre: datos.nombre.trim(),
        correo: datos.correo.trim(),
        telefono: datos.telefono.trim(),
        clave: datos.clave,
        negocio: {
          tipo,
          nombre: datos.negocio.trim(),
          rif: datos.rif.trim(),
          telefono: datos.telefonoNegocio.trim() || undefined,
          horario: conLugar ? datos.horario.trim() || undefined : undefined,
          descripcion: conZona ? datos.descripcion.trim() || undefined : undefined,
        },
        ubicacion: conLugar && punto ? { direccion: datos.direccion.trim(), ciudad: datos.ciudad.trim(), ...punto } : undefined,
        zona: conZona && punto ? { ciudad: datos.ciudad.trim(), ...punto, radioKm } : undefined,
      });
      onCreada();
    } catch (err) {
      onFallo();
      setError(err instanceof ErrorApi ? err.message : 'No pudimos crear la cuenta. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className="rp-tarjeta" onSubmit={(e) => void enviar(e)} noValidate>
      <span className="rp-etiqueta">Paso 1 de 3</span>
      <h2>Registra tu negocio</h2>
      <p className="rp-texto">
        ¿Ya tienes cuenta?{' '}
        <a href="/entrar" onClick={(e) => (e.preventDefault(), router.push('/entrar'))}>
          Inicia sesión
        </a>
      </p>

      <fieldset className="rp-grupo">
        <legend>{conZona ? 'Tu servicio' : 'El negocio'}</legend>
        {tipos.length > 1 ? (
          <div className="rp-fichas" role="radiogroup" aria-label="Tipo de negocio">
            {tipos.map((t) => (
              <button key={t.tipo} type="button" role="radio" aria-checked={tipo === t.tipo} className="rp-ficha" onClick={() => setTipo(t.tipo)}>
                {t.nombre}
              </button>
            ))}
          </div>
        ) : null}
        <label className="rp-campo">
          {conZona ? 'Nombre del servicio o de la empresa' : 'Nombre del negocio'}
          <input id="rp-negocio" name="negocio" value={datos.negocio} onChange={cambiar('negocio')} maxLength={120} placeholder="Como aparecerá en Sanu" required />
        </label>
        <div className="rp-fila">
          <label className="rp-campo">
            RIF
            <input id="rp-rif" name="rif" value={datos.rif} onChange={cambiar('rif')} maxLength={16} placeholder="J-12345678-9" required />
          </label>
          <label className="rp-campo">
            {conZona ? 'Teléfono de contacto' : 'Teléfono del negocio'}
            <input id="rp-telefonoNegocio" name="telefonoNegocio" type="tel" value={datos.telefonoNegocio} onChange={cambiar('telefonoNegocio')} placeholder="0241 555 12 34" />
          </label>
        </div>
        {conLugar ? (
          <>
            <label className="rp-campo">
              Horario
              <input id="rp-horario" name="horario" value={datos.horario} onChange={cambiar('horario')} maxLength={200} placeholder="Lunes a sábado, de 8:00 a 20:00" />
            </label>
            <label className="rp-campo">
              Dirección
              <input id="rp-direccion" name="direccion" value={datos.direccion} onChange={cambiar('direccion')} maxLength={300} placeholder="Avenida, edificio, local…" required />
            </label>
            <label className="rp-campo">
              Ciudad
              <input id="rp-ciudad" name="ciudad" value={datos.ciudad} onChange={cambiar('ciudad')} maxLength={80} placeholder="Por ejemplo: Valencia" required />
            </label>
            <div className="rp-campo">
              Dónde está
              <SelectorUbicacion valor={punto} onCambiar={setPunto} alto={280} />
              <small>Toca el mapa o arrastra el marcador hasta la puerta del local.</small>
            </div>
          </>
        ) : conZona ? (
          <>
            <label className="rp-campo">
              {linea === 'traslados' ? 'Qué ofreces' : 'Qué equipos atiendes'}
              <textarea
                id="rp-descripcion"
                name="descripcion"
                className="rn-area"
                value={datos.descripcion}
                onChange={cambiar('descripcion')}
                maxLength={600}
                rows={3}
                placeholder={
                  linea === 'traslados'
                    ? 'Unidades, tipo de soporte, si llevas silla de ruedas o camilla…'
                    : 'Rayos X, ecógrafos, autoclaves, sillones dentales…'
                }
              />
            </label>
            <label className="rp-campo">
              Ciudad desde la que sales
              <input id="rp-ciudad" name="ciudad" value={datos.ciudad} onChange={cambiar('ciudad')} maxLength={80} placeholder="Por ejemplo: Valencia" required />
            </label>
            <div className="rp-campo">
              Hasta dónde llegas
              <div className="rp-fichas" role="radiogroup" aria-label="Radio de la zona">
                {RADIOS.map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={radioKm === r} className="rp-ficha" onClick={() => setRadioKm(r)}>
                    {r} km
                  </button>
                ))}
              </div>
            </div>
            <div className="rp-campo">
              Tu zona
              <SelectorUbicacion valor={punto} onCambiar={setPunto} radioKm={radioKm} alto={300} />
              <small>Toca el mapa en el punto desde el que sales. Te llegarán las solicitudes dentro del círculo.</small>
            </div>
          </>
        ) : (
          <p className="rn-nota">Las sedes de la clínica se marcan en el mapa después, desde tu panel.</p>
        )}
      </fieldset>

      <fieldset className="rp-grupo">
        <legend>Quien administra la cuenta</legend>
        <label className="rp-campo">
          Nombre completo
          <input id="rp-nombre" name="nombre" value={datos.nombre} onChange={cambiar('nombre')} autoComplete="name" maxLength={120} required />
        </label>
        <div className="rp-fila">
          <label className="rp-campo">
            Correo
            <input id="rp-correo" name="correo" type="email" value={datos.correo} onChange={cambiar('correo')} autoComplete="email" maxLength={200} required />
          </label>
          <label className="rp-campo">
            Teléfono
            <input id="rp-telefono" name="telefono" type="tel" value={datos.telefono} onChange={cambiar('telefono')} autoComplete="tel" placeholder="0414 123 45 67" required />
          </label>
        </div>
        <label className="rp-campo">
          Contraseña
          <CampoClaveWeb id="rp-clave" name="clave" aria-label="Contraseña" value={datos.clave} onChange={cambiar('clave')} autoComplete="new-password" minLength={8} required />
          <small>Al menos 8 caracteres.</small>
        </label>
      </fieldset>

      <label className="rp-acepta">
        <input id="rp-acepta" name="acepta" type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
        <span>
          {conZona
            ? 'Declaro que los datos son ciertos y acepto que Sanu verifique el RIF y mi credencial antes de enviarme solicitudes.'
            : 'Declaro que represento a este negocio, que los datos son ciertos y acepto que Sanu verifique el RIF antes de publicar la ficha.'} Acepto los{' '}
          <a href="/terminos" target="_blank" rel="noreferrer">
            Términos y condiciones
          </a>{' '}
          y la{' '}
          <a href="/privacidad" target="_blank" rel="noreferrer">
            Política de privacidad
          </a>
          .
        </span>
      </label>

      {error ? (
        <p className="rp-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="rp-primario rp-ancho" disabled={enviando}>
        {enviando ? 'Creando la cuenta…' : 'Crear la cuenta del negocio'}
      </button>
    </form>
  );
}

const CSS = `
.rn-area { padding: 12px 14px; border-radius: 14px; border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie};
  font: inherit; font-size: 16px; color: ${colores.tinta}; box-sizing: border-box; width: 100%; resize: vertical; }
.rn-nota { margin: 0; padding: 12px 14px; border-radius: 14px; background: ${colores.aguaSuave};
  font-family: ${fuentes.media}; font-size: 14px; line-height: 1.45; color: ${colores.tinta2}; }
`;
