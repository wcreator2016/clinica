import { Redirect, router } from 'expo-router';
import {
  Camera,
  Check,
  CircleCheck,
  KeyRound,
  LogOut,
  Mail,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  WifiOff,
} from 'lucide-react-native';
import { type ChangeEvent, type InputHTMLAttributes, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { ErrorApi, type Familiar, pedir, type PerfilCuenta, subirFoto } from '@/api/cliente';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { iniciales } from '@/componentes/directorio/portada';
import { PaginaWeb } from '@/componentes/web/marco';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes, lavadoDe } from '@/tema/tokens';

const ESTADOS = [
  'Amazonas',
  'Anzoátegui',
  'Apure',
  'Aragua',
  'Barinas',
  'Bolívar',
  'Carabobo',
  'Cojedes',
  'Delta Amacuro',
  'Distrito Capital',
  'Falcón',
  'Guárico',
  'La Guaira',
  'Lara',
  'Mérida',
  'Miranda',
  'Monagas',
  'Nueva Esparta',
  'Portuguesa',
  'Sucre',
  'Táchira',
  'Trujillo',
  'Yaracuy',
  'Zulia',
];

const PARENTESCOS = ['Hijo', 'Hija', 'Madre', 'Padre', 'Pareja', 'Hermano', 'Hermana', 'Abuela', 'Abuelo', 'Otro'];
const ROLES = { paciente: 'Paciente', medico: 'Médico', admin: 'Administrador' } as const;
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Algo salió mal. Inténtalo de nuevo.');

/** Lo que falta para tener el perfil completo, según el rol. */
function pendientesDe(p: PerfilCuenta): { clave: string; texto: string; hecho: boolean }[] {
  const base = [
    { clave: 'foto', texto: 'Tu foto', hecho: Boolean(p.fotoUrl) },
    { clave: 'telefono', texto: 'Tu teléfono', hecho: Boolean(p.telefono) },
  ];
  if (p.rol !== 'paciente') return base;
  return [
    ...base,
    { clave: 'cedula', texto: 'Tu cédula', hecho: Boolean(p.cedula) },
    { clave: 'nacimiento', texto: 'Tu fecha de nacimiento', hecho: Boolean(p.fechaNacimiento) },
    { clave: 'zona', texto: 'Tu estado y ciudad', hecho: Boolean(p.estadoRegion && p.ciudad) },
  ];
}

/** Perfil de la cuenta en la web: foto, datos personales, familiares y seguridad. */
export default function PerfilWeb() {
  const sesion = useSesion();
  const [perfil, setPerfil] = useState<PerfilCuenta | null>(null);
  const [familiares, setFamiliares] = useState<Familiar[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const dosColumnas = width >= 1100;
  const estrecho = width < 640;
  const token = sesion.token;
  const [intento, setIntento] = useState(0);

  // Como `useDatos`: el estado solo cambia al llegar la respuesta, y una respuesta vieja se descarta.
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    pedir<PerfilCuenta>('/perfil', { token })
      .then(async (p) => {
        const lista = p.rol === 'paciente' ? await pedir<Familiar[]>('/familiares', { token }) : [];
        if (!vigente) return;
        setPerfil(p);
        setFamiliares(lista);
        setError(null);
      })
      .catch((e: unknown) => {
        if (vigente) setError(mensajeDe(e));
      });
    return () => {
      vigente = false;
    };
  }, [token, intento]);

  if (sesion.cargando) return <Cargando />;
  if (!sesion.usuario || !token) return <Redirect href="/entrar" />;

  return (
    <PaginaWeb ancho={1080}>
      <style>{CSS}</style>
      {error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tu perfil"
          texto={error}
          accion={
            <Boton
              titulo="Reintentar"
              variante="secundario"
              onPress={() => {
                setError(null);
                setIntento((n) => n + 1);
              }}
            />
          }
        />
      ) : !perfil || !familiares ? (
        <Cargando />
      ) : (
        <>
          <CabeceraPerfil perfil={perfil} token={token} estrecho={estrecho} onFoto={(fotoUrl) => setPerfil({ ...perfil, fotoUrl })} />
          <div className="pf-columnas" style={{ gridTemplateColumns: dosColumnas ? 'minmax(0, 3fr) minmax(0, 2fr)' : '1fr' }}>
            <div className="pf-columna">
              <DatosPersonales
                perfil={perfil}
                token={token}
                onGuardado={(p) => {
                  setPerfil(p);
                  sesion.actualizarUsuario({ nombre: p.nombre });
                }}
              />
            </div>
            <div className="pf-columna">
              {perfil.rol === 'paciente' ? <Familiares lista={familiares} token={token} onCambio={setFamiliares} /> : null}
              <Seguridad perfil={perfil} token={token} onClaveCreada={() => setPerfil({ ...perfil, tieneClave: true })} />
              <button type="button" className="pf-tarjeta pf-salir" onClick={() => void sesion.cerrar().then(() => router.replace('/'))}>
                <LogOut size={18} color={colores.error} strokeWidth={2.2} />
                Cerrar sesión
              </button>
            </div>
          </div>
        </>
      )}
    </PaginaWeb>
  );
}

