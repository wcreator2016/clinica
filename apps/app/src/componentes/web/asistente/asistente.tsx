import { router, usePathname } from 'expo-router';
import { ArrowUp, CircleCheck, MessageCircle, Sparkles, X } from 'lucide-react-native';
import { type FormEvent, useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import { ErrorApi, type Especialidad, pedir } from '@/api/cliente';
import { esRutaSinMarco } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes, tonoSombra, sombrasWeb, fondosWeb } from '@/tema/tokens';
import { type IdPaso, interpretar, type MotivoContacto, type Opcion, pasos, type Respuesta } from './guion';
import { useVentana } from '@/componentes/web/use-ventana';

type Mensaje =
  | { id: number; de: 'usuario'; texto: string }
  | { id: number; de: 'asistente'; texto: string }
  | { id: number; de: 'formulario'; motivo: MotivoContacto };

export const motivos: Record<MotivoContacto, string> = {
  general: 'Una pregunta',
  profesional: 'Soy profesional',
  problema: 'Un problema con la web',
};

const EVENTO_ABRIR = 'clinic:abrir-asistente';

/** Abre el asistente desde cualquier parte de la web, directamente en un paso del guion. */
export const abrirAsistente = (paso: IdPaso) =>
  window.dispatchEvent(new CustomEvent<IdPaso>(EVENTO_ABRIR, { detail: paso }));

let siguienteId = 1;
const nuevoId = () => siguienteId++;

/**
 * Asistente de la web (solo web): burbuja abajo a la derecha que abre un chat. Hoy funciona guiado
 * (opciones y palabras clave, ver `guion.ts`); si la API tiene un proveedor de IA configurado,
 * el texto libre se le envía a él y las opciones guiadas siguen disponibles.
 */
