import { router } from 'expo-router';
import { BadgeCheck, CircleAlert, ExternalLink, Hourglass, MapPin, Pencil, Plus, ShieldOff, Stethoscope, Store, Truck, UserPlus } from 'lucide-react-native';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { type CuentaNegocio, type EquipoSede, ErrorApi, pedir, type SedeNegocio } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import { SubirDocumento } from '@/componentes/web/documento-verificacion';
import { PaginaWeb } from '@/componentes/web/marco';
import { CSS_REGISTRO } from '@/componentes/web/registro-estilos';
import { SolicitudesProveedor } from '@/componentes/web/solicitudes-proveedor';
import { type Punto, SelectorUbicacion } from '@/componentes/web/selector-ubicacion';
import { fechaCorta } from '@/datos/registro-profesional';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes, fondosWeb, sombrasWeb } from '@/tema/tokens';

const MARCA: Record<CuentaNegocio['tipo'], string> = {
  clinica: 'Sanu Clínica',
  farmacia: 'Sanu Farma',
  laboratorio: 'Sanu Lab',
  imagen: 'Sanu Lab',
  traslados: 'Sanu Traslados',
  tecnica: 'Sanu Técnica',
};

const hoyCaracas = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());
const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);
/** Un texto vacío no se manda: la API lo guarda como «sin dato». */
const oVacio = (t: string) => t.trim() || undefined;

/** Panel del negocio (Sanu Clínica, Farma y Lab): estado de la cuenta, ficha, ubicación o sedes. */
export default function PanelNegocioWeb() {
  const { token } = useSesion();
  const [cuenta, setCuenta] = useState<CuentaNegocio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!token) return;
    let vigente = true;
    pedir<CuentaNegocio>('/negocio/cuenta', { token }).then(
      (c) => {
        if (!vigente) return;
        setCuenta(c);
        setError(null);
      },
      (e: unknown) => vigente && setError(mensaje(e, 'No pudimos cargar tu negocio.')),
    );
    return () => {
      vigente = false;
    };
  }, [token, intento]);

  if (!token) return null;
  return (
    <PaginaWeb ancho={980}>
      <style>{CSS_REGISTRO + CSS}</style>
      {error ? (
        <section className="rp-tarjeta">
          <p className="rp-error" role="alert">
            {error}
          </p>
          <button type="button" className="rp-secundario" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </button>
        </section>
      ) : !cuenta ? (
        <Cargando />
      ) : (
        <Panel token={token} cuenta={cuenta} onCuenta={setCuenta} />
      )}
    </PaginaWeb>
  );
}

const esProveedor = (c: CuentaNegocio) => c.tipo === 'traslados' || c.tipo === 'tecnica';

