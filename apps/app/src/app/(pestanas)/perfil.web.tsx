import { Redirect, router } from 'expo-router';
import { Camera, Check, KeyRound, LogOut, Pencil, Plus, Trash2, UserRound, Users, WifiOff } from 'lucide-react-native';
import { type ChangeEvent, type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ErrorApi, type Familiar, pedir, type PerfilCuenta, subirFoto } from '@/api/cliente';
import { Aviso, Boton, Campo, Cargando, Texto } from '@/componentes/base';
import { iniciales } from '@/componentes/directorio/portada';
import { PaginaWeb } from '@/componentes/web/marco';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes, lavadoDe, radios, sombras } from '@/tema/tokens';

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

/** Perfil de la cuenta en la web: foto, datos personales, familiares y seguridad. */
export default function PerfilWeb() {
  const sesion = useSesion();
  const [perfil, setPerfil] = useState<PerfilCuenta | null>(null);
  const [familiares, setFamiliares] = useState<Familiar[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const dosColumnas = width >= 1180;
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

  const reintentar = () => {
    setError(null);
    setIntento((n) => n + 1);
  };

  if (sesion.cargando) return <Cargando />;
  if (!sesion.usuario || !token) return <Redirect href="/entrar" />;

  return (
    <PaginaWeb ancho={1080}>
      {error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tu perfil"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={reintentar} />}
        />
      ) : !perfil || !familiares ? (
        <Cargando />
      ) : (
        <>
          <CabeceraPerfil perfil={perfil} token={token} onFoto={(fotoUrl) => setPerfil({ ...perfil, fotoUrl })} />
          <View style={[estilos.columnas, dosColumnas && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <View style={[estilos.columna, dosColumnas && { flex: 3 }]}>
              <DatosPersonales
                perfil={perfil}
                token={token}
                onGuardado={(p) => {
                  setPerfil(p);
                  sesion.actualizarUsuario({ nombre: p.nombre });
                }}
              />
            </View>
            <View style={[estilos.columna, dosColumnas && { flex: 2 }]}>
              {perfil.rol === 'paciente' ? <Familiares lista={familiares} token={token} onCambio={setFamiliares} /> : null}
              <Seguridad perfil={perfil} token={token} onClaveCreada={() => setPerfil({ ...perfil, tieneClave: true })} />
              <Boton
                titulo="Cerrar sesión"
                variante="secundario"
                icono={LogOut}
                onPress={() => void sesion.cerrar().then(() => router.replace('/'))}
              />
            </View>
          </View>
        </>
      )}
    </PaginaWeb>
  );
}

function Seccion({
  icono: Icono,
  titulo,
  texto,
  children,
}: {
  icono: typeof Users;
  titulo: string;
  texto?: string;
  children: ReactNode;
}) {
  return (
    <View style={estilos.seccion}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={estilos.iconoSeccion}>
          <Icono size={20} color={colores.tinta} strokeWidth={2} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {titulo}
          </Texto>
          {texto ? (
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {texto}
            </Texto>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Foto y nombre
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
  onFoto,
}: {
  perfil: PerfilCuenta;
  token: string;
  onFoto: (url: string | null) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const estrecho = width < 640;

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

  const tamano = estrecho ? 104 : 132;
  return (
    <View style={[estilos.cabecera, estrecho && { flexDirection: 'column', alignItems: 'flex-start', padding: 20 }]}>
      <View
        style={[
          estilos.foto,
          { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: lavadoDe(perfil.correo) },
        ]}>
        {perfil.fotoUrl ? (
          <Image source={{ uri: perfil.fotoUrl }} accessibilityLabel="Tu foto de perfil" style={StyleSheet.absoluteFill} />
        ) : (
          <Texto variante="display" color={colores.tinta} style={{ fontSize: tamano * 0.34, lineHeight: tamano * 0.42 }}>
            {iniciales(perfil.nombre)}
          </Texto>
        )}
      </View>
      <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
        <View style={estilos.rol}>
          <Texto variante="etiqueta" color={colores.sobreTinta}>
            {ROLES[perfil.rol]}
          </Texto>
        </View>
        <Texto
          variante="display"
          color={colores.sobreTinta}
          accessibilityRole="header"
          style={{ fontSize: estrecho ? 28 : 36, lineHeight: estrecho ? 34 : 42 }}>
          {perfil.nombre}
        </Texto>
        <Texto variante="cuerpo" color={colores.sobreTintaSuave} numberOfLines={1}>
          {perfil.correo}
        </Texto>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            onChange={(e) => void elegir(e)}
            style={{ display: 'none' }}
            aria-hidden
            tabIndex={-1}
          />
          <Boton
            titulo={perfil.fotoUrl ? 'Cambiar foto' : 'Subir foto'}
            icono={Camera}
            variante="acento"
            compacto
            cargando={subiendo}
            onPress={() => entrada.current?.click()}
          />
          {perfil.fotoUrl ? (
            <Boton titulo="Quitar" variante="secundario" compacto desactivado={subiendo} onPress={() => void quitar()} />
          ) : null}
        </View>
        <Texto variante="cuerpoSm" color={aviso ? '#FFD2CC' : colores.sobreTintaTenue} accessibilityLiveRegion="polite">
          {aviso ??
            (perfil.rol === 'medico'
              ? 'Tu foto sale en tu ficha del directorio. La guardamos sin la ubicación ni otros datos de la cámara.'
              : 'Ayuda a que tu médico te reconozca. La guardamos sin la ubicación ni otros datos de la cámara.')}
        </Texto>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Datos personales
// ---------------------------------------------------------------------------

const estiloNativo: CSSProperties = {
  minHeight: 50,
  width: '100%',
  boxSizing: 'border-box',
  borderRadius: radios.md,
  border: `1px solid ${colores.linea}`,
  backgroundColor: colores.superficie,
  color: colores.tinta,
  padding: '0 14px',
  fontFamily: fuentes.media,
  fontSize: 16,
};

/** Desplegable o fecha del navegador con la misma etiqueta y error que `Campo`. */
function CampoNativo({ etiqueta, error, children }: { etiqueta: string; error?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <View style={{ gap: 6, flexGrow: 1, flexBasis: 220 }}>
      <label htmlFor={id} style={{ fontFamily: fuentes.semi, fontSize: 14, color: colores.tinta }}>
        {etiqueta}
      </label>
      {children(id)}
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : null}
    </View>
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
  const [f, setF] = useState({
    nombre: perfil.nombre,
    telefono: perfil.telefono ?? '',
    cedula: perfil.cedula ?? '',
    fechaNacimiento: perfil.fechaNacimiento ?? '',
    sexo: perfil.sexo ?? '',
    estadoRegion: perfil.estadoRegion ?? '',
    ciudad: perfil.ciudad ?? '',
  });
  const [guardando, setGuardando] = useState(false);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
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
    <Seccion icono={UserRound} titulo="Datos personales" texto="Tu médico los ve cuando reservas una cita.">
      <View style={estilos.fila}>
        <View style={estilos.celda}>
          <Campo etiqueta="Nombre completo" value={f.nombre} onChangeText={cambiar('nombre')} autoComplete="name" />
        </View>
        <View style={estilos.celda}>
          <Campo
            etiqueta="Correo"
            value={perfil.correo}
            editable={false}
            ayuda="El correo no se puede cambiar."
            style={{ color: colores.tenue }}
          />
        </View>
      </View>
      <View style={estilos.fila}>
        <View style={estilos.celda}>
          <Campo
            etiqueta="Teléfono"
            value={f.telefono}
            onChangeText={cambiar('telefono')}
            keyboardType="phone-pad"
            autoComplete="tel"
            placeholder="+58 412 123 4567"
            ayuda="Para los recordatorios de tus citas."
          />
        </View>
        {esPaciente ? (
          <View style={estilos.celda}>
            <Campo
              etiqueta="Cédula"
              value={f.cedula}
              onChangeText={cambiar('cedula')}
              autoCapitalize="characters"
              placeholder="V-12345678"
              ayuda="Con o sin puntos; si no pones letra, usamos V."
            />
          </View>
        ) : null}
      </View>
      {esPaciente ? (
        <>
          <View style={estilos.fila}>
            <CampoNativo etiqueta="Fecha de nacimiento">
              {(id) => (
                <input
                  id={id}
                  type="date"
                  value={f.fechaNacimiento}
                  min="1900-01-01"
                  max={hoy}
                  onChange={(e) => cambiar('fechaNacimiento')(e.target.value)}
                  style={estiloNativo}
                />
              )}
            </CampoNativo>
            <CampoNativo etiqueta="Sexo">
              {(id) => (
                <select id={id} value={f.sexo} onChange={(e) => cambiar('sexo')(e.target.value)} style={estiloNativo}>
                  <option value="">Prefiero no decirlo</option>
                  <option value="femenino">Femenino</option>
                  <option value="masculino">Masculino</option>
                </select>
              )}
            </CampoNativo>
          </View>
          <View style={estilos.fila}>
            <CampoNativo etiqueta="Estado">
              {(id) => (
                <select
                  id={id}
                  value={f.estadoRegion}
                  onChange={(e) => cambiar('estadoRegion')(e.target.value)}
                  style={estiloNativo}>
                  <option value="">Elige tu estado</option>
                  {ESTADOS.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
                  ))}
                </select>
              )}
            </CampoNativo>
            <View style={estilos.celda}>
              <Campo
                etiqueta="Ciudad o municipio"
                value={f.ciudad}
                onChangeText={cambiar('ciudad')}
                placeholder="Por ejemplo, Maturín"
              />
            </View>
          </View>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            Con tu estado y ciudad te mostramos primero lo que está cerca. No te pedimos tu dirección.
          </Texto>
        </>
      ) : null}
      <View style={estilos.pie}>
        {estado ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }} accessibilityLiveRegion="polite">
            {estado.ok ? <Check size={18} color={colores.aguaTexto} strokeWidth={2.4} /> : null}
            <Texto variante="cuerpoSm" color={estado.ok ? colores.aguaTexto : colores.error} style={{ flexShrink: 1 }}>
              {estado.texto}
            </Texto>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <Boton titulo="Guardar cambios" cargando={guardando} onPress={() => void guardar()} />
      </View>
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
  const [borrador, setBorrador] = useState<BorradorFamiliar>(vacio);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abrir = (f?: Familiar) => {
    setError(null);
    setEditando(f ? f.id : 'nuevo');
    setBorrador(
      f
        ? { nombre: f.nombre, parentesco: f.parentesco, cedula: f.cedula ?? '', fechaNacimiento: f.fechaNacimiento ?? '' }
        : vacio,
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
    if (!window.confirm(`¿Quitar a ${f.nombre} de tus familiares?`)) return;
    setError(null);
    try {
      await pedir(`/familiares/${f.id}`, { metodo: 'DELETE', token });
      onCambio(lista.filter((x) => x.id !== f.id));
    } catch (e) {
      setError(e instanceof ErrorApi && e.codigo === 'familiar_con_citas' ? e.message : mensajeDe(e));
    }
  };

  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <Seccion icono={Users} titulo="Mis familiares" texto="Pide citas para tus hijos, padres u otros familiares desde tu cuenta.">
      {lista.length === 0 && editando === null ? (
        <Texto variante="cuerpoSm" color={colores.tenue}>
          Todavía no has agregado a nadie.
        </Texto>
      ) : null}
      {lista.map((f) =>
        editando === f.id ? null : (
          <View key={f.id} style={estilos.familiar}>
            <View style={[estilos.inicialesFamiliar, { backgroundColor: lavadoDe(f.id) }]}>
              <Texto variante="encabezado">{iniciales(f.nombre)}</Texto>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Texto variante="encabezado" numberOfLines={1}>
                {f.nombre}
              </Texto>
              <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
                {[f.parentesco, edad(f.fechaNacimiento), f.cedula].filter(Boolean).join(' · ')}
              </Texto>
            </View>
            <BotonIcono icono={Pencil} etiqueta={`Editar a ${f.nombre}`} onPress={() => abrir(f)} />
            <BotonIcono icono={Trash2} etiqueta={`Quitar a ${f.nombre}`} peligro onPress={() => void quitar(f)} />
          </View>
        ),
      )}
      {editando !== null ? (
        <View style={estilos.formFamiliar}>
          <Texto variante="encabezado">{editando === 'nuevo' ? 'Nuevo familiar' : 'Editar familiar'}</Texto>
          <Campo
            etiqueta="Nombre completo"
            value={borrador.nombre}
            onChangeText={(v) => setBorrador({ ...borrador, nombre: v })}
          />
          <View style={estilos.fila}>
            <CampoNativo etiqueta="Parentesco">
              {(id) => (
                <select
                  id={id}
                  value={borrador.parentesco}
                  onChange={(e) => setBorrador({ ...borrador, parentesco: e.target.value })}
                  style={estiloNativo}>
                  {(PARENTESCOS.includes(borrador.parentesco) ? PARENTESCOS : [borrador.parentesco, ...PARENTESCOS]).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
            </CampoNativo>
            <CampoNativo etiqueta="Fecha de nacimiento (opcional)">
              {(id) => (
                <input
                  id={id}
                  type="date"
                  value={borrador.fechaNacimiento}
                  min="1900-01-01"
                  max={hoy}
                  onChange={(e) => setBorrador({ ...borrador, fechaNacimiento: e.target.value })}
                  style={estiloNativo}
                />
              )}
            </CampoNativo>
          </View>
          <Campo
            etiqueta="Cédula (opcional)"
            value={borrador.cedula}
            onChangeText={(v) => setBorrador({ ...borrador, cedula: v })}
            autoCapitalize="characters"
            placeholder="V-12345678"
            ayuda="Los niños sin cédula pueden dejarla en blanco."
          />
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
            <Boton titulo="Cancelar" variante="secundario" compacto onPress={() => setEditando(null)} />
            <Boton titulo="Guardar" compacto cargando={ocupado} onPress={() => void guardar()} />
          </View>
        </View>
      ) : (
        <Boton titulo="Agregar familiar" icono={Plus} variante="secundario" onPress={() => abrir()} />
      )}
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : null}
    </Seccion>
  );
}

function BotonIcono({
  icono: Icono,
  etiqueta,
  onPress,
  peligro,
}: {
  icono: typeof Users;
  etiqueta: string;
  onPress: () => void;
  peligro?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ hovered }) => [estilos.botonIcono, hovered && { backgroundColor: colores.superficie2 }]}>
      <Icono size={18} color={peligro ? colores.error : colores.tinta2} strokeWidth={2} />
    </Pressable>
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
    { id: 'google', nombre: 'Google' },
    { id: 'facebook', nombre: 'Facebook' },
  ];
  return (
    <Seccion icono={KeyRound} titulo="Seguridad" texto="Tu contraseña y las cuentas con las que entras.">
      {abierto ? (
        <View style={{ gap: 12 }}>
          {perfil.tieneClave ? (
            <Campo
              etiqueta="Contraseña actual"
              value={actual}
              onChangeText={setActual}
              secureTextEntry
              autoComplete="current-password"
            />
          ) : null}
          <Campo
            etiqueta="Contraseña nueva"
            value={nueva}
            onChangeText={setNueva}
            secureTextEntry
            autoComplete="new-password"
            ayuda="Al menos 8 caracteres."
          />
          <Campo
            etiqueta="Repite la contraseña nueva"
            value={repetir}
            onChangeText={setRepetir}
            secureTextEntry
            autoComplete="new-password"
          />
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
            <Boton titulo="Cancelar" variante="secundario" compacto onPress={() => setAbierto(false)} />
            <Boton titulo="Guardar contraseña" compacto cargando={ocupado} onPress={() => void cambiar()} />
          </View>
        </View>
      ) : (
        <Boton
          titulo={perfil.tieneClave ? 'Cambiar contraseña' : 'Crear una contraseña'}
          variante="secundario"
          onPress={() => {
            setEstado(null);
            setAbierto(true);
          }}
        />
      )}
      {estado ? (
        <Texto variante="cuerpoSm" color={estado.ok ? colores.aguaTexto : colores.error} accessibilityLiveRegion="polite">
          {estado.texto}
        </Texto>
      ) : null}
      <View style={{ gap: 8 }}>
        {proveedores.map((p) => {
          const vinculada = perfil.vinculadas.includes(p.id);
          return (
            <View key={p.id} style={estilos.proveedor}>
              <Texto variante="encabezado" style={{ flex: 1 }}>
                {p.nombre}
              </Texto>
              <View style={[estilos.chip, vinculada && { backgroundColor: colores.aguaSuave }]}>
                {vinculada ? <Check size={14} color={colores.aguaTexto} strokeWidth={2.6} /> : null}
                <Texto variante="etiqueta" color={vinculada ? colores.aguaTexto : colores.tenue}>
                  {vinculada ? 'Vinculada' : 'No vinculada'}
                </Texto>
              </View>
            </View>
          );
        })}
        <Texto variante="cuerpoSm" color={colores.tenue}>
          Se vincula sola la primera vez que entras con ese botón usando el mismo correo.
        </Texto>
      </View>
    </Seccion>
  );
}

const estilos = StyleSheet.create({
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28,
    padding: 32,
    borderRadius: 32,
    backgroundColor: colores.tinta,
    ...sombras.tarjeta,
  },
  foto: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  rol: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  columnas: { gap: 20 },
  columna: { gap: 20 },
  seccion: {
    gap: 18,
    padding: 24,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
  },
  iconoSeccion: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colores.aguaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  celda: { flexGrow: 1, flexBasis: 220 },
  pie: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colores.linea,
  },
  familiar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radios.md,
    backgroundColor: colores.fondo,
  },
  inicialesFamiliar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  formFamiliar: {
    gap: 12,
    padding: 16,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.aguaBorde,
    backgroundColor: colores.fondo,
  },
  botonIcono: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  proveedor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radios.md,
    backgroundColor: colores.fondo,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colores.superficie2,
  },
});