export function Asistente() {
  const { width } = useVentana();
  const ruta = usePathname();
  const { token, usuario } = useSesion();
  const estrecho = width < 640;
  // En pantallas estrechas dentro del marco hay barra inferior: la burbuja sube para no taparla.
  const abajo = width < 768 && !esRutaSinMarco(ruta) ? 84 : 20;

  // En el mapa taparía el zoom y la atribución: allí no hay burbuja (el equipo sigue en «Contacto»).
  const enMapa = ruta === '/mapa';

  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [opciones, setOpciones] = useState<Opcion[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [ia, setIa] = useState(false);
  const [especialidades, setEspecialidades] = useState<string[]>([]);
  const [ciudades, setCiudades] = useState<string[]>([]);
  const preparado = useRef(false);
  const entrada = useRef<HTMLInputElement>(null);
  const burbuja = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);

  const responder = (r: Respuesta) => {
    setMensajes((m) => [
      ...m,
      ...r.textos.map((t) => ({ id: nuevoId(), de: 'asistente' as const, texto: t })),
      ...(r.formulario ? [{ id: nuevoId(), de: 'formulario' as const, motivo: r.formulario }] : []),
    ]);
    setOpciones(r.opciones);
  };

  /** Abre el chat; con `paso`, empieza (o sigue) en ese paso en lugar del saludo. */
  const abrir = (paso?: IdPaso) => {
    setAbierto(true);
    if (preparado.current) {
      if (paso) responder(pasos[paso]);
      return;
    }
    preparado.current = true;
    responder(pasos[paso ?? 'inicio']);
    pedir<{ ia: boolean }>('/asistente')
      .then((r) => setIa(r.ia))
      .catch(() => undefined);
    pedir<Especialidad[]>('/especialidades')
      .then((lista) => setEspecialidades(lista.map((e) => e.nombre)))
      .catch(() => undefined);
    pedir<string[]>('/ciudades')
      .then(setCiudades)
      .catch(() => undefined);
  };

  const cerrar = () => setAbierto(false);

  // Otras partes de la web (p. ej. las páginas de profesionales) pueden abrirlo en un paso concreto.
  const alPedir = useEffectEvent((e: Event) => abrir((e as CustomEvent<IdPaso>).detail));
  useEffect(() => {
    window.addEventListener(EVENTO_ABRIR, alPedir);
    return () => window.removeEventListener(EVENTO_ABRIR, alPedir);
  }, []);

  // Al abrir, el foco va al campo de texto y Escape cierra; al cerrar, vuelve a la burbuja.
  useEffect(() => {
    if (!abierto) {
      if (preparado.current) burbuja.current?.focus();
      return;
    }
    entrada.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abierto]);

  // Cada mensaje nuevo se deja a la vista.
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' });
  }, [mensajes, pensando]);

  const decir = (de: 'usuario' | 'asistente', t: string) => setMensajes((m) => [...m, { id: nuevoId(), de, texto: t }]);

  const ir = (destino: string, aviso: string) => {
    decir('asistente', aviso);
    setOpciones([{ tipo: 'paso', etiqueta: 'Volver al inicio', paso: 'inicio' }]);
    router.push(destino as never);
    // En el teléfono el chat tapa la página: se cierra para que se vea a dónde fuimos.
    if (estrecho) setAbierto(false);
  };

  const elegir = (op: Opcion) => {
    decir('usuario', op.etiqueta);
    if (op.tipo === 'paso') responder(pasos[op.paso]);
    else if (op.tipo === 'ir') ir(op.ruta, `Listo, te llevo a «${op.etiqueta}».`);
    else
      responder({
        textos: ['Cuéntanos y te respondemos a tu correo.'],
        opciones: [{ tipo: 'paso', etiqueta: 'Volver al inicio', paso: 'inicio' }],
        formulario: op.motivo,
      });
  };

  const responderLocal = (escrito: string) => {
    const r = interpretar(escrito, especialidades, ciudades);
    if (r.tipo === 'paso') responder(pasos[r.paso]);
    else if (r.tipo === 'ir') ir(r.ruta, r.texto);
    else
      responder({
        textos: [`¿Quieres que busque «${r.termino}» en el directorio de médicos?`],
        opciones: [
          { tipo: 'ir', etiqueta: `Buscar «${r.termino}»`, ruta: `/buscar?q=${encodeURIComponent(r.termino)}` },
          { tipo: 'paso', etiqueta: 'Ver otras opciones', paso: 'inicio' },
        ],
      });
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const escrito = texto.trim().slice(0, 1000);
    if (!escrito || pensando) return;
    setTexto('');
    decir('usuario', escrito);
    if (!ia) {
      responderLocal(escrito);
      return;
    }
    setPensando(true);
    setOpciones([]);
    try {
      const conversacion = [...mensajes, { id: 0, de: 'usuario' as const, texto: escrito }]
        .filter((m): m is Extract<Mensaje, { texto: string }> => m.de !== 'formulario')
        .slice(-20)
        .map((m) => ({ rol: m.de, texto: m.texto.slice(0, 1000) }));
      const r = await pedir<{ texto: string }>('/asistente/mensaje', { metodo: 'POST', cuerpo: { conversacion } });
      decir('asistente', r.texto);
      setOpciones([
        { tipo: 'paso', etiqueta: 'Ver opciones', paso: 'inicio' },
        { tipo: 'contacto', etiqueta: 'Escribir al equipo', motivo: 'general' },
      ]);
    } catch {
      // Si la IA falla, responde el modo guiado.
      responderLocal(escrito);
    } finally {
      setPensando(false);
    }
  };

  return (
    <>
      <style>{CSS_ASISTENTE}</style>
      {!abierto && enMapa ? null : !abierto ? (
        <button
          ref={burbuja}
          type="button"
          className={estrecho ? 'as-burbuja as-burbuja-redonda' : 'as-burbuja'}
          style={{ bottom: abajo }}
          aria-label="Abrir el asistente de Sanu"
          aria-haspopup="dialog"
          onClick={() => abrir()}>
          <span className="as-burbuja-icono">
            <MessageCircle size={22} color={colores.sobreAgua} strokeWidth={2.2} />
          </span>
          {!estrecho ? <span>¿Te ayudo?</span> : null}
        </button>
      ) : (
        <section
          role="dialog"
          aria-labelledby="as-titulo"
          className={estrecho ? 'as-panel as-panel-movil' : 'as-panel'}
          style={estrecho ? undefined : { bottom: abajo }}>
          <header className="as-cabecera">
            <span className="as-avatar">
              <Sparkles size={18} color={colores.sobreAgua} strokeWidth={2.2} />
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1, minWidth: 0 }}>
              <span id="as-titulo" style={{ fontFamily: fuentes.negrita, fontSize: 16, color: colores.tinta }}>
                Asistente de Sanu
              </span>
              <span style={{ fontFamily: fuentes.media, fontSize: 12, color: colores.tenue }}>
                {ia ? 'Escribe tu pregunta o elige una opción' : 'Te guío por la web'}
              </span>
            </span>
            <button type="button" className="as-cerrar" aria-label="Cerrar el asistente" onClick={cerrar}>
              <X size={20} color={colores.tinta} strokeWidth={2.2} />
            </button>
          </header>

          <div ref={lista} className="as-lista" role="log" aria-live="polite" aria-relevant="additions">
            {mensajes.map((m) =>
              m.de === 'formulario' ? (
                <FormularioContacto key={m.id} motivo={m.motivo} token={token} nombreInicial={usuario?.nombre ?? ''} />
              ) : (
                <p key={m.id} className={m.de === 'usuario' ? 'as-burbuja-msg as-usuario' : 'as-burbuja-msg as-bot'}>
                  {m.de === 'usuario' ? <span className="as-oculto">Tú: </span> : null}
                  {m.texto}
                </p>
              ),
            )}
            {pensando ? (
              <p className="as-burbuja-msg as-bot as-escribiendo" aria-label="El asistente está escribiendo">
                <span />
                <span />
                <span />
              </p>
            ) : null}
            {opciones.length > 0 && !pensando ? (
              <div className="as-opciones" role="group" aria-label="Opciones">
                {opciones.map((op) => (
                  <button key={op.etiqueta} type="button" className="as-opcion" onClick={() => elegir(op)}>
                    {op.etiqueta}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <form className="as-escribir" onSubmit={enviar}>
            <label htmlFor="as-texto" className="as-oculto">
              Escribe tu mensaje
            </label>
            <input
              ref={entrada}
              id="as-texto"
              className="as-campo"
              value={texto}
              maxLength={1000}
              autoComplete="off"
              placeholder="Escribe, por ejemplo: pediatra"
              onChange={(e) => setTexto(e.target.value)}
            />
            <button type="submit" className="as-enviar" aria-label="Enviar" disabled={!texto.trim() || pensando}>
              <ArrowUp size={18} color={colores.sobreTinta} strokeWidth={2.6} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}

export function FormularioContacto({
  motivo,
  token,
  nombreInicial,
}: {
  motivo: MotivoContacto;
  token: string | null;
  nombreInicial: string;
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [correo, setCorreo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [sitio, setSitio] = useState('');
  const [estado, setEstado] = useState<'editando' | 'enviando' | 'enviado'>('editando');
  const [enBandeja, setEnBandeja] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefijo = useId();

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEstado('enviando');
    try {
      const r = await pedir<{ enBandeja?: boolean }>('/contacto', { metodo: 'POST', token, cuerpo: { motivo, nombre, correo, mensaje, sitio } });
      setEnBandeja(Boolean(r?.enBandeja));
      setEstado('enviado');
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No pudimos enviar tu mensaje. Inténtalo de nuevo.');
      setEstado('editando');
    }
  };

  if (estado === 'enviado') {
    return (
      <p className="as-burbuja-msg as-bot as-listo" role="status">
        <CircleCheck size={18} color="#1D6B3A" strokeWidth={2.4} />
        <span>
          {enBandeja
            ? 'Recibimos tu mensaje. Te responderemos en tu Bandeja.'
            : `Recibimos tu mensaje. Te responderemos a ${correo.trim()}.`}
        </span>
      </p>
    );
  }

  return (
    <form className="as-formulario" onSubmit={enviar} aria-label={`Escribir al equipo: ${motivos[motivo]}`}>
      <span className="as-motivo">{motivos[motivo]}</span>
      <label htmlFor={`${prefijo}-nombre`}>Tu nombre</label>
      <input id={`${prefijo}-nombre`} name="nombre" className="as-campo" value={nombre} maxLength={80} autoComplete="name" required onChange={(e) => setNombre(e.target.value)} />
      <label htmlFor={`${prefijo}-correo`}>Tu correo</label>
      <input
        id={`${prefijo}-correo`}
        name="correo"
        className="as-campo"
        type="email"
        value={correo}
        maxLength={120}
        autoComplete="email"
        required
        onChange={(e) => setCorreo(e.target.value)}
      />
      <label htmlFor={`${prefijo}-mensaje`}>Tu mensaje</label>
      <textarea
        id={`${prefijo}-mensaje`}
        name="mensaje"
        className="as-campo"
        rows={3}
        value={mensaje}
        minLength={10}
        maxLength={2000}
        required
        onChange={(e) => setMensaje(e.target.value)}
      />
      {/* Campo trampa para robots: fuera de la vista y del teclado. */}
      <input className="as-trampa" tabIndex={-1} aria-hidden autoComplete="off" value={sitio} onChange={(e) => setSitio(e.target.value)} />
      {error ? (
        <span className="as-error" role="alert">
          {error}
        </span>
      ) : null}
      <button type="submit" className="as-mandar" disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Enviando…' : 'Enviar mensaje'}
      </button>
    </form>
  );
}

const CSS_ASISTENTE = `
.as-oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.as-burbuja {
  position: fixed; right: 20px; z-index: 1100; display: inline-flex; align-items: center; gap: 10px;
  padding: 7px 18px 7px 7px; border: 0; border-radius: 999px; cursor: pointer;
  background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 15px;
  box-shadow: 0 18px 36px -14px rgba(${tonoSombra},0.75);
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease;
  animation: as-aparecer 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.as-burbuja-redonda { padding: 7px; }
.as-burbuja:hover { transform: translateY(-2px); box-shadow: 0 24px 40px -16px rgba(${tonoSombra},0.85); }
.as-burbuja-icono { width: 42px; height: 42px; border-radius: 50%; background: ${colores.agua}; display: inline-flex; align-items: center; justify-content: center; }
@keyframes as-aparecer { from { opacity: 0; transform: scale(0.7); } to { opacity: 1; transform: none; } }

.as-panel {
  position: fixed; right: 20px; z-index: 1100; width: 380px; height: min(600px, calc(100vh - 40px));
  display: flex; flex-direction: column; overflow: hidden; border-radius: 26px;
  background: ${colores.fondo}; border: 1px solid ${colores.linea};
  box-shadow: 0 40px 80px -30px rgba(${tonoSombra},0.6);
  transform-origin: bottom right; animation: as-abrir 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.as-panel-movil { left: 8px; right: 8px; bottom: 8px; top: 8px; width: auto; height: auto; border-radius: 22px; transform-origin: bottom center; }
@keyframes as-abrir { from { opacity: 0; transform: translateY(12px) scale(0.96); } to { opacity: 1; transform: none; } }
.as-cabecera { display: flex; align-items: center; gap: 12px; padding: 14px 14px 14px 16px;
  background: ${fondosWeb.aurora}; border-bottom: 1px solid ${colores.linea}; }
.as-avatar { width: 38px; height: 38px; flex-shrink: 0; border-radius: 12px; background: ${colores.agua}; display: inline-flex; align-items: center; justify-content: center; }
.as-cerrar { width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.as-cerrar:hover { background: ${colores.aguaSuave}; }

.as-lista { flex: 1; overflow-y: auto; padding: 16px 14px 8px; display: flex; flex-direction: column; gap: 8px; overscroll-behavior: contain; }
.as-burbuja-msg {
  margin: 0; max-width: 86%; padding: 10px 14px; border-radius: 18px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.45;
  animation: as-mensaje 240ms cubic-bezier(0.22, 1, 0.36, 1) both; overflow-wrap: anywhere;
}
@keyframes as-mensaje { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.as-bot { align-self: flex-start; background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea}; border-bottom-left-radius: 6px; }
.as-usuario { align-self: flex-end; background: ${colores.relleno}; color: ${colores.sobreAgua}; border-bottom-right-radius: 6px; }
.as-listo { display: flex; gap: 8px; align-items: flex-start; background: #E7F5EB; border-color: #CBE8D3; color: #1D4D2E; }
.as-escribiendo { display: inline-flex; gap: 4px; padding: 14px 16px; }
.as-escribiendo span { width: 7px; height: 7px; border-radius: 50%; background: ${colores.tenue}; animation: as-punto 1s ease-in-out infinite; }
.as-escribiendo span:nth-child(2) { animation-delay: 0.15s; }
.as-escribiendo span:nth-child(3) { animation-delay: 0.3s; }
@keyframes as-punto { 0%, 100% { opacity: 0.3; transform: none; } 50% { opacity: 1; transform: translateY(-3px); } }

.as-opciones { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 4px; }
.as-opcion {
  min-height: 40px; padding: 8px 14px; border-radius: 999px; cursor: pointer; text-align: left;
  background: ${colores.aguaSuave}; border: 1px solid ${colores.aguaBorde}; color: ${colores.tinta};
  font-family: ${fuentes.semi}; font-size: 14px; transition: background-color 160ms ease, transform 160ms ease;
  animation: as-mensaje 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.as-opcion:hover { background: ${colores.aguaBorde}; }
.as-opcion:active { transform: scale(0.97); }

.as-escribir { display: flex; gap: 8px; padding: 10px 12px 12px; border-top: 1px solid ${colores.linea}; background: ${colores.superficie}; }
.as-campo {
  flex: 1; min-width: 0; min-height: 44px; padding: 10px 14px; border-radius: 14px; box-sizing: border-box;
  border: 1px solid ${colores.linea}; background: ${colores.fondo}; color: ${colores.tinta};
  font-family: ${fuentes.media}; font-size: 16px; resize: vertical;
}
.as-campo:focus { outline: 2px solid ${colores.aguaTexto}; outline-offset: 1px; border-color: transparent; }
.as-enviar { width: 44px; height: 44px; flex-shrink: 0; border: 0; border-radius: 14px; background: ${colores.relleno}; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.as-enviar:disabled { opacity: 0.35; cursor: default; }

.as-formulario {
  align-self: stretch; display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 18px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; animation: as-mensaje 260ms ease both;
}
.as-formulario label { font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; margin-top: 4px; }
.as-motivo { align-self: flex-start; padding: 4px 10px; border-radius: 999px; background: ${colores.aguaSuave}; color: ${colores.aguaTexto}; font-family: ${fuentes.semi}; font-size: 12px; }
.as-trampa { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
.as-error { font-family: ${fuentes.media}; font-size: 14px; color: #A3271B; }
.as-mandar {
  margin-top: 8px; min-height: 44px; border: 0; border-radius: 14px; cursor: pointer;
  background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 15px;
  box-shadow: ${sombrasWeb.brillo};
}
.as-mandar:disabled { opacity: 0.6; cursor: default; }
.as-burbuja:focus-visible, .as-cerrar:focus-visible, .as-opcion:focus-visible, .as-enviar:focus-visible, .as-mandar:focus-visible {
  outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .as-burbuja, .as-panel, .as-burbuja-msg, .as-opcion, .as-formulario, .as-escribiendo span { animation: none !important; transition: none !important; }
}
`;