function Seccion({
  icono: Icono,
  tono,
  titulo,
  texto,
  children,
}: {
  icono: typeof Users;
  tono: string;
  titulo: string;
  texto?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="pf-tarjeta" aria-labelledby={id}>
      <div className="pf-seccion-cabeza">
        <span className="pf-icono" style={{ background: `linear-gradient(145deg, #FFFFFF, ${tono})`, boxShadow: `0 10px 20px -12px ${tono}` }}>
          <Icono size={20} color={colores.tinta} strokeWidth={2} />
        </span>
        <span className="pf-seccion-textos">
          <h2 id={id}>{titulo}</h2>
          {texto ? <span>{texto}</span> : null}
        </span>
      </div>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Foto, nombre y progreso
// ---------------------------------------------------------------------------

/** Recorta al centro en cuadrado y la reduce a 512 px en JPEG: así no viaja el EXIF del teléfono y pesa poco. */
async function prepararFoto(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const lado = Math.min(imagen.width, imagen.height);
  const destino = Math.min(512, lado);
  const lienzo = document.createElement('canvas');
  lienzo.width = destino;
  lienzo.height = destino;
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no puede preparar la foto.');
  ctx.drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, destino, destino);
  imagen.close();
  return new Promise((listo, fallo) =>
    lienzo.toBlob((b) => (b ? listo(b) : fallo(new Error('No pudimos preparar la foto.'))), 'image/jpeg', 0.86),
  );
}

function CabeceraPerfil({
  perfil,
  token,
  estrecho,
  onFoto,
}: {
  perfil: PerfilCuenta;
  token: string;
  estrecho: boolean;
  onFoto: (url: string | null) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const lista = pendientesDe(perfil);
  const hechos = lista.filter((p) => p.hecho).length;
  const progreso = Math.round((hechos / lista.length) * 100);

  const elegir = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setAviso(null);
    if (!archivo.type.startsWith('image/')) return setAviso('Elige una imagen (JPG, PNG o similar).');
    if (archivo.size > 15 * 1024 * 1024) return setAviso('La imagen pesa más de 15 MB. Elige otra.');
    setSubiendo(true);
    try {
      const { fotoUrl } = await subirFoto(token, await prepararFoto(archivo));
      onFoto(fotoUrl);
    } catch (error) {
      setAviso(mensajeDe(error));
    } finally {
      setSubiendo(false);
    }
  };

  const quitar = async () => {
    setSubiendo(true);
    setAviso(null);
    try {
      await pedir('/perfil/foto', { metodo: 'DELETE', token });
      onFoto(null);
    } catch (error) {
      setAviso(mensajeDe(error));
    } finally {
      setSubiendo(false);
    }
  };

  const tamano = estrecho ? 112 : 140;
  return (
    <header className="pf-cabeza pf-entra" style={{ padding: estrecho ? '24px 20px' : '32px 36px', borderRadius: estrecho ? 26 : 34 }}>
      <span className="pf-brillo" aria-hidden />
      <div className="pf-cabeza-principal" style={estrecho ? { flexDirection: 'column', alignItems: 'flex-start' } : undefined}>
        <input ref={entrada} type="file" accept="image/*" onChange={(e) => void elegir(e)} hidden aria-hidden tabIndex={-1} />
        <button
          type="button"
          className="pf-avatar"
          style={{ width: tamano, height: tamano, ['--pf-progreso' as string]: `${progreso}%` }}
          aria-label={perfil.fotoUrl ? 'Cambiar tu foto de perfil' : 'Subir una foto de perfil'}
          aria-busy={subiendo}
          onClick={() => entrada.current?.click()}>
          <span className="pf-avatar-dentro" style={{ background: lavadoDe(perfil.correo) }}>
            {perfil.fotoUrl ? (
              <img src={perfil.fotoUrl} alt="" />
            ) : (
              <span className="pf-iniciales" style={{ fontSize: tamano * 0.32 }}>
                {iniciales(perfil.nombre)}
              </span>
            )}
            <span className="pf-avatar-velo">
              <Camera size={22} color="#FFFFFF" strokeWidth={2.2} />
              {subiendo ? 'Subiendo…' : perfil.fotoUrl ? 'Cambiar' : 'Subir foto'}
            </span>
          </span>
        </button>

        <div className="pf-identidad">
          <span className="pf-rol">{ROLES[perfil.rol]}</span>
          <h1 className="pf-nombre" style={{ fontSize: estrecho ? 30 : 40 }}>
            {perfil.nombre}
          </h1>
          <span className="pf-correo">
            <Mail size={15} color={colores.sobreTintaTenue} strokeWidth={2} />
            {perfil.correo}
          </span>
          <div className="pf-foto-acciones">
            <button type="button" className="pf-boton-claro" disabled={subiendo} onClick={() => entrada.current?.click()}>
              <Camera size={16} color={colores.tinta} strokeWidth={2.2} />
              {subiendo ? 'Subiendo…' : perfil.fotoUrl ? 'Cambiar foto' : 'Subir foto'}
            </button>
            {perfil.fotoUrl ? (
              <button type="button" className="pf-boton-vidrio" disabled={subiendo} onClick={() => void quitar()}>
                Quitar
              </button>
            ) : null}
          </div>
          <span className={aviso ? 'pf-foto-nota pf-foto-error' : 'pf-foto-nota'} aria-live="polite">
            {aviso ??
              (perfil.rol === 'medico'
                ? 'Tu foto sale en tu ficha del directorio. La guardamos sin la ubicación ni otros datos de la cámara.'
                : 'Ayuda a que tu médico te reconozca. La guardamos sin la ubicación ni otros datos de la cámara.')}
          </span>
        </div>
      </div>

      <div className="pf-progreso" style={estrecho ? { width: '100%' } : undefined}>
        <div className="pf-progreso-cabeza">
          <span>{progreso === 100 ? 'Perfil completo' : 'Completa tu perfil'}</span>
          <b>{progreso}%</b>
        </div>
        <span className="pf-barra" aria-hidden>
          <span style={{ width: `${progreso}%` }} />
        </span>
        <ul>
          {lista.map((p) => (
            <li key={p.clave} data-hecho={p.hecho || undefined}>
              <span className="pf-marca">{p.hecho ? <Check size={12} color={colores.tinta} strokeWidth={3} /> : null}</span>
              {p.texto}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------
// Datos personales
// ---------------------------------------------------------------------------

function CampoTexto({
  etiqueta,
  ayuda,
  ...props
}: { etiqueta: string; ayuda?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <label className="pf-campo" htmlFor={id}>
      <span className="pf-etiqueta">{etiqueta}</span>
      <input id={id} {...props} />
      {ayuda ? <span className="pf-ayuda">{ayuda}</span> : null}
    </label>
  );
}

function CampoLista({
  etiqueta,
  valor,
  onCambio,
  children,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <label className="pf-campo" htmlFor={id}>
      <span className="pf-etiqueta">{etiqueta}</span>
      <select id={id} value={valor} onChange={(e) => onCambio(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

function DatosPersonales({
  perfil,
  token,
  onGuardado,
}: {
  perfil: PerfilCuenta;
  token: string;
  onGuardado: (p: PerfilCuenta) => void;
}) {
  const esPaciente = perfil.rol === 'paciente';
  const original = {
    nombre: perfil.nombre,
    telefono: perfil.telefono ?? '',
    cedula: perfil.cedula ?? '',
    fechaNacimiento: perfil.fechaNacimiento ?? '',
    sexo: perfil.sexo ?? '',
    estadoRegion: perfil.estadoRegion ?? '',
    ciudad: perfil.ciudad ?? '',
  };
  const [f, setF] = useState(original);
  const [guardando, setGuardando] = useState(false);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const cambiado = (Object.keys(f) as (keyof typeof f)[]).some((k) => f[k] !== original[k]);
  const cambiar = (k: keyof typeof f) => (v: string) => {
    setF((a) => ({ ...a, [k]: v }));
    setEstado(null);
  };

  const guardar = async () => {
    setGuardando(true);
    setEstado(null);
    try {
      const cuerpo = esPaciente ? f : { nombre: f.nombre, telefono: f.telefono };
      const p = await pedir<PerfilCuenta>('/perfil', { metodo: 'PATCH', token, cuerpo });
      onGuardado(p);
      setF((a) => ({ ...a, cedula: p.cedula ?? '' }));
      setEstado({ ok: true, texto: 'Cambios guardados.' });
    } catch (e) {
      setEstado({ ok: false, texto: mensajeDe(e) });
    } finally {
      setGuardando(false);
    }
  };

  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <Seccion
      icono={UserRound}
      tono="#8EC5FF"
      titulo="Datos personales"
      texto={esPaciente ? 'Tu médico los ve cuando reservas una cita.' : 'Tu nombre es el que ven tus pacientes en tu ficha y en sus citas.'}>
      <form
        className="pf-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (cambiado && !guardando) void guardar();
        }}>
        <div className="pf-rejilla">
          <CampoTexto etiqueta="Nombre completo" value={f.nombre} onChange={(e) => cambiar('nombre')(e.target.value)} autoComplete="name" />
          <CampoTexto etiqueta="Correo" value={perfil.correo} readOnly ayuda="El correo no se puede cambiar." />
          <CampoTexto
            etiqueta="Teléfono"
            type="tel"
            value={f.telefono}
            onChange={(e) => cambiar('telefono')(e.target.value)}
            autoComplete="tel"
            placeholder="+58 412 123 4567"
            ayuda={esPaciente ? 'Para los recordatorios de tus citas.' : 'Tus pacientes no lo ven.'}
          />
          {esPaciente ? (
            <CampoTexto
              etiqueta="Cédula"
              value={f.cedula}
              onChange={(e) => cambiar('cedula')(e.target.value.toUpperCase())}
              placeholder="V-12345678"
              ayuda="Con o sin puntos; si no pones letra, usamos V."
            />
          ) : null}
          {esPaciente ? (
            <>
              <CampoTexto
                etiqueta="Fecha de nacimiento"
                type="date"
                value={f.fechaNacimiento}
                min="1900-01-01"
                max={hoy}
                onChange={(e) => cambiar('fechaNacimiento')(e.target.value)}
              />
              <CampoLista etiqueta="Sexo" valor={f.sexo} onCambio={cambiar('sexo')}>
                <option value="">Prefiero no decirlo</option>
                <option value="femenino">Femenino</option>
                <option value="masculino">Masculino</option>
              </CampoLista>
              <CampoLista etiqueta="Estado" valor={f.estadoRegion} onCambio={cambiar('estadoRegion')}>
                <option value="">Elige tu estado</option>
                {ESTADOS.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </CampoLista>
              <CampoTexto
                etiqueta="Ciudad o municipio"
                value={f.ciudad}
                onChange={(e) => cambiar('ciudad')(e.target.value)}
                placeholder="Por ejemplo, Maturín"
              />
            </>
          ) : null}
        </div>
        {esPaciente ? <p className="pf-nota">Con tu estado y ciudad te mostramos primero lo que está cerca. No te pedimos tu dirección.</p> : null}

        <div className="pf-pie" data-cambiado={cambiado || undefined}>
          <span className="pf-pie-estado" aria-live="polite">
            {estado ? (
              <span className={estado.ok ? 'pf-ok' : 'pf-mal'}>
                {estado.ok ? <CircleCheck size={18} color="#1D6B3A" strokeWidth={2.2} /> : null}
                {estado.texto}
              </span>
            ) : cambiado ? (
              <span className="pf-sin-guardar">
                <i aria-hidden />
                Tienes cambios sin guardar
              </span>
            ) : null}
          </span>
          {cambiado ? (
            <button type="button" className="pf-boton-suave" onClick={() => setF(original)}>
              Deshacer
            </button>
          ) : null}
          <button type="submit" className="pf-boton-oscuro" disabled={!cambiado || guardando}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </Seccion>
  );
}

// ---------------------------------------------------------------------------
// Familiares
// ---------------------------------------------------------------------------

type BorradorFamiliar = { nombre: string; parentesco: string; cedula: string; fechaNacimiento: string };
const vacio: BorradorFamiliar = { nombre: '', parentesco: 'Hijo', cedula: '', fechaNacimiento: '' };

function edad(fecha: string | null) {
  if (!fecha) return null;
  const n = new Date(`${fecha}T12:00:00`);
  const hoy = new Date();
  let a = hoy.getFullYear() - n.getFullYear();
  if (hoy.getMonth() < n.getMonth() || (hoy.getMonth() === n.getMonth() && hoy.getDate() < n.getDate())) a -= 1;
  return a === 1 ? '1 año' : `${a} años`;
}

function Familiares({ lista, token, onCambio }: { lista: Familiar[]; token: string; onCambio: (l: Familiar[]) => void }) {
  // null: cerrado; 'nuevo': agregando; id: editando ese familiar.
  const [editando, setEditando] = useState<string | null>(null);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [borrador, setBorrador] = useState<BorradorFamiliar>(vacio);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abrir = (f?: Familiar) => {
    setError(null);
    setBorrando(null);
    setEditando(f ? f.id : 'nuevo');
    setBorrador(
      f ? { nombre: f.nombre, parentesco: f.parentesco, cedula: f.cedula ?? '', fechaNacimiento: f.fechaNacimiento ?? '' } : vacio,
    );
  };

  const guardar = async () => {
    setOcupado(true);
    setError(null);
    try {
      if (editando === 'nuevo') {
        const f = await pedir<Familiar>('/familiares', { metodo: 'POST', token, cuerpo: borrador });
        onCambio([...lista, f]);
      } else {
        const f = await pedir<Familiar>(`/familiares/${editando}`, { metodo: 'PUT', token, cuerpo: borrador });
        onCambio(lista.map((x) => (x.id === f.id ? f : x)));
      }
      setEditando(null);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  };

  const quitar = async (f: Familiar) => {
    setError(null);
    setOcupado(true);
    try {
      await pedir(`/familiares/${f.id}`, { metodo: 'DELETE', token });
      onCambio(lista.filter((x) => x.id !== f.id));
      setBorrando(null);
    } catch (e) {
      setError(e instanceof ErrorApi && e.codigo === 'familiar_con_citas' ? e.message : mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  };

  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <Seccion icono={Users} tono="#B9A2FF" titulo="Mis familiares" texto="Pide citas para tus hijos, padres u otros familiares desde tu cuenta.">
      {lista.length === 0 && editando === null ? <p className="pf-vacio">Todavía no has agregado a nadie.</p> : null}
      {lista.length > 0 ? (
        <ul className="pf-familiares">
          {lista.map((f) =>
            editando === f.id ? null : (
              <li key={f.id} className="pf-familiar">
                <span className="pf-familiar-iniciales" style={{ background: lavadoDe(f.id) }} aria-hidden>
                  {iniciales(f.nombre)}
                </span>
                <span className="pf-familiar-texto">
                  <b>{f.nombre}</b>
                  <span>{[f.parentesco, edad(f.fechaNacimiento), f.cedula].filter(Boolean).join(' · ')}</span>
                </span>
                {borrando === f.id ? (
                  <span className="pf-confirmar">
                    <button type="button" className="pf-mini pf-mini-peligro" disabled={ocupado} onClick={() => void quitar(f)}>
                      Quitar
                    </button>
                    <button type="button" className="pf-mini" onClick={() => setBorrando(null)}>
                      No
                    </button>
                  </span>
                ) : (
                  <>
                    <button type="button" className="pf-redondo" aria-label={`Editar a ${f.nombre}`} onClick={() => abrir(f)}>
                      <Pencil size={16} color={colores.tinta2} strokeWidth={2} />
                    </button>
                    <button type="button" className="pf-redondo" aria-label={`Quitar a ${f.nombre}`} onClick={() => setBorrando(f.id)}>
                      <Trash2 size={16} color={colores.error} strokeWidth={2} />
                    </button>
                  </>
                )}
              </li>
            ),
          )}
        </ul>
      ) : null}
      {editando !== null ? (
        <form
          className="pf-subform pf-despliega"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}>
          <strong>{editando === 'nuevo' ? 'Nuevo familiar' : 'Editar familiar'}</strong>
          <CampoTexto etiqueta="Nombre completo" value={borrador.nombre} onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })} />
          <div className="pf-rejilla">
            <CampoLista etiqueta="Parentesco" valor={borrador.parentesco} onCambio={(v) => setBorrador({ ...borrador, parentesco: v })}>
              {(PARENTESCOS.includes(borrador.parentesco) ? PARENTESCOS : [borrador.parentesco, ...PARENTESCOS]).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </CampoLista>
            <CampoTexto
              etiqueta="Nacimiento (opcional)"
              type="date"
              value={borrador.fechaNacimiento}
              min="1900-01-01"
              max={hoy}
              onChange={(e) => setBorrador({ ...borrador, fechaNacimiento: e.target.value })}
            />
          </div>
          <CampoTexto
            etiqueta="Cédula (opcional)"
            value={borrador.cedula}
            onChange={(e) => setBorrador({ ...borrador, cedula: e.target.value.toUpperCase() })}
            placeholder="V-12345678"
            ayuda="Los niños sin cédula pueden dejarla en blanco."
          />
          <div className="pf-fila-botones">
            <button type="button" className="pf-boton-suave" onClick={() => setEditando(null)}>
              Cancelar
            </button>
            <button type="submit" className="pf-boton-oscuro" disabled={ocupado || borrador.nombre.trim().length < 2}>
              {ocupado ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="pf-anadir" onClick={() => abrir()}>
          <Plus size={16} color="currentColor" strokeWidth={2.4} />
          Agregar familiar
        </button>
      )}
      {error ? (
        <p className="pf-mal" role="alert">
          {error}
        </p>
      ) : null}
    </Seccion>
  );
}

// ---------------------------------------------------------------------------
// Seguridad
// ---------------------------------------------------------------------------

function Seguridad({ perfil, token, onClaveCreada }: { perfil: PerfilCuenta; token: string; onClaveCreada: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const fuerza = nueva.length === 0 ? 0 : nueva.length < 8 ? 1 : nueva.length < 12 || !/\d/.test(nueva) ? 2 : 3;

  const cambiar = async () => {
    setEstado(null);
    if (nueva.length < 8) return setEstado({ ok: false, texto: 'La contraseña nueva debe tener al menos 8 caracteres.' });
    if (nueva !== repetir) return setEstado({ ok: false, texto: 'Las contraseñas nuevas no coinciden.' });
    setOcupado(true);
    try {
      await pedir('/perfil/clave', { metodo: 'POST', token, cuerpo: perfil.tieneClave ? { actual, nueva } : { nueva } });
      setActual('');
      setNueva('');
      setRepetir('');
      setAbierto(false);
      onClaveCreada();
      setEstado({ ok: true, texto: 'Contraseña guardada. Cerramos tu sesión en los demás dispositivos.' });
    } catch (e) {
      setEstado({ ok: false, texto: mensajeDe(e) });
    } finally {
      setOcupado(false);
    }
  };

  const proveedores = [
    { id: 'google', nombre: 'Google', letra: 'G' },
    { id: 'facebook', nombre: 'Facebook', letra: 'f' },
  ];
  return (
    <Seccion icono={KeyRound} tono="#FFB86B" titulo="Seguridad" texto="Tu contraseña y las cuentas con las que entras.">
      <button
        type="button"
        className="pf-fila-accion"
        aria-expanded={abierto}
        onClick={() => {
          setEstado(null);
          setAbierto((a) => !a);
        }}>
        <ShieldCheck size={18} color={colores.tinta} strokeWidth={2.1} />
        <span>{perfil.tieneClave ? 'Cambiar contraseña' : 'Crear una contraseña'}</span>
        <span className="pf-chevron" aria-hidden />
      </button>
      <div className="pf-plegable" data-abierto={abierto || undefined}>
        <div>
          <form
            className="pf-subform"
            onSubmit={(e) => {
              e.preventDefault();
              void cambiar();
            }}>
            {perfil.tieneClave ? (
              <CampoTexto etiqueta="Contraseña actual" type="password" value={actual} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" />
            ) : null}
            <CampoTexto etiqueta="Contraseña nueva" type="password" value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" />
            <span className="pf-fuerza" data-nivel={fuerza} aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="pf-ayuda">
              {fuerza === 0 ? 'Al menos 8 caracteres.' : fuerza === 1 ? 'Muy corta: al menos 8 caracteres.' : fuerza === 2 ? 'Aceptable. Más larga y con números es mejor.' : 'Buena contraseña.'}
            </span>
            <CampoTexto etiqueta="Repite la contraseña nueva" type="password" value={repetir} onChange={(e) => setRepetir(e.target.value)} autoComplete="new-password" />
            <div className="pf-fila-botones">
              <button type="button" className="pf-boton-suave" onClick={() => setAbierto(false)}>
                Cancelar
              </button>
              <button type="submit" className="pf-boton-oscuro" disabled={ocupado}>
                {ocupado ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </div>
          </form>
        </div>
      </div>
      {estado ? (
        <p className={estado.ok ? 'pf-ok' : 'pf-mal'} aria-live="polite">
          {estado.ok ? <CircleCheck size={18} color="#1D6B3A" strokeWidth={2.2} /> : null}
          {estado.texto}
        </p>
      ) : null}
      <ul className="pf-proveedores">
        {proveedores.map((p) => {
          const vinculada = perfil.vinculadas.includes(p.id);
          return (
            <li key={p.id} className="pf-proveedor">
              <span className="pf-proveedor-letra" aria-hidden>
                {p.letra}
              </span>
              <b>{p.nombre}</b>
              <span className={vinculada ? 'pf-insignia pf-insignia-si' : 'pf-insignia'}>
                {vinculada ? <Check size={13} color="#1D6B3A" strokeWidth={2.8} /> : null}
                {vinculada ? 'Vinculada' : 'No vinculada'}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="pf-nota">Se vincula sola la primera vez que entras con ese botón usando el mismo correo.</p>
    </Seccion>
  );
}

const CSS = `
@property --pf-giro { syntax: '<percentage>'; inherits: false; initial-value: 0%; }
@keyframes pf-entrar { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes pf-llenar { from { --pf-giro: 0%; } to { --pf-giro: var(--pf-progreso); } }
@keyframes pf-barra { from { width: 0; } }
@keyframes pf-desplegar { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
@keyframes pf-latido { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.5); opacity: 0.5; } }
@keyframes pf-flotar { from { transform: translate(0, 0); } to { transform: translate(-40px, 24px); } }

.pf-entra, .pf-tarjeta { animation: pf-entrar 520ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.pf-columna > :nth-child(1) { animation-delay: 90ms; }
.pf-columna > :nth-child(2) { animation-delay: 160ms; }
.pf-columna > :nth-child(3) { animation-delay: 230ms; }
.pf-columnas > .pf-columna:nth-child(2) > * { animation-delay: 140ms; }
.pf-columnas > .pf-columna:nth-child(2) > :nth-child(2) { animation-delay: 210ms; }
.pf-columnas > .pf-columna:nth-child(2) > :nth-child(3) { animation-delay: 280ms; }

/* Cabecera */
.pf-cabeza {
  position: relative; overflow: hidden; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 24px;
  background: radial-gradient(120% 140% at 100% 0%, #24507F 0%, ${colores.tinta} 55%); color: ${colores.sobreTinta};
  box-shadow: 0 30px 60px -40px rgba(14, 42, 71, 0.8);
}
.pf-brillo {
  position: absolute; right: -80px; top: -120px; width: 360px; height: 360px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, rgba(142, 197, 255, 0.35), transparent 65%);
  animation: pf-flotar 9s ease-in-out infinite alternate;
}
.pf-cabeza-principal { position: relative; display: flex; align-items: center; gap: 28px; min-width: 0; flex: 1 1 420px; }
.pf-avatar {
  position: relative; flex-shrink: 0; padding: 9px; border: 0; border-radius: 50%; cursor: pointer;
  filter: drop-shadow(0 0 14px rgba(142, 197, 255, 0.35));
  background: conic-gradient(#8EC5FF 0, #B9A2FF var(--pf-giro), rgba(255,255,255,0.14) var(--pf-giro));
  animation: pf-llenar 1100ms 250ms cubic-bezier(0.22, 1, 0.36, 1) both;
  --pf-giro: var(--pf-progreso);
}
.pf-avatar-dentro {
  position: relative; display: grid; place-items: center; width: 100%; height: 100%; border-radius: 50%; overflow: hidden;
  box-shadow: 0 0 0 3px ${colores.tinta};
}
.pf-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.pf-iniciales { font-family: ${fuentes.negrita}; color: ${colores.tinta}; }
.pf-avatar-velo {
  position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  background: rgba(14, 42, 71, 0.55); backdrop-filter: blur(2px); color: #fff; font-family: ${fuentes.semi}; font-size: 13px;
  opacity: 0; transition: opacity 200ms ease;
}
.pf-avatar:hover .pf-avatar-velo, .pf-avatar:focus-visible .pf-avatar-velo, .pf-avatar[aria-busy="true"] .pf-avatar-velo { opacity: 1; }
.pf-avatar:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 3px; }
.pf-identidad { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-width: 0; }
.pf-rol {
  padding: 4px 11px; border-radius: 999px; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.16);
  font-family: ${fuentes.semi}; font-size: 12px; letter-spacing: 0.3px;
}
.pf-nombre { margin: 0; font-family: ${fuentes.negrita}; font-weight: normal; line-height: 1.1; color: ${colores.sobreTinta}; overflow-wrap: anywhere; }
.pf-correo { display: inline-flex; align-items: center; gap: 7px; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.sobreTintaSuave}; overflow-wrap: anywhere; }
.pf-foto-acciones { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
.pf-boton-claro, .pf-boton-vidrio {
  display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 18px; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 14px; transition: transform 160ms ease, background-color 160ms ease;
}
.pf-boton-claro { background: #fff; color: ${colores.tinta}; border: 0; }
.pf-boton-vidrio { background: rgba(255,255,255,0.1); color: ${colores.sobreTinta}; border: 1px solid rgba(255,255,255,0.22); }
.pf-boton-claro:hover:not(:disabled), .pf-boton-vidrio:hover:not(:disabled) { transform: translateY(-1px); }
.pf-boton-vidrio:hover:not(:disabled) { background: rgba(255,255,255,0.18); }
.pf-boton-claro:disabled, .pf-boton-vidrio:disabled { opacity: 0.6; cursor: progress; }
.pf-foto-nota { max-width: 460px; font-family: ${fuentes.media}; font-size: 13px; line-height: 1.45; color: ${colores.sobreTintaTenue}; }
.pf-foto-error { color: #FFD2CC; }

.pf-progreso {
  position: relative; display: flex; flex-direction: column; gap: 10px; width: 270px; padding: 18px; border-radius: 22px;
  background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); backdrop-filter: blur(6px);
}
.pf-progreso-cabeza { display: flex; align-items: baseline; justify-content: space-between; font-family: ${fuentes.semi}; font-size: 14px; }
.pf-progreso-cabeza b { font-family: ${fuentes.negrita}; font-weight: normal; font-size: 24px; }
.pf-barra { display: block; height: 8px; border-radius: 999px; background: rgba(255,255,255,0.14); overflow: hidden; }
.pf-barra span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #8EC5FF, #B9A2FF); animation: pf-barra 1100ms 250ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.pf-progreso ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
.pf-progreso li { display: flex; align-items: center; gap: 9px; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.sobreTintaTenue}; }
.pf-progreso li[data-hecho] { color: ${colores.sobreTinta}; }
.pf-marca { width: 18px; height: 18px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; border: 1.5px dashed rgba(255,255,255,0.35); }
.pf-progreso li[data-hecho] .pf-marca { border: 0; background: #8EC5FF; }

/* Columnas y tarjetas */
.pf-columnas { display: grid; gap: 20px; align-items: start; }
.pf-columna { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.pf-tarjeta {
  display: flex; flex-direction: column; gap: 18px; padding: 24px; border-radius: 28px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 18px 40px -32px rgba(14, 42, 71, 0.45);
}
.pf-seccion-cabeza { display: flex; align-items: center; gap: 14px; }
.pf-icono { width: 46px; height: 46px; flex-shrink: 0; border-radius: 15px; display: grid; place-items: center; }
.pf-seccion-textos { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.pf-seccion-textos h2 { margin: 0; font-family: ${fuentes.negrita}; font-weight: normal; font-size: 20px; color: ${colores.tinta}; }
.pf-seccion-textos span { font-family: ${fuentes.media}; font-size: 13.5px; color: ${colores.tenue}; }

.pf-form, .pf-subform { display: flex; flex-direction: column; gap: 16px; }
.pf-rejilla { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
.pf-campo { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.pf-etiqueta { font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; }
.pf-campo input, .pf-campo select {
  min-height: 50px; width: 100%; box-sizing: border-box; padding: 0 16px; border-radius: 16px;
  border: 1.5px solid transparent; background: ${colores.superficie2}; color: ${colores.tinta};
  font-family: ${fuentes.media}; font-size: 15px; outline: none;
  transition: border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
}
.pf-campo input:hover:not([readonly]), .pf-campo select:hover { border-color: ${colores.linea}; }
.pf-campo input:focus, .pf-campo select:focus { border-color: ${colores.aguaBorde}; background: ${colores.superficie}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.pf-campo input[readonly] { color: ${colores.tenue}; cursor: default; background: repeating-linear-gradient(135deg, ${colores.superficie2}, ${colores.superficie2} 8px, ${colores.superficie} 8px, ${colores.superficie} 16px); }
.pf-ayuda, .pf-nota { font-family: ${fuentes.media}; font-size: 12.5px; line-height: 1.45; color: ${colores.tenue}; }
.pf-nota { margin: 0; }

.pf-pie { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding-top: 16px; border-top: 1px solid ${colores.linea}; }
.pf-pie-estado { flex: 1; min-width: 180px; font-family: ${fuentes.semi}; font-size: 14px; }
.pf-sin-guardar { display: inline-flex; align-items: center; gap: 9px; color: #7A4F00; animation: pf-desplegar 260ms ease both; }
.pf-sin-guardar i { width: 8px; height: 8px; border-radius: 50%; background: #F2A33A; animation: pf-latido 1.6s ease-in-out infinite; }
.pf-ok, .pf-mal { margin: 0; display: inline-flex; align-items: center; gap: 8px; font-family: ${fuentes.semi}; font-size: 14px; animation: pf-desplegar 260ms ease both; }
.pf-ok { color: #1D6B3A; }
.pf-mal { color: ${colores.error}; }

.pf-boton-oscuro, .pf-boton-suave {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; padding: 0 22px; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; transition: transform 160ms ease, box-shadow 160ms ease, opacity 160ms ease;
}
.pf-boton-oscuro { background: linear-gradient(145deg, ${colores.tintaHover}, ${colores.tinta}); color: ${colores.sobreTinta}; border: 0; }
.pf-boton-oscuro:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 12px 22px -14px ${colores.tinta}; }
.pf-boton-oscuro:disabled { opacity: 0.4; cursor: default; }
.pf-boton-suave { background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea}; }
.pf-boton-suave:hover { border-color: ${colores.aguaBorde}; }
.pf-fila-botones { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }

/* Familiares */
.pf-vacio { margin: 0; padding: 14px; border-radius: 16px; background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.pf-familiares { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.pf-familiar {
  display: flex; align-items: center; gap: 12px; padding: 10px 10px 10px 12px; border-radius: 18px; background: ${colores.superficie2};
  transition: transform 160ms ease, box-shadow 160ms ease; animation: pf-desplegar 280ms ease both;
}
.pf-familiar:hover { transform: translateY(-1px); box-shadow: 0 12px 22px -18px rgba(14, 42, 71, 0.6); }
.pf-familiar-iniciales { width: 42px; height: 42px; flex-shrink: 0; border-radius: 14px; display: grid; place-items: center; font-family: ${fuentes.negrita}; font-size: 14px; color: ${colores.tinta}; }
.pf-familiar-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.pf-familiar-texto b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pf-redondo { width: 38px; height: 38px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; cursor: pointer; background: ${colores.superficie}; border: 1px solid ${colores.linea}; }
.pf-redondo:hover { border-color: ${colores.aguaBorde}; }
.pf-confirmar { display: inline-flex; gap: 6px; animation: pf-desplegar 200ms ease both; }
.pf-mini { min-height: 34px; padding: 0 12px; border-radius: 999px; cursor: pointer; background: ${colores.superficie}; border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta}; }
.pf-mini-peligro { background: ${colores.error}; border-color: ${colores.error}; color: #fff; }
.pf-subform { padding: 16px; border-radius: 20px; background: ${colores.superficie2}; border: 1px solid ${colores.aguaBorde}; }
.pf-subform strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.pf-subform .pf-campo input, .pf-subform .pf-campo select { background: ${colores.superficie}; }
.pf-despliega { animation: pf-desplegar 260ms ease both; }
.pf-anadir {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; border-radius: 16px; cursor: pointer;
  background: none; border: 1.5px dashed ${colores.aguaBorde}; color: ${colores.tinta2}; font-family: ${fuentes.semi}; font-size: 14px;
  transition: background-color 160ms ease;
}
.pf-anadir:hover { background: ${colores.aguaSuave}; }

/* Seguridad */
.pf-fila-accion {
  display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 0 16px; border-radius: 16px; cursor: pointer; text-align: left;
  background: ${colores.superficie2}; border: 1px solid transparent; font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta};
}
.pf-fila-accion span:first-of-type { flex: 1; }
.pf-fila-accion:hover { border-color: ${colores.aguaBorde}; }
.pf-chevron { width: 9px; height: 9px; border-right: 2px solid ${colores.tinta2}; border-bottom: 2px solid ${colores.tinta2}; transform: rotate(45deg) translate(-2px, -2px); transition: transform 220ms ease; }
.pf-fila-accion[aria-expanded="true"] .pf-chevron { transform: rotate(225deg) translate(-2px, -2px); }
.pf-plegable { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 320ms cubic-bezier(0.22, 1, 0.36, 1); margin-top: -18px; }
.pf-plegable > div { overflow: hidden; }
.pf-plegable[data-abierto] { grid-template-rows: 1fr; margin-top: 0; }
.pf-plegable:not([data-abierto]) > div { visibility: hidden; transition: visibility 0s 320ms; }
.pf-fuerza { display: flex; gap: 6px; margin-top: -8px; }
.pf-fuerza i { flex: 1; height: 5px; border-radius: 999px; background: ${colores.linea}; transition: background-color 220ms ease; }
.pf-fuerza[data-nivel="1"] i:nth-child(1) { background: ${colores.error}; }
.pf-fuerza[data-nivel="2"] i:nth-child(-n+2) { background: #F2A33A; }
.pf-fuerza[data-nivel="3"] i { background: #34A262; }
.pf-proveedores { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.pf-proveedor { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 16px; background: ${colores.superficie2}; }
.pf-proveedor b { flex: 1; font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta}; }
.pf-proveedor-letra { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; background: ${colores.superficie}; border: 1px solid ${colores.linea}; font-family: ${fuentes.negrita}; font-size: 15px; color: ${colores.tinta}; }
.pf-insignia { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tenue}; }
.pf-insignia-si { background: #D4EEDB; color: #1D6B3A; }

.pf-salir {
  flex-direction: row; align-items: center; justify-content: center; gap: 10px; padding: 16px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.error}; transition: border-color 160ms ease, background-color 160ms ease;
}
.pf-salir:hover { border-color: color-mix(in srgb, ${colores.error} 35%, transparent); background: color-mix(in srgb, ${colores.error} 5%, ${colores.superficie}); }

.pf-boton-oscuro:focus-visible, .pf-boton-suave:focus-visible, .pf-boton-claro:focus-visible, .pf-boton-vidrio:focus-visible,
.pf-redondo:focus-visible, .pf-mini:focus-visible, .pf-anadir:focus-visible, .pf-fila-accion:focus-visible, .pf-salir:focus-visible {
  outline: 3px solid ${colores.agua}; outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .pf-entra, .pf-tarjeta, .pf-avatar, .pf-barra span, .pf-familiar, .pf-confirmar, .pf-despliega, .pf-sin-guardar, .pf-ok, .pf-mal { animation: none; }
  .pf-brillo, .pf-sin-guardar i { animation: none; }
  .pf-plegable, .pf-chevron, .pf-avatar-velo, .pf-familiar, .pf-boton-oscuro, .pf-boton-claro, .pf-boton-vidrio, .pf-campo input, .pf-campo select { transition: none; }
  .pf-familiar:hover, .pf-boton-oscuro:hover:not(:disabled), .pf-boton-claro:hover:not(:disabled), .pf-boton-vidrio:hover:not(:disabled) { transform: none; }
}
`;