function Panel({ token, cuenta: c, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  const esClinica = c.tipo === 'clinica';
  const proveedor = esProveedor(c);
  const [pestana, setPestana] = useState<'solicitudes' | 'cuenta'>(c.estado === 'aprobado' ? 'solicitudes' : 'cuenta');
  const rutaFicha = esClinica ? `/clinica/${c.ficha.slug}` : `/lugar/${c.ficha.slug}`;
  return (
    <div className="ng">
      <header className="ng-cabeza">
        <span className="ng-sello">
          <Store size={14} color={colores.agua} strokeWidth={2.4} />
          {MARCA[c.tipo]}
        </span>
        <h1>{c.ficha.nombre}</h1>
        <p>
          RIF {c.rif}
          {c.ficha.ciudad ? ` · ${c.ficha.ciudad}` : ''}
        </p>
        {proveedor ? (
          <div className="ng-pestanas" role="tablist" aria-label="Secciones">
            {(
              [
                ['solicitudes', 'Solicitudes'],
                ['cuenta', 'Mi cuenta'],
              ] as const
            ).map(([p, texto]) => (
              <button key={p} type="button" role="tab" aria-selected={pestana === p} className="ng-pestana" onClick={() => setPestana(p)}>
                {texto}
              </button>
            ))}
          </div>
        ) : c.visible ? (
          <a className="ng-ver" href={rutaFicha} onClick={(e) => (e.preventDefault(), router.push(rutaFicha as never))}>
            <ExternalLink size={16} color={colores.tinta} strokeWidth={2.2} />
            Ver mi ficha pública
          </a>
        ) : null}
      </header>

      {proveedor && pestana === 'solicitudes' ? (
        <>
          {c.estado === 'aprobado' ? null : <Estado token={token} cuenta={c} onCuenta={onCuenta} />}
          <SolicitudesProveedor token={token} />
        </>
      ) : (
        <>
          <Estado token={token} cuenta={c} onCuenta={onCuenta} />
          <Ficha token={token} cuenta={c} onCuenta={onCuenta} />
          {esClinica ? (
            <Sedes token={token} onCambio={(n) => onCuenta({ ...c, sedes: n })} />
          ) : proveedor ? (
            <Zona token={token} cuenta={c} onCuenta={onCuenta} />
          ) : (
            <Ubicacion token={token} cuenta={c} onCuenta={onCuenta} />
          )}
          {proveedor ? null : <PedirServicio />}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Estado de la cuenta
// ---------------------------------------------------------------------------

function Estado({ token, cuenta: c, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  const hoy = hoyCaracas();
  if (c.estado === 'aprobado') {
    const enPrueba = c.pruebaHasta && c.pruebaHasta >= hoy && !(c.pagadoHasta && c.pagadoHasta >= hoy);
    return c.visible ? (
      <Franja icono={BadgeCheck} tono="agua">
        {esProveedor(c) ? 'Recibes las solicitudes de tu zona.' : 'Tu ficha está publicada en Sanu.'}{' '}
        {enPrueba
          ? `Prueba gratis hasta el ${fechaCorta(c.pruebaHasta!)}.`
          : c.pagadoHasta
            ? `Suscripción pagada hasta el ${fechaCorta(c.pagadoHasta)}.`
            : ''}{' '}
        <a href="/planes" onClick={(e) => (e.preventDefault(), router.push('/planes'))}>
          Ver planes
        </a>
      </Franja>
    ) : (
      <Franja icono={CircleAlert} tono="alerta">
        {esProveedor(c)
          ? 'Tu suscripción no está vigente: no recibes solicitudes.'
          : 'Tu suscripción no está vigente: tu ficha no aparece en el directorio.'}{' '}
        <a href="/planes" onClick={(e) => (e.preventDefault(), router.push('/planes'))}>
          Ver planes
        </a>
      </Franja>
    );
  }
  if (c.estado === 'suspendido') {
    return (
      <section className="rp-tarjeta ng-alerta">
        <Titulo icono={ShieldOff} texto="Tu negocio está suspendido" />
        <p className="rp-texto">Tu ficha no aparece en el directorio de Sanu.</p>
        {c.motivo ? <p className="ng-motivo">Motivo: {c.motivo}</p> : null}
        <div>
          <button type="button" className="rp-secundario" onClick={() => abrirAsistente('profesional')}>
            Escribir al equipo de Sanu
          </button>
        </div>
      </section>
    );
  }

  const rechazado = c.estado === 'rechazado';
  const faltaSede = c.tipo === 'clinica' && c.sedes === 0;
  return (
    <section className={rechazado ? 'rp-tarjeta ng-alerta' : 'rp-tarjeta'}>
      <Titulo
        icono={rechazado ? CircleAlert : Hourglass}
        texto={rechazado ? 'Necesitamos revisar tu registro' : c.documento && !faltaSede ? 'Tu registro está en revisión' : 'Completa tu registro'}
      />
      <p className="rp-texto">
        {rechazado
          ? 'No pudimos aprobar tu negocio tal como está. Corrige lo que te indicamos y lo revisaremos de nuevo.'
          : !c.documento
            ? 'Sube una foto del RIF o del permiso sanitario para que el equipo de Sanu pueda verificar tu negocio.'
            : faltaSede
              ? 'Marca al menos una sede en el mapa: sin ella no podemos publicar tu ficha.'
              : 'Te avisaremos en tu bandeja en cuanto lo revisemos. Tu ficha aún no aparece en el directorio.'}
      </p>
      {rechazado && c.motivo ? <p className="ng-motivo">Motivo: {c.motivo}</p> : null}
      {!c.documento || rechazado ? (
        <SubirDocumento<CuentaNegocio>
          token={token}
          ruta="/negocio/documento"
          boton="Subir foto del RIF o del permiso"
          pista="Una foto nítida donde se lean la razón social y el número de RIF. Solo la ve el equipo de Sanu."
          yaSubido={c.documento}
          onSubido={onCuenta}
        />
      ) : null}
      {rechazado ? <CorregirRif token={token} cuenta={c} onCuenta={onCuenta} /> : null}
    </section>
  );
}

function CorregirRif({ token, cuenta, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  const [rif, setRif] = useState(cuenta.rif);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      onCuenta(await pedir<CuentaNegocio>('/negocio/rif', { metodo: 'PUT', token, cuerpo: { rif } }));
    } catch (err) {
      setError(mensaje(err, 'No pudimos guardar el RIF.'));
    } finally {
      setGuardando(false);
    }
  };
  return (
    <form className="ng-linea" onSubmit={(e) => void guardar(e)}>
      <label className="rp-campo">
        RIF
        <input value={rif} maxLength={16} onChange={(e) => setRif(e.target.value)} />
      </label>
      <button type="submit" className="rp-primario" disabled={guardando}>
        {guardando ? 'Enviando…' : 'Corregir y enviar a revisión'}
      </button>
      {error ? (
        <p className="rp-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Ficha pública
// ---------------------------------------------------------------------------

function Ficha({ token, cuenta: c, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  const inicial = () => ({
    nombre: c.ficha.nombre,
    descripcion: c.ficha.descripcion ?? '',
    telefono: c.ficha.telefono ?? '',
    whatsapp: c.ficha.whatsapp ?? '',
    horario: c.ficha.horario ?? '',
  });
  const [datos, setDatos] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const [estado, setEstado] = useState<{ error?: string; ok?: boolean }>({});
  const nombreFijo = c.estado === 'aprobado' || c.estado === 'suspendido';
  const esClinica = c.tipo === 'clinica';
  /** Solo farmacias y laboratorios tienen horario de atención. */
  const conHorario = !esClinica && !esProveedor(c);
  const cambiar = (campo: keyof typeof datos) => (e: { target: { value: string } }) => {
    setDatos((d) => ({ ...d, [campo]: e.target.value }));
    setEstado({});
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setEstado({});
    try {
      onCuenta(
        await pedir<CuentaNegocio>('/negocio/ficha', {
          metodo: 'PUT',
          token,
          cuerpo: {
            nombre: datos.nombre.trim(),
            descripcion: oVacio(datos.descripcion),
            telefono: oVacio(datos.telefono),
            whatsapp: oVacio(datos.whatsapp),
            horario: conHorario ? oVacio(datos.horario) : undefined,
          },
        }),
      );
      setEstado({ ok: true });
    } catch (err) {
      setEstado({ error: mensaje(err, 'No pudimos guardar la ficha.') });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="rp-tarjeta" onSubmit={(e) => void guardar(e)} noValidate>
      <Titulo icono={Pencil} texto="Tu ficha" />
      <p className="rp-texto">
        {esProveedor(c)
          ? 'Es lo que ve quien pide un servicio junto a tu presupuesto. Tu teléfono solo lo recibe quien te elige.'
          : 'Es lo que ven los pacientes en el directorio y en el mapa.'}
      </p>
      <label className="rp-campo">
        Nombre
        <input value={datos.nombre} maxLength={120} disabled={nombreFijo} onChange={cambiar('nombre')} />
        {nombreFijo ? <small>Ya fue verificado. Si necesitas cambiarlo, escríbenos.</small> : null}
      </label>
      <label className="rp-campo">
        Descripción
        <textarea
          value={datos.descripcion}
          maxLength={600}
          rows={3}
          placeholder={
            esClinica
              ? 'Especialidades, servicios, estacionamiento…'
              : c.tipo === 'traslados'
                ? 'Unidades, tipo de soporte, si llevas silla de ruedas o camilla…'
                : c.tipo === 'tecnica'
                  ? 'Qué equipos atiendes y qué servicios haces…'
                  : 'Servicios, delivery, seguros que aceptan…'
          }
          onChange={cambiar('descripcion')}
        />
      </label>
      <div className="rp-fila">
        <label className="rp-campo">
          Teléfono
          <input type="tel" value={datos.telefono} placeholder="0241 555 12 34" onChange={cambiar('telefono')} />
        </label>
        <label className="rp-campo">
          WhatsApp
          <input type="tel" value={datos.whatsapp} placeholder="0414 123 45 67" onChange={cambiar('whatsapp')} />
        </label>
      </div>
      {conHorario ? (
        <label className="rp-campo">
          Horario
          <input value={datos.horario} maxLength={200} placeholder="Lunes a sábado, de 8:00 a 20:00" onChange={cambiar('horario')} />
        </label>
      ) : null}
      {estado.error ? (
        <p className="rp-error" role="alert">
          {estado.error}
        </p>
      ) : null}
      <div className="rp-acciones">
        <button type="submit" className="rp-primario" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar la ficha'}
        </button>
        {estado.ok ? (
          <span className="ng-ok" role="status">
            Guardado
          </span>
        ) : null}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Ubicación (farmacias y laboratorios) y sedes (clínicas)
// ---------------------------------------------------------------------------

const RADIOS = [10, 25, 50, 100, 200];

/** La zona de un proveedor: el punto desde el que sale y hasta dónde llega. */
function Zona({ token, cuenta: c, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  const [ciudad, setCiudad] = useState(c.zona?.ciudad ?? '');
  const [punto, setPunto] = useState<Punto | null>(c.zona ? { lat: c.zona.lat, lng: c.zona.lng } : null);
  const [radioKm, setRadioKm] = useState(c.zona?.radioKm ?? 50);
  const [guardando, setGuardando] = useState(false);
  const [estado, setEstado] = useState<{ error?: string; ok?: boolean }>({});
  const radios = RADIOS.includes(radioKm) ? RADIOS : [...RADIOS, radioKm].sort((a, b) => a - b);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (ciudad.trim().length < 2) return setEstado({ error: 'Escribe la ciudad desde la que sales.' });
    if (!punto) return setEstado({ error: 'Marca en el mapa desde dónde sales.' });
    setGuardando(true);
    setEstado({});
    try {
      onCuenta(await pedir<CuentaNegocio>('/negocio/zona', { metodo: 'PUT', token, cuerpo: { ciudad: ciudad.trim(), ...punto, radioKm } }));
      setEstado({ ok: true });
    } catch (err) {
      setEstado({ error: mensaje(err, 'No pudimos guardar la zona.') });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="rp-tarjeta" onSubmit={(e) => void guardar(e)} noValidate>
      <Titulo icono={MapPin} texto="Tu zona" />
      <p className="rp-texto">Te llegan las solicitudes cuyo punto de recogida o de servicio cae dentro del círculo.</p>
      <label className="rp-campo">
        Ciudad desde la que sales
        <input value={ciudad} maxLength={80} onChange={(e) => (setCiudad(e.target.value), setEstado({}))} />
      </label>
      <div className="rp-campo">
        Hasta dónde llegas
        <div className="rp-fichas" role="radiogroup" aria-label="Radio de la zona">
          {radios.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={radioKm === r}
              className="rp-ficha"
              onClick={() => (setRadioKm(r), setEstado({}))}>
              {r} km
            </button>
          ))}
        </div>
      </div>
      <SelectorUbicacion valor={punto} onCambiar={(p) => (setPunto(p), setEstado({}))} radioKm={radioKm} alto={300} />
      {estado.error ? (
        <p className="rp-error" role="alert">
          {estado.error}
        </p>
      ) : null}
      <div className="rp-acciones">
        <button type="submit" className="rp-primario" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar la zona'}
        </button>
        {estado.ok ? (
          <span className="ng-ok" role="status">
            Guardado
          </span>
        ) : null}
      </div>
    </form>
  );
}

/** Para clínicas, farmacias y laboratorios: pedir un traslado o un servicio técnico. */
function PedirServicio() {
  return (
    <section className="rp-tarjeta">
      <Titulo icono={Truck} texto="¿Necesitas un traslado o un técnico?" />
      <p className="rp-texto">
        Pide un traslado programado de un paciente o el mantenimiento de un equipo: los proveedores verificados de tu zona te envían su
        presupuesto y tú eliges.
      </p>
      <div className="rp-acciones">
        <button type="button" className="rp-secundario" onClick={() => router.push('/servicios')}>
          Ver mis solicitudes
        </button>
      </div>
    </section>
  );
}

function Ubicacion({ token, cuenta: c, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  return (
    <section className="rp-tarjeta">
      <Titulo icono={MapPin} texto="Dónde está" />
      <FormularioLugar
        conNombre={false}
        inicial={{
          nombre: '',
          direccion: c.ficha.direccion ?? '',
          ciudad: c.ficha.ciudad ?? '',
          punto: c.ficha.lat !== null && c.ficha.lng !== null ? { lat: c.ficha.lat, lng: c.ficha.lng } : null,
        }}
        boton="Guardar la ubicación"
        onGuardar={async (l) => onCuenta(await pedir<CuentaNegocio>('/negocio/ubicacion', { metodo: 'PUT', token, cuerpo: l }))}
      />
    </section>
  );
}

function Sedes({ token, onCambio }: { token: string; onCambio: (n: number) => void }) {
  const [sedes, setSedes] = useState<SedeNegocio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<SedeNegocio | 'nueva' | null>(null);
  const [equipo, setEquipo] = useState<EquipoSede[]>([]);

  useEffect(() => {
    let vigente = true;
    pedir<EquipoSede[]>('/negocio/sedes/equipo', { token }).then(
      (e) => vigente && setEquipo(e),
      () => undefined,
    );
    pedir<SedeNegocio[]>('/negocio/sedes', { token }).then(
      (s) => {
        if (!vigente) return;
        setSedes(s);
        if (s.length === 0) setEditando('nueva');
      },
      (e: unknown) => vigente && setError(mensaje(e, 'No pudimos cargar tus sedes.')),
    );
    return () => {
      vigente = false;
    };
  }, [token]);

  const guardado = (s: SedeNegocio[]) => {
    setSedes(s);
    setEditando(null);
    onCambio(s.length);
  };

  return (
    <section className="rp-tarjeta">
      <Titulo icono={MapPin} texto="Sedes" />
      <p className="rp-texto">
        Cada sede aparece en el mapa. Invita a los médicos que atienden en ella con el correo de su cuenta de Sanu Pro: al aceptar, la sede
        pasa a ser uno de sus consultorios y aparecen en la ficha de tu clínica cuando publican sus horarios.
      </p>
      {error ? (
        <p className="rp-error" role="alert">
          {error}
        </p>
      ) : !sedes ? (
        <Cargando />
      ) : (
        <ul className="ng-sedes">
          {sedes.map((s) =>
            editando !== 'nueva' && editando?.id === s.id ? (
              <li key={s.id} className="ng-sede-form">
                <FormularioLugar
                  conNombre
                  inicial={{ nombre: s.nombre, direccion: s.direccion, ciudad: s.ciudad ?? '', punto: { lat: s.lat, lng: s.lng } }}
                  boton="Guardar la sede"
                  onCancelar={() => setEditando(null)}
                  onGuardar={async (l) => guardado(await pedir<SedeNegocio[]>(`/negocio/sedes/${s.id}`, { metodo: 'PUT', token, cuerpo: l }))}
                />
              </li>
            ) : (
              <li key={s.id} className="ng-sede-bloque">
                <div className="ng-sede">
                  <span className="ng-sede-icono" aria-hidden>
                    <MapPin size={18} color={colores.tinta} strokeWidth={2} />
                  </span>
                  <span className="ng-sede-texto">
                    <strong>{s.nombre}</strong>
                    <span>
                      {s.direccion}
                      {s.ciudad ? `, ${s.ciudad}` : ''} · {s.medicos === 1 ? '1 médico' : `${s.medicos} médicos`}
                    </span>
                  </span>
                  <button type="button" className="rp-secundario ng-chico" onClick={() => setEditando(s)}>
                    Editar
                  </button>
                </div>
                <MedicosDeSede
                  token={token}
                  sede={s}
                  equipo={equipo.find((e) => e.sedeId === s.id)}
                  onEquipo={(e) => {
                    setEquipo(e);
                    const activos = e.find((x) => x.sedeId === s.id)?.medicos.filter((m) => m.activo).length ?? 0;
                    setSedes((l) => l?.map((x) => (x.id === s.id ? { ...x, medicos: activos } : x)) ?? null);
                  }}
                />
              </li>
            ),
          )}
          {editando === 'nueva' ? (
            <li className="ng-sede-form">
              <FormularioLugar
                conNombre
                inicial={{ nombre: '', direccion: '', ciudad: '', punto: null }}
                boton="Añadir la sede"
                onCancelar={sedes.length > 0 ? () => setEditando(null) : undefined}
                onGuardar={async (l) => guardado(await pedir<SedeNegocio[]>('/negocio/sedes', { metodo: 'POST', token, cuerpo: l }))}
              />
            </li>
          ) : null}
        </ul>
      )}
      {sedes && editando === null ? (
        <div>
          <button type="button" className="rp-secundario" onClick={() => setEditando('nueva')}>
            <Plus size={18} color={colores.tinta} strokeWidth={2.2} />
            Añadir una sede
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** Médicos de una sede: los que atienden, las invitaciones pendientes y el formulario para invitar. */
function MedicosDeSede({
  token,
  sede,
  equipo,
  onEquipo,
}: {
  token: string;
  sede: SedeNegocio;
  equipo: EquipoSede | undefined;
  onEquipo: (e: EquipoSede[]) => void;
}) {
  const [invitando, setInvitando] = useState(false);
  const [correo, setCorreo] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const medicos = equipo?.medicos.filter((m) => !m.quitado) ?? [];
  const invitaciones = equipo?.invitaciones ?? [];

  const accion = async (clave: string, ruta: string, cuerpo?: unknown, listo?: string) => {
    setOcupado(clave);
    setError(null);
    setHecho(null);
    try {
      onEquipo(await pedir<EquipoSede[]>(ruta, { metodo: 'POST', token, cuerpo }));
      if (listo) setHecho(listo);
      return true;
    } catch (e) {
      setError(mensaje(e, 'No pudimos hacerlo. Inténtalo de nuevo.'));
      return false;
    } finally {
      setOcupado(null);
    }
  };

  const invitar = async (ev: FormEvent) => {
    ev.preventDefault();
    const ok = await accion('invitar', `/negocio/sedes/${sede.id}/invitaciones`, { correo: correo.trim() }, 'Invitación enviada: le llega un aviso en su bandeja.');
    if (ok) {
      setCorreo('');
      setInvitando(false);
    }
  };

  return (
    <div className="ng-equipo">
      {medicos.length > 0 || invitaciones.length > 0 ? (
        <ul className="ng-equipo-lista" aria-label={`Médicos de ${sede.nombre}`}>
          {medicos.map((m) => (
            <li key={m.medicoConsultorioId}>
              <Stethoscope size={16} color={colores.tenue} strokeWidth={2.2} />
              <span className="ng-equipo-nombre">
                {m.nombre}
                <small>
                  {m.profesion}
                  {m.activo ? '' : ' · Pausó esta sede'}
                </small>
              </span>
              <button
                type="button"
                className="ng-enlace"
                disabled={ocupado !== null}
                onClick={() => {
                  if (window.confirm(`¿Quitar a ${m.nombre} de ${sede.nombre}? Dejará de ofrecer horas aquí; sus citas ya reservadas se mantienen.`)) {
                    void accion(m.medicoConsultorioId, `/negocio/sedes/${sede.id}/medicos/${m.medicoConsultorioId}/quitar`);
                  }
                }}
              >
                Quitar
              </button>
            </li>
          ))}
          {invitaciones.map((i) => (
            <li key={i.id} className="ng-equipo-pendiente">
              <Hourglass size={16} color={colores.tenue} strokeWidth={2.2} />
              <span className="ng-equipo-nombre">
                {i.nombre}
                <small>Invitación pendiente · {i.correo}</small>
              </span>
              <button
                type="button"
                className="ng-enlace"
                disabled={ocupado !== null}
                onClick={() => void accion(i.id, `/negocio/invitaciones/${i.id}/retirar`)}
              >
                Retirar
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ng-equipo-vacio">Aún no hay médicos en esta sede.</p>
      )}
      {invitando ? (
        <form className="ng-invitar" onSubmit={(e) => void invitar(e)}>
          <label className="rp-campo">
            <span>Correo del médico en Sanu</span>
            <input type="email" required autoFocus value={correo} autoComplete="off" onChange={(e) => setCorreo(e.target.value)} />
          </label>
          <div className="ng-invitar-botones">
            <button type="submit" className="rp-primario ng-chico" disabled={ocupado !== null || !correo.trim()}>
              {ocupado === 'invitar' ? 'Invitando…' : 'Enviar invitación'}
            </button>
            <button type="button" className="rp-secundario ng-chico" onClick={() => setInvitando(false)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div>
          <button type="button" className="rp-secundario ng-chico" onClick={() => setInvitando(true)}>
            <UserPlus size={16} color={colores.tinta} strokeWidth={2.2} />
            Invitar a un médico
          </button>
        </div>
      )}
      {error ? (
        <p className="rp-error" role="alert">
          {error}
        </p>
      ) : hecho ? (
        <p className="ng-ok" role="status">
          {hecho}
        </p>
      ) : null}
    </div>
  );
}

type Lugar = { nombre: string; direccion: string; ciudad: string; punto: Punto | null };

function FormularioLugar({
  conNombre,
  inicial,
  boton,
  onGuardar,
  onCancelar,
}: {
  conNombre: boolean;
  inicial: Lugar;
  boton: string;
  onGuardar: (l: { nombre?: string; direccion: string; ciudad: string; lat: number; lng: number }) => Promise<void>;
  onCancelar?: () => void;
}) {
  const [l, setL] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const [estado, setEstado] = useState<{ error?: string; ok?: boolean }>({});
  const cambiar = (campo: 'nombre' | 'direccion' | 'ciudad') => (e: { target: { value: string } }) => {
    setL((x) => ({ ...x, [campo]: e.target.value }));
    setEstado({});
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (conNombre && l.nombre.trim().length < 2) return setEstado({ error: 'Escribe el nombre de la sede.' });
    if (l.direccion.trim().length < 5) return setEstado({ error: 'Escribe la dirección.' });
    if (l.ciudad.trim().length < 2) return setEstado({ error: 'Escribe la ciudad.' });
    if (!l.punto) return setEstado({ error: 'Marca en el mapa dónde está.' });
    setGuardando(true);
    setEstado({});
    try {
      await onGuardar({
        ...(conNombre ? { nombre: l.nombre.trim() } : {}),
        direccion: l.direccion.trim(),
        ciudad: l.ciudad.trim(),
        ...l.punto,
      });
      setEstado({ ok: true });
    } catch (err) {
      setEstado({ error: mensaje(err, 'No pudimos guardar.') });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="ng-lugar" onSubmit={(e) => void guardar(e)} noValidate>
      {conNombre ? (
        <label className="rp-campo">
          Nombre de la sede
          <input value={l.nombre} maxLength={120} placeholder="Por ejemplo: Sede Centro" onChange={cambiar('nombre')} />
        </label>
      ) : null}
      <label className="rp-campo">
        Dirección
        <input value={l.direccion} maxLength={300} placeholder="Avenida, edificio, local…" onChange={cambiar('direccion')} />
      </label>
      <label className="rp-campo">
        Ciudad
        <input value={l.ciudad} maxLength={80} placeholder="Por ejemplo: Valencia" onChange={cambiar('ciudad')} />
      </label>
      <SelectorUbicacion
        valor={l.punto}
        onCambiar={(p) => {
          setL((x) => ({ ...x, punto: p }));
          setEstado({});
        }}
        alto={260}
      />
      {estado.error ? (
        <p className="rp-error" role="alert">
          {estado.error}
        </p>
      ) : null}
      <div className="rp-acciones">
        <button type="submit" className="rp-primario" disabled={guardando}>
          {guardando ? 'Guardando…' : boton}
        </button>
        {onCancelar ? (
          <button type="button" className="rp-secundario" onClick={onCancelar}>
            Cancelar
          </button>
        ) : null}
        {estado.ok && !onCancelar ? (
          <span className="ng-ok" role="status">
            Guardado
          </span>
        ) : null}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------

function Titulo({ icono: Icono, texto }: { icono: typeof Store; texto: string }) {
  return (
    <div className="ng-titulo">
      <span className="ng-titulo-icono" aria-hidden>
        <Icono size={20} color={colores.tinta} strokeWidth={2} />
      </span>
      <h2>{texto}</h2>
    </div>
  );
}

function Franja({ icono: Icono, tono, children }: { icono: typeof Store; tono: 'agua' | 'alerta'; children: ReactNode }) {
  return (
    <div className={`ng-franja ng-franja-${tono}`} role="status">
      <Icono size={18} color={colores.tinta} strokeWidth={2.2} />
      <span>{children}</span>
    </div>
  );
}

const CSS = `
.ng { display: grid; gap: 18px; padding: 8px 0 48px; }
.ng-cabeza { display: grid; gap: 8px; justify-items: start; padding: 30px 32px; border-radius: 32px;
  background: ${fondosWeb.aurora}; border: 1px solid ${colores.linea}; box-shadow: ${sombrasWeb.tarjeta}; }
.ng-cabeza h1 { margin: 4px 0 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 40px; line-height: 1.1;
  letter-spacing: -0.5px; color: ${colores.tinta}; }
.ng-cabeza p { margin: 0; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tenue}; }
.ng-sello { display: inline-flex; align-items: center; gap: 6px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.aguaTexto}; }
.ng-ver { display: inline-flex; align-items: center; gap: 8px; margin-top: 8px; min-height: 44px; padding: 0 18px; border-radius: 999px;
  border: 1px solid ${colores.lineaFuerte}; text-decoration: none; font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; }
.ng-titulo { display: flex; align-items: center; gap: 12px; }
.ng-titulo h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 24px; color: ${colores.tinta}; }
.ng-titulo-icono { width: 40px; height: 40px; border-radius: 14px; display: grid; place-items: center; background: ${colores.aguaSuave}; flex-shrink: 0; }
.ng-alerta { border-color: ${colores.error}; }
.ng-motivo { margin: 0; padding: 12px 14px; border-radius: 14px; background: ${colores.fondo};
  font-family: ${fuentes.media}; font-size: 15px; line-height: 1.45; color: ${colores.tinta}; }
.ng-linea { display: grid; gap: 10px; }
.ng-franja { display: flex; align-items: center; gap: 10px; padding: 14px 18px; border-radius: 18px;
  font-family: ${fuentes.media}; font-size: 15px; line-height: 1.45; color: ${colores.tinta}; }
.ng-franja a { color: ${colores.tinta}; font-family: ${fuentes.semi}; }
.ng-franja-agua { background: ${colores.aguaSuave}; border: 1px solid ${colores.aguaBorde}; }
.ng-franja-alerta { background: ${colores.superficie}; border: 1px solid ${colores.error}; }
.ng-pestanas { display: inline-flex; gap: 4px; margin-top: 10px; padding: 4px; border-radius: 999px; background: ${colores.superficie2}; border: 1px solid ${colores.linea}; }
.ng-pestana { min-height: 40px; padding: 0 18px; border-radius: 999px; border: none; background: none; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; }
.ng-pestana[aria-selected="true"] { background: ${colores.agua}; color: ${colores.sobreAgua}; }
.ng-pestana:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.ng-ok { align-self: center; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.aguaTexto}; }
.rp-campo textarea { padding: 12px 14px; border-radius: 14px; border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 16px; color: ${colores.tinta}; box-sizing: border-box; width: 100%; resize: vertical; }
.rp-campo textarea:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.rp-campo input:disabled { background: ${colores.fondo}; color: ${colores.tinta2}; }
.ng-sedes { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.ng-sede { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 18px; border: 1px solid ${colores.linea}; }
.ng-sede-icono { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: ${colores.fondo}; flex-shrink: 0; }
.ng-sede-texto { flex: 1; min-width: 0; display: grid; gap: 2px; }
.ng-sede-texto strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.ng-sede-texto span { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; overflow-wrap: anywhere; }
.ng-sede-bloque { display: grid; gap: 0; border-radius: 18px; border: 1px solid ${colores.linea}; overflow: hidden; }
.ng-sede-bloque > .ng-sede { border: none; border-radius: 0; }
.ng-equipo { display: grid; gap: 10px; padding: 12px 14px 14px; background: ${colores.fondo}; border-top: 1px solid ${colores.linea}; }
.ng-equipo-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.ng-equipo-lista li { display: flex; align-items: center; gap: 10px; }
.ng-equipo-nombre { flex: 1; min-width: 0; display: grid; font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; }
.ng-equipo-nombre small { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; overflow-wrap: anywhere; }
.ng-equipo-vacio { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.ng-enlace { min-height: 40px; padding: 0 10px; border: none; background: none; cursor: pointer; font-family: ${fuentes.semi};
  font-size: 14px; color: ${colores.tinta}; text-decoration: underline; text-underline-offset: 3px; }
.ng-enlace:disabled { opacity: 0.5; cursor: default; }
.ng-enlace:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; border-radius: 8px; }
.ng-invitar { display: grid; gap: 10px; max-width: 420px; }
.ng-invitar-botones { display: flex; gap: 8px; flex-wrap: wrap; }
.ng-sede-form { padding: 16px; border-radius: 18px; border: 1px solid ${colores.aguaBorde}; }
.ng-lugar { display: grid; gap: 12px; }
.ng-chico { min-height: 40px; padding: 0 16px; font-size: 14px; }
`;
