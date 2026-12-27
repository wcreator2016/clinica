import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Building2,
  CalendarCheck2,
  CalendarX,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock,
  GraduationCap,
  Home,
  Languages,
  MapPin,
  Navigation,
  Quote,
  Sparkles,
  Stethoscope,
  UserRoundX,
  WifiOff,
  Zap,
} from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import type { ConsultorioPerfil, PerfilMedico, Turno } from '@/api/cliente';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { fotoValida, iniciales } from '@/componentes/directorio/portada';
import { DireccionDomicilio } from '@/componentes/web/direccion-domicilio';
import { PaginaWeb } from '@/componentes/web/marco';
import { MetaPagina } from '@/componentes/web/metadatos';
import { useReservaMedico } from '@/datos/reserva-medico';
import { colores, fuentes, lavadoDe, tonoSombra, sombrasWeb, fondosWeb } from '@/tema/tokens';
import { cuandoAmigable, formatoDiaMes, formatoDiaSemana, formatoFechaHora, formatoHora } from '@/util/fechas';
import { formatoPrecio } from '@/util/precio';
import { abrirRuta } from '@/util/ruta';
import { useVentana } from '@/componentes/web/use-ventana';

const fmtMes = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas',
  month: 'short',
});

function aniosDe(desde: number | null): string | null {
  if (!desde) return null;
  const n = new Date().getFullYear() - desde;
  if (n < 1) return 'Menos de 1 año';
  return n === 1 ? '1 año' : `${n} años`;
}

/** Ficha pública del médico en la web: quién es, dónde atiende y sus horas libres para reservar. */
export default function FichaMedicoWeb() {
  const { id, mc, hora } = useLocalSearchParams<{
    id: string;
    mc?: string;
    hora?: string;
  }>();
  const r = useReservaMedico(id, mc, hora);
  const { width } = useVentana();
  const dosColumnas = width >= 1060;
  const estrecho = width < 640;
  const reserva = useRef<HTMLDivElement>(null);

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/buscar'));

  if (r.perfil.error) {
    const noEsta = r.perfil.error.includes('directorio');
    return (
      <PaginaWeb ancho={1180}>
        <title>Ficha del profesional · Sanu</title>
        <style>{CSS}</style>
        <BotonVolver onPress={volver} />
        <Aviso
          icono={noEsta ? UserRoundX : WifiOff}
          titulo={noEsta ? 'Perfil no disponible' : 'No pudimos cargar el perfil'}
          texto={r.perfil.error}
          accion={<Boton titulo="Volver al directorio" variante="secundario" onPress={() => router.replace('/buscar')} />}
        />
      </PaginaWeb>
    );
  }
  if (!r.perfil.datos) {
    return (
      <PaginaWeb ancho={1180}>
        <title>Ficha del profesional · Sanu</title>
        <Cargando />
      </PaginaWeb>
    );
  }
  const medico = r.perfil.datos;
  const direccionElegida = r.direcciones?.find((d) => d.id === r.direccionId) ?? null;

  if (r.hecha) {
    const confirmada = r.hecha.estado === 'confirmada';
    return (
      <PaginaWeb ancho={720}>
        <title>{confirmada ? 'Tu cita está confirmada · Sanu' : 'Solicitud enviada · Sanu'}</title>
        <style>{CSS}</style>
        <section className="fm-hecha">
          <span className="fm-hecha-icono" data-confirmada={confirmada || undefined}>
            {confirmada ? <CircleCheck size={40} color="#1D6B3A" strokeWidth={2} /> : <Clock size={40} color="#7A4F00" strokeWidth={2} />}
          </span>
          <h1>{confirmada ? 'Tu cita está confirmada' : 'Solicitud enviada'}</h1>
          <p>
            {confirmada
              ? `${formatoFechaHora(r.hecha.inicio)} con ${medico.nombre} ${r.aDomicilio ? `a domicilio, en ${direccionElegida?.nombre ?? 'tu dirección'}` : `en ${r.consultorio?.nombre ?? 'su consultorio'}`}.`
              : `${medico.nombre} confirmará antes del ${formatoFechaHora(r.hecha.venceEn as string)}. Te avisaremos en la bandeja.`}
          </p>
          <div className="fm-hecha-acciones">
            <button type="button" className="fm-boton-oscuro" onClick={() => router.replace('/citas')}>
              <CalendarCheck2 size={18} color="currentColor" strokeWidth={2.2} />
              Ver mis citas
            </button>
            <button type="button" className="fm-boton-suave" onClick={() => router.replace('/buscar')}>
              Volver al directorio
            </button>
          </div>
        </section>
      </PaginaWeb>
    );
  }

  const irAReservar = () => reserva.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const proxima = medico.consultorios
    .map((c) => c.proximaHora)
    .filter((p) => p !== null)
    .sort((a, b) => (a.inicio < b.inicio ? -1 : 1))[0];

  const sobre = <SobreMedico medico={medico} />;
  const lugares = <Consultorios medico={medico} elegido={r.mcId} tasa={r.tasa} onElegir={r.elegirConsultorio} />;
  const tarjetaReserva = (
    <div ref={reserva} className="fm-reserva-ancla" style={dosColumnas ? { position: 'sticky', top: 16 } : undefined}>
      <TarjetaReserva r={r} medico={medico} />
    </div>
  );

  return (
    <PaginaWeb ancho={1180}>
      <MetaPagina
        titulo={`${medico.nombre}, ${(medico.especialidades[0] ?? medico.profesion).toLowerCase()} · Sanu`}
        descripcion={`Horas libres, precio y dónde atiende ${medico.nombre}. Reserva tu cita en Sanu.`}
        ruta={`/medico/${id}`}
      />
      <style>{CSS}</style>
      <BotonVolver onPress={volver} />
      <Cabecera medico={medico} proxima={proxima ?? null} estrecho={estrecho} onReservar={irAReservar} />
      {dosColumnas ? (
        <div className="fm-columnas">
          <div className="fm-columna">
            {sobre}
            {lugares}
          </div>
          {tarjetaReserva}
        </div>
      ) : (
        <div className="fm-columna">
          {lugares}
          {tarjetaReserva}
          {sobre}
        </div>
      )}
    </PaginaWeb>
  );
}

function BotonVolver({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="fm-volver" onClick={onPress} aria-label="Volver">
      <ArrowLeft size={18} color="currentColor" strokeWidth={2.2} />
      <span>Volver</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Cabecera
// ---------------------------------------------------------------------------

function Cabecera({
  medico,
  proxima,
  estrecho,
  onReservar,
}: {
  medico: PerfilMedico;
  proxima: { inicio: string; tipo: string } | null;
  estrecho: boolean;
  onReservar: () => void;
}) {
  const experiencia = aniosDe(medico.ejerceDesde);
  const especialidades = medico.especialidades.length ? medico.especialidades : [medico.profesion];
  const foto = fotoValida(medico.fotoUrl) ? medico.fotoUrl : null;
  return (
    <header className="fm-cabeza" style={{ padding: estrecho ? '26px 20px 22px' : '36px 40px 32px' }}>
      <span className="fm-brillo" aria-hidden />
      <span className="fm-brillo fm-brillo-2" aria-hidden />
      <div className="fm-cabeza-fila">
        <div className="fm-retrato" style={{ width: estrecho ? 112 : 148, height: estrecho ? 112 : 148 }}>
          {foto ? (
            <img src={foto} alt="" />
          ) : (
            <span
              className="fm-iniciales"
              style={{
                background: lavadoDe(medico.medicoId),
                fontSize: estrecho ? 34 : 44,
              }}
            >
              {iniciales(medico.nombre)}
            </span>
          )}
          {proxima ? (
            <span className="fm-disponible" title="Tiene horas libres">
              <i aria-hidden />
            </span>
          ) : null}
        </div>
        <div className="fm-cabeza-texto">
          <span className="fm-profesion">
            <Stethoscope size={14} color={colores.agua} strokeWidth={2.4} />
            {medico.profesion}
          </span>
          <h1 className="fm-nombre" style={{ fontSize: estrecho ? 32 : 44 }}>
            {medico.nombre}
          </h1>
          <div className="fm-especialidades">
            {especialidades.map((e) => (
              <span key={e}>{e}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="fm-datos">
        {experiencia ? <Dato icono={Award} valor={experiencia} texto="de experiencia" /> : null}
        <Dato
          icono={MapPin}
          valor={resumenLugares(medico)}
          texto={[...new Set(medico.consultorios.map((c) => c.ciudad).filter(Boolean))].slice(0, 2).join(' · ') || 'donde atiende'}
        />
        {medico.idiomas.length ? <Dato icono={Languages} valor={medico.idiomas.join(', ')} texto="idiomas" /> : null}
        <div className="fm-datos-cta">
          <button type="button" className="fm-cta" onClick={onReservar}>
            <span className="fm-cta-brillo" aria-hidden />
            <span className="fm-cta-icono">
              <CalendarCheck2 size={22} color={colores.tinta} strokeWidth={2.2} />
            </span>
            <span className="fm-cta-texto">
              <b>Reservar cita</b>
              <span>
                {proxima ? (
                  <>
                    <Zap size={13} color="currentColor" strokeWidth={2.6} />
                    Próxima hora: {cuandoAmigable(proxima.inicio)}
                  </>
                ) : (
                  'Mira sus horas libres'
                )}
              </span>
            </span>
            <span className="fm-cta-flecha" aria-hidden>
              <ChevronRight size={20} color="currentColor" strokeWidth={2.6} />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

/** «2 consultorios», «A domicilio» o «1 consultorio y a domicilio». */
function resumenLugares(medico: PerfilMedico): string {
  const fijos = medico.consultorios.filter((c) => c.modalidad === 'consultorio').length;
  const casa = medico.consultorios.some((c) => c.modalidad === 'domicilio');
  const texto = fijos === 0 ? '' : fijos === 1 ? '1 consultorio' : `${fijos} consultorios`;
  if (!casa) return texto;
  return texto ? `${texto} y a domicilio` : 'A domicilio';
}

function Dato({ icono: Icono, valor, texto }: { icono: typeof Award; valor: string; texto: string }) {
  return (
    <div className="fm-dato">
      <span className="fm-dato-icono">
        <Icono size={18} color={colores.aguaTexto} strokeWidth={2} />
      </span>
      <span className="fm-dato-texto">
        <b>{valor}</b>
        <span>{texto}</span>
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Resumen profesional
// ---------------------------------------------------------------------------

function Bloque({ icono: Icono, tono, titulo, children }: { icono: typeof Award; tono: string; titulo: string; children: ReactNode }) {
  return (
    <section className="fm-tarjeta">
      <h2 className="fm-titulo">
        <span
          className="fm-titulo-icono"
          style={{
            background: `linear-gradient(145deg, #FFFFFF, ${tono})`,
            boxShadow: `0 10px 20px -12px ${tono}`,
          }}
        >
          <Icono size={19} color={colores.tinta} strokeWidth={2} />
        </span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function SobreMedico({ medico }: { medico: PerfilMedico }) {
  const [abierto, setAbierto] = useState(false);
  const largo = (medico.presentacion?.length ?? 0) > 420;
  const hayAlgo = medico.presentacion || medico.habilidades.length || medico.formacion.length;
  if (!hayAlgo) {
    return (
      <section className="fm-tarjeta fm-vacio">
        <Sparkles size={22} color={colores.tenue} strokeWidth={2} />
        <span>{medico.nombre} aún no ha completado su resumen profesional.</span>
      </section>
    );
  }
  return (
    <>
      {medico.presentacion ? (
        <Bloque icono={Quote} tono="#B9A2FF" titulo="Sobre mí">
          <p className="fm-presentacion" data-recortado={largo && !abierto ? true : undefined}>
            {medico.presentacion}
          </p>
          {largo ? (
            <button type="button" className="fm-leer" onClick={() => setAbierto((a) => !a)}>
              {abierto ? 'Leer menos' : 'Leer más'}
            </button>
          ) : null}
        </Bloque>
      ) : null}

      {medico.habilidades.length ? (
        <Bloque icono={BadgeCheck} tono="#9FE3C1" titulo="Habilidades y servicios">
          <ul className="fm-habilidades">
            {medico.habilidades.map((h, i) => (
              <li key={h} style={{ animationDelay: `${120 + i * 45}ms` }}>
                <CircleCheck size={17} color="#1D6B3A" strokeWidth={2.2} />
                {h}
              </li>
            ))}
          </ul>
        </Bloque>
      ) : null}

      {medico.formacion.length ? (
        <Bloque icono={GraduationCap} tono="#8EC5FF" titulo="Formación">
          <ol className="fm-formacion">
            {medico.formacion.map((f, i) => (
              <li key={`${f.titulo}-${i}`}>
                <span className="fm-formacion-punto" aria-hidden />
                <span className="fm-formacion-texto">
                  <b>{f.titulo}</b>
                  {f.institucion ? <span>{f.institucion}</span> : null}
                </span>
                {f.anio ? <span className="fm-anio">{f.anio}</span> : null}
              </li>
            ))}
          </ol>
        </Bloque>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Consultorios
// ---------------------------------------------------------------------------

function Consultorios({
  medico,
  elegido,
  tasa,
  onElegir,
}: {
  medico: PerfilMedico;
  elegido: string | null;
  tasa: ReturnType<typeof useReservaMedico>['tasa'];
  onElegir: (id: string) => void;
}) {
  const varios = medico.consultorios.length > 1;
  return (
    <Bloque icono={MapPin} tono="#FFC9A8" titulo={varios ? `Dónde atiende · ${medico.consultorios.length} consultorios` : 'Dónde atiende'}>
      <div className="fm-lugares" role={varios ? 'radiogroup' : undefined} aria-label="Consultorios">
        {medico.consultorios.map((c) => (
          <Lugar
            key={c.medicoConsultorioId}
            c={c}
            activo={c.medicoConsultorioId === elegido}
            varios={varios}
            tasa={tasa}
            onElegir={onElegir}
          />
        ))}
      </div>
    </Bloque>
  );
}

function Lugar({
  c,
  activo,
  varios,
  tasa,
  onElegir,
}: {
  c: ConsultorioPerfil;
  activo: boolean;
  varios: boolean;
  tasa: ReturnType<typeof useReservaMedico>['tasa'];
  onElegir: (id: string) => void;
}) {
  const precio = formatoPrecio(c.precioUsd, tasa);
  const casa = c.modalidad === 'domicilio';
  return (
    <div
      className="fm-lugar"
      data-activo={activo || undefined}
      role={varios ? 'radio' : undefined}
      aria-checked={varios ? activo : undefined}
      tabIndex={varios ? 0 : undefined}
      onClick={() => onElegir(c.medicoConsultorioId)}
      onKeyDown={(e) => {
        if (varios && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onElegir(c.medicoConsultorioId);
        }
      }}
    >
      <span className="fm-lugar-mapa" aria-hidden>
        {casa ? <Home size={22} color={colores.tinta} strokeWidth={2} /> : <MapPin size={22} color={colores.tinta} strokeWidth={2} />}
      </span>
      <span className="fm-lugar-texto">
        <b>{c.nombre}</b>
        <span>{c.direccion}</span>
        <span className="fm-lugar-meta">
          {c.clinicaNombre && c.clinicaSlug ? (
            <a
              className="fm-clinica"
              href={`/clinica/${c.clinicaSlug}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                router.push({
                  pathname: '/clinica/[slug]',
                  params: { slug: c.clinicaSlug as string },
                });
              }}
            >
              <Building2 size={14} color="currentColor" strokeWidth={2.2} />
              {c.clinicaNombre}
            </a>
          ) : null}
          <span className="fm-precio" data-sin={!precio || undefined}>
            {precio ? `${precio.usd}${precio.bs ? ` · ${precio.bs}` : ''}` : 'Consultar precio'}
          </span>
          {c.proximaHora ? (
            <span className="fm-lugar-hora">
              <Zap size={13} color="currentColor" strokeWidth={2.4} />
              {cuandoAmigable(c.proximaHora.inicio)}
            </span>
          ) : (
            <span className="fm-lugar-hora" data-sin>
              Sin horas libres
            </span>
          )}
        </span>
      </span>
      {/* A domicilio no hay a dónde ir: es el profesional quien llega. */}
      {casa ? null : (
        <button
          type="button"
          className="fm-boton-suave fm-llegar"
          onClick={(e) => {
            e.stopPropagation();
            abrirRuta(c.lat, c.lng);
          }}
        >
          <Navigation size={16} color="currentColor" strokeWidth={2.2} />
          Cómo llegar
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reserva
// ---------------------------------------------------------------------------

function TarjetaReserva({ r, medico }: { r: ReturnType<typeof useReservaMedico>; medico: PerfilMedico }) {
  const tira = useRef<HTMLDivElement>(null);
  const direccionElegida = r.direcciones?.find((d) => d.id === r.direccionId) ?? null;
  const [puedeIzq, setPuedeIzq] = useState(false);
  const [puedeDer, setPuedeDer] = useState(false);
  const medir = () => {
    const t = tira.current;
    if (!t) return;
    setPuedeIzq(t.scrollLeft > 4);
    setPuedeDer(t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
  };
  useEffect(medir, [r.dias.length]);
  const mover = (lado: number) => tira.current?.scrollBy({ left: lado * 240, behavior: 'smooth' });

  return (
    <section className="fm-reserva" aria-labelledby="fm-reserva-titulo">
      <div className="fm-reserva-cabeza">
        <h2 id="fm-reserva-titulo">Reserva tu cita</h2>
        <span>
          {r.consultorio ? r.consultorio.nombre : 'Elige un consultorio'}
          {medico.consultorios.length > 1 ? ' · cámbialo en «Dónde atiende»' : ''}
        </span>
      </div>
      <div className="fm-reserva-cuerpo">
        {r.errorHoras ? (
          <Aviso
            icono={WifiOff}
            titulo="No pudimos cargar las horas"
            texto={r.errorHoras}
            accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void r.cargarHoras()} />}
          />
        ) : r.turnos === null ? (
          <Cargando />
        ) : r.turnos.length === 0 ? (
          <div className="fm-sin-horas">
            <CalendarX size={28} color={colores.tenue} strokeWidth={1.8} />
            <b>Sin horas libres</b>
            <span>
              {r.aDomicilio ? 'No hay horas libres a domicilio' : 'No hay horas libres en este consultorio'} en las próximas dos
              semanas.
            </span>
          </div>
        ) : (
          <>
            <div className="fm-paso">
              <span className="fm-paso-num">1</span>
              Elige el día
              <span className="fm-zona">Hora de Caracas</span>
            </div>
            <div className="fm-dias-marco">
              {puedeIzq ? (
                <button type="button" className="fm-flecha fm-flecha-izq" aria-label="Días anteriores" onClick={() => mover(-1)}>
                  <ChevronLeft size={18} color="currentColor" strokeWidth={2.4} />
                </button>
              ) : null}
              <div className="fm-dias" ref={tira} onScroll={medir}>
                {r.dias.map(([k, lista]) => {
                  const activo = k === r.dia;
                  return (
                    <button
                      key={k}
                      type="button"
                      className="fm-dia"
                      aria-pressed={activo}
                      aria-label={`${formatoDiaSemana(lista[0].inicio)} ${formatoDiaMes(lista[0].inicio)}, ${lista.length} horas`}
                      onClick={() => r.elegirDia(k)}
                    >
                      <span className="fm-dia-semana">{formatoDiaSemana(lista[0].inicio).replace('.', '')}</span>
                      <b>{formatoDiaMes(lista[0].inicio)}</b>
                      <span className="fm-dia-mes">{fmtMes.format(new Date(lista[0].inicio)).replace('.', '')}</span>
                    </button>
                  );
                })}
              </div>
              {puedeDer ? (
                <button type="button" className="fm-flecha fm-flecha-der" aria-label="Más días" onClick={() => mover(1)}>
                  <ChevronRight size={18} color="currentColor" strokeWidth={2.4} />
                </button>
              ) : null}
            </div>

            <div className="fm-paso">
              <span className="fm-paso-num">2</span>
              Elige la hora
            </div>
            <Horas key={r.dia ?? ''} turnos={r.delDia} elegido={r.elegido} onHora={r.elegirHora} />

            {r.aDomicilio ? (
              <>
                <div className="fm-paso">
                  <span className="fm-paso-num">3</span>
                  ¿Dónde te atienden?
                </div>
                <DireccionDomicilio
                  conSesion={!!r.token}
                  direcciones={r.direcciones}
                  errorCarga={r.errorDirecciones}
                  onReintentar={r.reintentarDirecciones}
                  elegida={r.direccionId}
                  onElegir={r.elegirDireccion}
                  onAgregar={r.agregarDireccion}
                  radioKm={r.consultorio?.radioKm ?? null}
                  ciudad={r.consultorio?.ciudad ?? null}
                  centro={r.consultorio ? { lat: r.consultorio.lat, lng: r.consultorio.lng } : null}
                />
              </>
            ) : null}

            <label className="fm-motivo">
              <span>
                Motivo de la consulta <i>(opcional)</i>
              </span>
              <textarea
                value={r.motivo}
                maxLength={500}
                rows={2}
                placeholder={`Cuéntale brevemente a ${medico.nombre.split(' ')[0]} qué te pasa`}
                onChange={(e) => r.setMotivo(e.target.value)}
              />
              <small className="fm-motivo-ayuda">Si la cita es para otra persona, indica aquí su nombre.</small>
            </label>
          </>
        )}

        {r.elegido ? (
          <div className="fm-resumen" key={r.elegido.inicio}>
            <span className="fm-resumen-icono">
              {r.elegido.tipo === 'automatica' ? (
                <Zap size={18} color={colores.tinta} strokeWidth={2.2} />
              ) : (
                <Clock size={18} color={colores.tinta} strokeWidth={2.2} />
              )}
            </span>
            <span className="fm-resumen-texto">
              <b>{formatoFechaHora(r.elegido.inicio)}</b>
              {r.aDomicilio && direccionElegida && !r.fueraDeZona ? (
                // Antes de reservar, que quede claro dónde y que el profesional llega hasta ahí.
                <span className="fm-resumen-donde">
                  A domicilio · {direccionElegida.nombre} · dentro de su zona
                </span>
              ) : null}
              <span>{r.elegido.tipo === 'automatica' ? 'Se confirma al instante' : 'La confirma el profesional'}</span>
            </span>
          </div>
        ) : null}
        {r.horaPerdida ? (
          <p className="fm-error" aria-live="polite">
            La hora que habías elegido ya no está libre. Elige otra, por favor.
          </p>
        ) : null}
        {r.error ? (
          <p className="fm-error" aria-live="polite">
            {r.error}
          </p>
        ) : null}
        <button type="button" className="fm-reservar" disabled={!r.elegido || r.enviando || r.fueraDeZona} onClick={() => void r.reservar()}>
          {r.enviando
            ? 'Reservando…'
            : r.fueraDeZona
              ? 'Elige una dirección dentro de la zona'
              : r.elegido
                ? r.textoBoton
                : 'Elige una hora para continuar'}
          {r.elegido && !r.enviando ? <ChevronRight size={20} color="currentColor" strokeWidth={2.4} /> : null}
        </button>
        {!r.token ? <span className="fm-nota">Te pediremos entrar o crear tu cuenta; la hora elegida se guarda.</span> : null}
      </div>
    </section>
  );
}

/** Las horas de un día. Se vuelve a montar al cambiar de día para que entren de nuevo. */
function Horas({ turnos, elegido, onHora }: { turnos: Turno[]; elegido: Turno | null; onHora: (t: Turno) => void }) {
  const hayFlexibles = turnos.some((t) => t.tipo === 'flexible');
  const partes: [string, Turno[]][] = [
    ['Mañana', turnos.filter((t) => Number(formatoHoraH(t.inicio)) < 12)],
    ['Tarde', turnos.filter((t) => Number(formatoHoraH(t.inicio)) >= 12)],
  ];
  let n = 0;
  return (
    <div className="fm-horas-bloques">
      {partes
        .filter(([, l]) => l.length)
        .map(([nombre, lista]) => (
          <div key={nombre} className="fm-horas-bloque">
            <span className="fm-horas-parte">{nombre}</span>
            <div className="fm-horas">
              {lista.map((t) => {
                const activo = elegido?.inicio === t.inicio;
                const retraso = Math.min(n++, 14) * 22;
                return (
                  <button
                    key={t.inicio}
                    type="button"
                    className="fm-hora"
                    aria-pressed={activo}
                    style={{ animationDelay: `${retraso}ms` }}
                    aria-label={`${formatoHora(t.inicio)}, ${t.tipo === 'automatica' ? 'se confirma al instante' : 'la confirma el profesional'}`}
                    onClick={() => onHora(t)}
                  >
                    {hayFlexibles ? (
                      t.tipo === 'automatica' ? (
                        <Zap size={13} color="currentColor" strokeWidth={2.4} />
                      ) : (
                        <Clock size={13} color="currentColor" strokeWidth={2.4} />
                      )
                    ) : null}
                    {formatoHora(t.inicio)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
    </div>
  );
}

const hora24 = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Caracas',
  hour: '2-digit',
  hour12: false,
});
const formatoHoraH = (iso: string) => hora24.format(new Date(iso));

const CSS = `
@keyframes fm-entrar { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
@keyframes fm-flotar { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(-30px, 18px) scale(1.08); } }
@keyframes fm-latir { 0% { box-shadow: 0 0 0 0 rgba(84, 214, 140, 0.55); } 80%, 100% { box-shadow: 0 0 0 12px rgba(84, 214, 140, 0); } }
@keyframes fm-pop { from { opacity: 0; transform: translateY(6px) scale(0.96); } to { opacity: 1; transform: none; } }
@keyframes fm-retrato { from { opacity: 0; transform: scale(0.85) rotate(-4deg); } to { opacity: 1; transform: none; } }

.fm-volver {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px 0 12px; border-radius: 999px; cursor: pointer;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; color: ${colores.tinta}; font-family: ${fuentes.semi}; font-size: 14px;
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.fm-volver:hover { transform: translateX(-2px); box-shadow: 0 10px 20px -16px rgba(${tonoSombra}, 0.6); }

.fm-cabeza {
  position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 28px; border-radius: 32px;
  background: ${fondosWeb.aurora};
  color: ${colores.tinta}; border: 1px solid ${colores.linea}; box-shadow: ${sombrasWeb.tarjeta};
  animation: fm-entrar 560ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.fm-brillo { position: absolute; top: -120px; right: -60px; width: 340px; height: 340px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, color-mix(in srgb, ${colores.agua} 45%, transparent), transparent 70%); filter: blur(10px); animation: fm-flotar 12s ease-in-out infinite; }
.fm-brillo-2 { top: auto; right: auto; bottom: -160px; left: 30%; width: 300px; height: 300px; background: radial-gradient(circle, rgba(185, 162, 255, 0.28), transparent 70%); animation-duration: 16s; animation-direction: reverse; }
.fm-cabeza-fila { position: relative; display: flex; align-items: center; gap: 26px; flex-wrap: wrap; }
.fm-retrato {
  position: relative; flex-shrink: 0; border-radius: 36px; padding: 5px; box-sizing: border-box;
  background: conic-gradient(from 210deg, ${colores.agua}, #B9A2FF, #9FE3C1, ${colores.agua});
  box-shadow: 0 20px 40px -20px rgba(${tonoSombra},0.45); animation: fm-retrato 620ms cubic-bezier(0.34, 1.4, 0.64, 1) 80ms both;
}
.fm-retrato img, .fm-iniciales { width: 100%; height: 100%; border-radius: 31px; object-fit: cover; display: grid; place-items: center; box-sizing: border-box; border: 3px solid #FFFFFF; }
.fm-iniciales { font-family: ${fuentes.negrita}; color: ${colores.tinta}; }
.fm-disponible { position: absolute; right: -4px; bottom: -4px; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: #FFFFFF; box-shadow: 0 4px 10px -4px rgba(${tonoSombra},0.4); }
.fm-disponible i { width: 14px; height: 14px; border-radius: 50%; background: #54D68C; animation: fm-latir 2s ease-out infinite; }
.fm-cabeza-texto { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 10px; }
.fm-profesion {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px;
  background: ${colores.aguaSuave}; border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 13px;
}
.fm-nombre { margin: 0; font-family: ${fuentes.negrita}; font-weight: normal; line-height: 1.04; letter-spacing: -1px; color: ${colores.tinta}; }
.fm-especialidades { display: flex; flex-wrap: wrap; gap: 8px; }
.fm-especialidades span {
  padding: 6px 14px; border-radius: 999px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta};
  background: linear-gradient(135deg, #FFFFFF, color-mix(in srgb, ${colores.agua} 55%, #FFFFFF));
}
.fm-datos { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding-top: 22px; border-top: 1px solid ${colores.linea}; }
.fm-dato {
  display: flex; align-items: center; gap: 10px; padding: 10px 14px 10px 10px; border-radius: 18px;
  background: rgba(255,255,255,0.78); border: 1px solid ${colores.linea}; box-shadow: 0 1px 2px rgba(${tonoSombra},0.04);
}
.fm-dato-icono { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: ${colores.aguaSuave}; }
.fm-dato-texto { display: flex; flex-direction: column; gap: 1px; }
.fm-dato-texto b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 15.5px; color: ${colores.tinta}; }
.fm-dato-texto span { font-family: ${fuentes.media}; font-size: 12.5px; color: ${colores.tenue}; }
.fm-datos-cta { margin-left: auto; display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.fm-cta {
  position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: 14px; min-height: 72px; padding: 8px 10px 8px 10px; border: 0; border-radius: 24px; cursor: pointer;
  background: linear-gradient(120deg, #FFC46B 0%, #FF9A62 55%, #FF7E6B 100%); color: ${colores.tinta}; text-align: left;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.25) inset, 0 18px 40px -14px rgba(255, 140, 90, 0.75), 0 0 46px -12px rgba(255, 170, 100, 0.65);
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease;
  animation: fm-cta-latir 2.8s ease-in-out 1.2s infinite;
}
.fm-cta:hover { transform: translateY(-3px) scale(1.02); box-shadow: 0 0 0 1px rgba(255,255,255,0.35) inset, 0 24px 46px -14px rgba(255, 140, 90, 0.85), 0 0 60px -10px rgba(255, 170, 100, 0.8); animation-play-state: paused; }
.fm-cta:active { transform: translateY(-1px) scale(0.99); }
.fm-cta-brillo {
  position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.55) 50%, transparent 65%); transform: translateX(-120%);
  animation: fm-cta-barrer 3.6s ease-in-out 1s infinite;
}
.fm-cta-icono { position: relative; width: 52px; height: 52px; flex-shrink: 0; border-radius: 17px; display: grid; place-items: center; background: rgba(255,255,255,0.75); }
.fm-cta-texto { position: relative; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.fm-cta-texto b { font-family: ${fuentes.negrita}; font-weight: normal; font-size: 20px; line-height: 1.1; letter-spacing: -0.3px; white-space: nowrap; }
.fm-cta-texto span { display: inline-flex; align-items: center; gap: 5px; padding-right: 8px; font-family: ${fuentes.semi}; font-size: 13px; color: color-mix(in srgb, ${colores.tinta} 78%, transparent); white-space: nowrap; }
.fm-cta-flecha {
  position: relative; width: 40px; height: 40px; flex-shrink: 0; margin-left: 10px; border-radius: 50%; display: grid; place-items: center;
  background: #FFFFFF; color: ${colores.tinta}; transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fm-cta:hover .fm-cta-flecha { transform: translateX(4px); }
@keyframes fm-cta-barrer { 0% { transform: translateX(-120%); } 45%, 100% { transform: translateX(120%); } }
@keyframes fm-cta-latir {
  0%, 100% { box-shadow: 0 0 0 1px rgba(255,255,255,0.25) inset, 0 18px 40px -14px rgba(255, 140, 90, 0.75), 0 0 46px -12px rgba(255, 170, 100, 0.65); }
  50% { box-shadow: 0 0 0 1px rgba(255,255,255,0.25) inset, 0 18px 40px -14px rgba(255, 140, 90, 0.75), 0 0 70px -6px rgba(255, 170, 100, 0.9); }
}
.fm-cta:focus-visible { outline: 3px solid #FFFFFF; outline-offset: 3px; }

.fm-boton-claro, .fm-boton-oscuro, .fm-boton-suave {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 0 22px; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; border: 0; transition: transform 160ms ease, box-shadow 160ms ease, background-color 160ms ease;
}
.fm-boton-claro { background: #FFFFFF; color: ${colores.tinta}; box-shadow: 0 0 0 1px ${colores.linea}, ${sombrasWeb.tarjeta}; }
.fm-boton-claro:hover { transform: translateY(-2px); box-shadow: 0 0 0 1px ${colores.aguaBorde}, ${sombrasWeb.tarjeta}; }
.fm-boton-oscuro { background: ${colores.relleno}; color: ${colores.sobreTinta}; box-shadow: ${sombrasWeb.brillo}; }
.fm-boton-oscuro:hover { transform: translateY(-1px); background: ${colores.rellenoHover}; }
.fm-boton-suave { background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea}; }
.fm-boton-suave:hover { border-color: ${colores.aguaBorde}; background: ${colores.aguaSuave}; }

.fm-columnas { display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 24px; align-items: start; }
.fm-columna { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.fm-columna > *, .fm-reserva-ancla { animation: fm-entrar 560ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.fm-columna > :nth-child(1) { animation-delay: 90ms; }
.fm-columna > :nth-child(2) { animation-delay: 160ms; }
.fm-columna > :nth-child(3) { animation-delay: 230ms; }
.fm-columna > :nth-child(4) { animation-delay: 300ms; }
.fm-reserva-ancla { animation-delay: 140ms; scroll-margin-top: 16px; }

.fm-tarjeta {
  display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 28px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 24px 50px -40px rgba(${tonoSombra}, 0.45);
}
.fm-titulo { margin: 0; display: flex; align-items: center; gap: 12px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 20px; color: ${colores.tinta}; }
.fm-titulo-icono { width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex-shrink: 0; }
.fm-vacio { flex-direction: row; align-items: center; gap: 12px; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tenue}; }

.fm-presentacion { margin: 0; font-family: ${fuentes.media}; font-size: 16.5px; line-height: 1.7; color: ${colores.tinta2}; white-space: pre-line; }
.fm-presentacion[data-recortado] { display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
.fm-leer { align-self: flex-start; padding: 0; border: 0; background: none; cursor: pointer; font-family: ${fuentes.semi}; font-size: 14.5px; color: ${colores.aguaTexto}; }
.fm-leer:hover { text-decoration: underline; }

.fm-habilidades { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.fm-habilidades li {
  display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 16px;
  background: linear-gradient(135deg, color-mix(in srgb, #9FE3C1 22%, ${colores.superficie}), ${colores.superficie});
  border: 1px solid color-mix(in srgb, #9FE3C1 45%, ${colores.linea}); font-family: ${fuentes.semi}; font-size: 14.5px; color: ${colores.tinta};
  animation: fm-pop 380ms cubic-bezier(0.22, 1, 0.36, 1) both; transition: transform 160ms ease, box-shadow 160ms ease;
}
.fm-habilidades li:hover { transform: translateY(-2px); box-shadow: 0 12px 22px -18px rgba(${tonoSombra}, 0.6); }
.fm-habilidades li svg { flex-shrink: 0; }

.fm-formacion { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.fm-formacion li { position: relative; display: flex; align-items: flex-start; gap: 14px; padding: 4px 0 18px; }
.fm-formacion li:last-child { padding-bottom: 0; }
.fm-formacion li:not(:last-child)::after { content: ''; position: absolute; left: 6px; top: 22px; bottom: 0; width: 2px; border-radius: 2px; background: linear-gradient(${colores.aguaBorde}, ${colores.linea}); }
.fm-formacion-punto { width: 14px; height: 14px; margin-top: 4px; flex-shrink: 0; border-radius: 50%; background: ${colores.agua}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.fm-formacion-texto { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.fm-formacion-texto b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.fm-formacion-texto span { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.fm-anio { flex-shrink: 0; padding: 4px 10px; border-radius: 999px; background: ${colores.superficie2}; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; font-variant-numeric: tabular-nums; }

.fm-lugares { display: flex; flex-direction: column; gap: 10px; }
.fm-lugar {
  display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 16px; border-radius: 20px; cursor: pointer;
  background: ${colores.superficie}; border: 1.5px solid ${colores.linea}; transition: border-color 180ms ease, box-shadow 180ms ease, transform 180ms ease, background-color 180ms ease;
}
.fm-lugar:hover { transform: translateY(-1px); box-shadow: 0 14px 26px -22px rgba(${tonoSombra}, 0.7); }
.fm-lugar[data-activo] { border-color: ${colores.tinta}; background: linear-gradient(135deg, ${colores.aguaSuave}, ${colores.superficie} 60%); box-shadow: 0 16px 30px -24px rgba(${tonoSombra}, 0.8); }
.fm-lugar-mapa {
  width: 52px; height: 52px; flex-shrink: 0; border-radius: 16px; display: grid; place-items: center;
  background: linear-gradient(145deg, #FFFFFF, #FFC9A8); box-shadow: 0 10px 20px -12px #FFC9A8;
}
.fm-lugar-texto { flex: 1 1 240px; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.fm-lugar-texto > b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16.5px; color: ${colores.tinta}; }
.fm-lugar-texto > span { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.fm-lugar-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }
.fm-clinica { display: inline-flex; align-items: center; gap: 5px; font-family: ${fuentes.semi}; font-size: 13.5px; color: ${colores.aguaTexto}; text-decoration: none; }
.fm-clinica:hover { text-decoration: underline; }
.fm-precio, .fm-lugar-hora { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; font-family: ${fuentes.semi}; font-size: 12.5px; }
.fm-precio { background: #D4EEDB; color: #1D6B3A; }
.fm-precio[data-sin] { background: ${colores.superficie2}; color: ${colores.tinta2}; }
.fm-lugar-hora { background: #FBE6BF; color: #7A4F00; }
.fm-lugar-hora[data-sin] { background: ${colores.superficie2}; color: ${colores.tenue}; }
.fm-llegar { min-height: 42px; padding: 0 16px; font-size: 14px; }

.fm-reserva {
  overflow: hidden; border-radius: 30px; background: ${colores.superficie}; border: 1px solid ${colores.linea};
  box-shadow: 0 30px 60px -40px rgba(${tonoSombra}, 0.6);
}
.fm-reserva-cabeza {
  position: relative; display: flex; flex-direction: column; gap: 4px; padding: 22px 24px 20px;
  background: ${fondosWeb.aurora}; border-bottom: 1px solid ${colores.linea};
}
.fm-reserva-cabeza h2 { margin: 0; font-family: ${fuentes.negrita}; font-weight: normal; font-size: 23px; letter-spacing: -0.4px; color: ${colores.tinta}; }
.fm-reserva-cabeza span { font-family: ${fuentes.media}; font-size: 13.5px; color: ${colores.tenue}; }
.fm-reserva-cuerpo { display: flex; flex-direction: column; gap: 14px; padding: 20px 22px 22px; }
.fm-paso { display: flex; align-items: center; gap: 9px; font-family: ${fuentes.semi}; font-size: 14.5px; color: ${colores.tinta}; }
.fm-paso-num { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: ${colores.aguaSuave}; color: ${colores.aguaTexto}; font-size: 12.5px; }
.fm-zona { margin-left: auto; font-family: ${fuentes.media}; font-size: 12.5px; color: ${colores.tenue}; }

.fm-dias-marco { position: relative; }
.fm-dias { display: flex; gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; padding: 4px 2px 8px; }
.fm-dias::-webkit-scrollbar { display: none; }
.fm-dia {
  position: relative; flex: 0 0 66px; scroll-snap-align: start; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 10px 0 12px; border-radius: 18px; cursor: pointer;
  background: ${colores.superficie2}; border: 1.5px solid transparent; color: ${colores.tinta}; transition: transform 160ms ease, background-color 160ms ease, border-color 160ms ease;
}
.fm-dia:hover { transform: translateY(-2px); border-color: ${colores.aguaBorde}; }
.fm-dia b { font-family: ${fuentes.negrita}; font-weight: normal; font-size: 22px; line-height: 1.1; }
.fm-dia-semana, .fm-dia-mes { font-family: ${fuentes.semi}; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.5px; color: ${colores.tenue}; }
.fm-dia[aria-pressed="true"] { background: ${colores.relleno}; color: ${colores.sobreTinta}; transform: translateY(-2px); box-shadow: 0 14px 24px -14px rgba(${tonoSombra}, 0.8); }
.fm-dia[aria-pressed="true"] .fm-dia-semana, .fm-dia[aria-pressed="true"] .fm-dia-mes { color: ${colores.sobreAgua}; }
.fm-flecha {
  position: absolute; top: 50%; z-index: 1; width: 34px; height: 34px; margin-top: -20px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; color: ${colores.tinta}; box-shadow: 0 8px 18px -10px rgba(${tonoSombra}, 0.6);
}
.fm-flecha-izq { left: -10px; }
.fm-flecha-der { right: -10px; }

.fm-horas-bloques { display: flex; flex-direction: column; gap: 12px; }
.fm-horas-bloque { display: flex; flex-direction: column; gap: 8px; }
.fm-horas-parte { font-family: ${fuentes.semi}; font-size: 12px; text-transform: uppercase; letter-spacing: 0.6px; color: ${colores.tenue}; }
.fm-horas { display: grid; grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); gap: 8px; }
.fm-hora {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 44px; border-radius: 14px; cursor: pointer;
  background: ${colores.superficie}; border: 1.5px solid ${colores.linea}; color: ${colores.tinta}; font-family: ${fuentes.semi}; font-size: 14.5px;
  animation: fm-pop 320ms cubic-bezier(0.22, 1, 0.36, 1) both; transition: transform 140ms ease, background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
}
.fm-hora:hover { border-color: ${colores.aguaBorde}; background: ${colores.aguaSuave}; transform: translateY(-1px); }
.fm-hora[aria-pressed="true"] {
  background: linear-gradient(135deg, ${colores.agua}, color-mix(in srgb, ${colores.agua} 60%, #B9A2FF)); border-color: ${colores.agua}; color: ${colores.sobreAgua};
  box-shadow: 0 10px 20px -12px ${colores.agua}; transform: translateY(-1px);
}

.fm-motivo { display: flex; flex-direction: column; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.fm-motivo i { font-style: normal; font-family: ${fuentes.media}; color: ${colores.tenue}; }
.fm-motivo-ayuda { font-family: ${fuentes.media}; font-size: 12.5px; color: ${colores.tenue}; }
.fm-motivo textarea {
  width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 16px; resize: vertical; min-height: 64px;
  border: 1.5px solid transparent; background: ${colores.superficie2}; color: ${colores.tinta}; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; outline: none;
  transition: border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
}
.fm-motivo textarea:focus { border-color: ${colores.aguaBorde}; background: ${colores.superficie}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }

.fm-resumen {
  display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 18px;
  background: linear-gradient(135deg, ${colores.aguaSuave}, color-mix(in srgb, #B9A2FF 18%, ${colores.superficie})); border: 1px solid ${colores.aguaBorde};
  animation: fm-pop 300ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.fm-resumen-icono { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: ${colores.superficie}; flex-shrink: 0; }
.fm-resumen-texto { display: flex; flex-direction: column; gap: 1px; }
.fm-resumen-texto b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 15.5px; color: ${colores.tinta}; }
.fm-resumen-texto span { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tinta2}; }
.fm-resumen-texto .fm-resumen-donde { font-family: ${fuentes.semi}; color: ${colores.aguaTexto}; }
.fm-error { margin: 0; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.error}; }
.fm-reservar {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 58px; border-radius: 18px; border: 0; cursor: pointer;
  background: linear-gradient(120deg, #FFC46B 0%, #FF9A62 55%, #FF7E6B 100%); color: ${colores.tinta}; font-family: ${fuentes.negrita}; font-size: 17px;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.3) inset, 0 18px 32px -16px rgba(255, 140, 90, 0.85); transition: transform 160ms ease, box-shadow 160ms ease;
}
.fm-reservar:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 0 0 1px rgba(255,255,255,0.35) inset, 0 22px 38px -14px rgba(255, 140, 90, 0.95); }
.fm-reservar:disabled { cursor: default; background: ${colores.superficie2}; color: ${colores.tenue}; box-shadow: none; }
.fm-nota { font-family: ${fuentes.media}; font-size: 12.5px; line-height: 1.45; color: ${colores.tenue}; text-align: center; }
.fm-sin-horas { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px 8px; text-align: center; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.fm-sin-horas b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }

.fm-hecha {
  display: flex; flex-direction: column; align-items: center; gap: 14px; margin-top: 24px; padding: 40px 28px; border-radius: 32px; text-align: center;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 30px 60px -40px rgba(${tonoSombra}, 0.6);
  animation: fm-entrar 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.fm-hecha-icono { width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; background: #FBE6BF; animation: fm-retrato 600ms cubic-bezier(0.34, 1.5, 0.64, 1) 120ms both; }
.fm-hecha-icono[data-confirmada] { background: #D4EEDB; }
.fm-hecha h1 { margin: 0; font-family: ${fuentes.negrita}; font-weight: normal; font-size: 30px; letter-spacing: -0.6px; color: ${colores.tinta}; }
.fm-hecha p { margin: 0; max-width: 460px; font-family: ${fuentes.media}; font-size: 16px; line-height: 1.6; color: ${colores.tinta2}; }
.fm-hecha-acciones { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 8px; }

.fm-volver:focus-visible, .fm-boton-claro:focus-visible, .fm-boton-oscuro:focus-visible, .fm-boton-suave:focus-visible, .fm-lugar:focus-visible,
.fm-dia:focus-visible, .fm-hora:focus-visible, .fm-reservar:focus-visible, .fm-flecha:focus-visible, .fm-leer:focus-visible, .fm-clinica:focus-visible {
  outline: 3px solid ${colores.agua}; outline-offset: 2px;
}


@media (max-width: 640px) {
  .fm-cabeza { border-radius: 26px; gap: 22px; }
  .fm-cabeza-fila { gap: 18px; }
  .fm-datos-cta { margin-left: 0; width: 100%; }
  .fm-cta { width: 100%; }
  /* En el teléfono la próxima hora puede ocupar dos líneas: así no choca con la flecha. */
  .fm-cta-texto { flex: 1; }
  .fm-cta-texto span { white-space: normal; }
  .fm-cta-flecha { margin-left: 0; }
  .fm-tarjeta { padding: 20px 18px; border-radius: 24px; }
  .fm-llegar { width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .fm-cabeza, .fm-retrato, .fm-columna > *, .fm-reserva-ancla, .fm-habilidades li, .fm-hora, .fm-resumen, .fm-hecha, .fm-hecha-icono { animation: none; }
  .fm-brillo, .fm-disponible i, .fm-cta, .fm-cta-brillo { animation: none; }
  .fm-cta-brillo { display: none; }
  .fm-cta, .fm-cta-flecha { transition: none; }
  .fm-cta:hover, .fm-cta:active, .fm-cta:hover .fm-cta-flecha { transform: none; }
  .fm-volver, .fm-boton-claro, .fm-boton-oscuro, .fm-lugar, .fm-dia, .fm-hora, .fm-reservar, .fm-habilidades li { transition: none; }
  .fm-volver:hover, .fm-boton-claro:hover, .fm-boton-oscuro:hover, .fm-lugar:hover, .fm-dia:hover, .fm-dia[aria-pressed="true"],
  .fm-hora:hover, .fm-hora[aria-pressed="true"], .fm-reservar:hover:not(:disabled), .fm-habilidades li:hover { transform: none; }
}
`;
