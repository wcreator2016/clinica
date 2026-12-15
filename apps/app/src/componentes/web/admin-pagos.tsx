import { CreditCard, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ErrorApi, pedir } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { fechaCorta } from '@/datos/registro-profesional';
import { colores, fuentes, sombrasWeb } from '@/tema/tokens';

interface Pago {
  id: string;
  monto: number;
  moneda: 'USD' | 'VES';
  metodo: Metodo;
  referencia: string | null;
  fechaPago: string;
  periodoDesde: string;
  periodoHasta: string;
  anulado: boolean;
  motivoAnulacion: string | null;
  registradoPor: string | null;
}

type Metodo = 'pago_movil' | 'transferencia' | 'zelle' | 'efectivo' | 'otro';

const METODOS: { valor: Metodo; texto: string }[] = [
  { valor: 'pago_movil', texto: 'Pago Móvil' },
  { valor: 'transferencia', texto: 'Transferencia' },
  { valor: 'zelle', texto: 'Zelle' },
  { valor: 'efectivo', texto: 'Efectivo' },
  { valor: 'otro', texto: 'Otro' },
];

const DURACIONES = [1, 3, 6, 12];

export const hoyCaracas = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());

/** «Vence el 3 de enero», «Venció el 2 de diciembre» o «Sin suscripción». */
export function textoVencimiento(cubiertoHasta: string | null): string {
  if (!cubiertoHasta) return 'Sin suscripción';
  return `${cubiertoHasta < hoyCaracas() ? 'Venció' : 'Vence'} el ${fechaCorta(cubiertoHasta)}`;
}

/** Fechas «AAAA-MM-DD» sin zona horaria: se calculan en UTC para no correrse un día. */
const aFecha = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};
const aIso = (f: Date) => f.toISOString().slice(0, 10);
const sumarDias = (iso: string, n: number) => {
  const f = aFecha(iso);
  f.setUTCDate(f.getUTCDate() + n);
  return aIso(f);
};
/** El último día de un período de `meses` que empieza en `desde` (del 15 de enero, 1 mes → 14 de febrero). */
const finDePeriodo = (desde: string, meses: number) => {
  const f = aFecha(desde);
  const dia = f.getUTCDate();
  f.setUTCDate(1);
  f.setUTCMonth(f.getUTCMonth() + meses);
  const ultimo = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
  f.setUTCDate(Math.min(dia, ultimo));
  return sumarDias(aIso(f), -1);
};

const monto = (p: Pago) =>
  `${p.moneda === 'USD' ? '$' : 'Bs.'} ${p.monto.toLocaleString('es-VE', { minimumFractionDigits: Number.isInteger(p.monto) ? 0 : 2, maximumFractionDigits: 2 })}`;

/**
 * Suscripción del profesional en el panel: hasta cuándo está cubierto (pagos y prueba gratis), sus
 * pagos y el formulario para registrar uno nuevo o anular uno equivocado.
 */
export function Suscripcion({
  token,
  profesional,
  de = 'profesionales',
  onCambio,
}: {
  token: string;
  profesional: { id: string; pruebaHasta: string | null };
  /** De quién son los pagos: un profesional (por defecto) o un negocio. */
  de?: 'profesionales' | 'negocios';
  /** Se llama tras registrar o anular un pago, para refrescar la lista. */
  onCambio: () => void;
}) {
  const [pagos, setPagos] = useState<Pago[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [anulando, setAnulando] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    pedir<Pago[]>(`/admin/${de}/${profesional.id}/pagos`, { token }).then(
      (r) => {
        if (vigente) setPagos(r);
      },
      (e: unknown) => {
        if (vigente) setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar los pagos.');
      },
    );
    return () => {
      vigente = false;
    };
  }, [de, profesional.id, token]);

  if (!pagos) return <div className="ap">{error ? <p className="ap-error">{error}</p> : <Cargando />}</div>;

  const pagadoHasta = pagos.filter((p) => !p.anulado).reduce<string | null>((m, p) => (!m || p.periodoHasta > m ? p.periodoHasta : m), null);
  const cubierto = [pagadoHasta, profesional.pruebaHasta].reduce<string | null>((m, f) => (f && (!m || f > m) ? f : m), null);
  const hoy = hoyCaracas();
  const estado = !cubierto
    ? 'Sin suscripción: su ficha no aparece en el directorio.'
    : cubierto < hoy
      ? `Venció el ${fechaCorta(cubierto)}: su ficha no aparece en el directorio.`
      : `Al día hasta el ${fechaCorta(cubierto)}${pagadoHasta && pagadoHasta === cubierto ? '' : ' (prueba gratis)'}.`;
  // El siguiente período empieza al día siguiente de lo ya cubierto, o hoy si ya venció.
  const siguienteDesde = cubierto && cubierto >= hoy ? sumarDias(cubierto, 1) : hoy;

  return (
    <div className="ap">
      <style>{CSS}</style>
      <div className="ap-cabeza">
        <h3>
          <CreditCard size={16} color={colores.tinta} strokeWidth={2.2} /> Suscripción
        </h3>
        {abierto ? null : (
          <button type="button" className="ap-boton" onClick={() => setAbierto(true)}>
            <Plus size={16} color={colores.tinta} strokeWidth={2.4} />
            Registrar pago
          </button>
        )}
      </div>
      <p className={cubierto && cubierto >= hoy ? 'ap-estado' : 'ap-estado ap-estado-mal'}>{estado}</p>

      {abierto ? (
        <FormularioPago
          token={token}
          ruta={`/admin/${de}/${profesional.id}/pagos`}
          desdeSugerido={siguienteDesde}
          onCancelar={() => setAbierto(false)}
          onGuardado={(r) => {
            setPagos(r);
            setAbierto(false);
            onCambio();
          }}
        />
      ) : null}

      {pagos.length === 0 ? (
        <p className="ap-nota">Todavía no tiene pagos registrados.</p>
      ) : (
        <ul className="ap-lista">
          {pagos.map((p) => (
            <li key={p.id} className={p.anulado ? 'ap-pago ap-anulado' : 'ap-pago'}>
              <div className="ap-pago-fila">
                <span className="ap-pago-datos">
                  <strong>
                    {monto(p)} · {METODOS.find((m) => m.valor === p.metodo)?.texto}
                  </strong>
                  <span>
                    Del {fechaCorta(p.periodoDesde)} al {fechaCorta(p.periodoHasta)} · pagado el {fechaCorta(p.fechaPago)}
                    {p.referencia ? ` · ref. ${p.referencia}` : ''}
                    {p.registradoPor ? ` · anotó ${p.registradoPor}` : ''}
                  </span>
                  {p.anulado ? <span className="ap-motivo">Anulado: {p.motivoAnulacion}</span> : null}
                </span>
                {!p.anulado && anulando !== p.id ? (
                  <button type="button" className="ap-enlace" onClick={() => setAnulando(p.id)}>
                    Anular
                  </button>
                ) : null}
              </div>
              {anulando === p.id ? (
                <AnularPago
                  token={token}
                  pagoId={p.id}
                  onCancelar={() => setAnulando(null)}
                  onAnulado={(r) => {
                    setPagos(r);
                    setAnulando(null);
                    onCambio();
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FormularioPago({
  token,
  ruta,
  desdeSugerido,
  onCancelar,
  onGuardado,
}: {
  token: string;
  /** Dónde se registra el pago. */
  ruta: string;
  desdeSugerido: string;
  onCancelar: () => void;
  onGuardado: (pagos: Pago[]) => void;
}) {
  const [importe, setImporte] = useState('');
  const [moneda, setMoneda] = useState<'USD' | 'VES'>('USD');
  const [metodo, setMetodo] = useState<Metodo>('pago_movil');
  const [referencia, setReferencia] = useState('');
  const [fechaPago, setFechaPago] = useState(hoyCaracas());
  const [desde, setDesde] = useState(desdeSugerido);
  const [meses, setMeses] = useState<number | null>(1);
  const [hasta, setHasta] = useState(finDePeriodo(desdeSugerido, 1));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cambiarDesde = (v: string) => {
    setDesde(v);
    if (v && meses) setHasta(finDePeriodo(v, meses));
  };
  const elegirMeses = (n: number) => {
    setMeses(n);
    if (desde) setHasta(finDePeriodo(desde, n));
  };

  const guardar = async () => {
    // «1.250,50» (con coma decimal) o «15.5» (con punto).
    const texto = importe.trim();
    const valor = Number(texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto);
    if (!(valor > 0)) return setError('Escribe el monto recibido.');
    if (!desde || !hasta || hasta < desde) return setError('Revisa las fechas del período.');
    setGuardando(true);
    setError(null);
    try {
      onGuardado(
        await pedir<Pago[]>(ruta, {
          metodo: 'POST',
          token,
          cuerpo: { monto: valor, moneda, metodo, referencia: referencia.trim() || undefined, fechaPago, periodoDesde: desde, periodoHasta: hasta },
        }),
      );
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos registrar el pago.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="ap-form">
      <div className="ap-fila">
        <label className="ap-campo">
          Monto
          <input value={importe} inputMode="decimal" placeholder="15" onChange={(e) => setImporte(e.target.value)} />
        </label>
        <label className="ap-campo">
          Moneda
          <select value={moneda} onChange={(e) => setMoneda(e.target.value as 'USD' | 'VES')}>
            <option value="USD">Dólares (USD)</option>
            <option value="VES">Bolívares (VES)</option>
          </select>
        </label>
        <label className="ap-campo">
          Método
          <select value={metodo} onChange={(e) => setMetodo(e.target.value as Metodo)}>
            {METODOS.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.texto}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="ap-fila">
        <label className="ap-campo">
          <span>
            Referencia <i>(opcional)</i>
          </span>
          <input value={referencia} maxLength={120} placeholder="Número de la operación" onChange={(e) => setReferencia(e.target.value)} />
        </label>
        <label className="ap-campo">
          Fecha del pago
          <input type="date" value={fechaPago} onChange={(e) => setFechaPago(e.target.value)} />
        </label>
      </div>
      <div className="ap-campo">
        Período que cubre
        <div className="ap-fichas" role="radiogroup" aria-label="Duración">
          {DURACIONES.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={meses === n} className="ap-ficha" onClick={() => elegirMeses(n)}>
              {n === 1 ? '1 mes' : `${n} meses`}
            </button>
          ))}
        </div>
      </div>
      <div className="ap-fila">
        <label className="ap-campo">
          Desde
          <input type="date" value={desde} onChange={(e) => cambiarDesde(e.target.value)} />
        </label>
        <label className="ap-campo">
          Hasta
          <input
            type="date"
            value={hasta}
            onChange={(e) => {
              setHasta(e.target.value);
              setMeses(null);
            }}
          />
        </label>
      </div>
      {error ? (
        <p className="ap-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="ap-acciones">
        <button type="button" className="ap-guardar" disabled={guardando} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : 'Registrar pago'}
        </button>
        <button type="button" className="ap-boton" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
      <p className="ap-nota">Al registrarlo, el profesional recibe un aviso con la fecha hasta la que está pagado.</p>
    </div>
  );
}

function AnularPago({
  token,
  pagoId,
  onCancelar,
  onAnulado,
}: {
  token: string;
  pagoId: string;
  onCancelar: () => void;
  onAnulado: (pagos: Pago[]) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const anular = async () => {
    setEnviando(true);
    setError(null);
    try {
      onAnulado(await pedir<Pago[]>(`/admin/pagos/${pagoId}/anular`, { metodo: 'POST', token, cuerpo: { motivo: motivo.trim() } }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos anular el pago.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="ap-anular">
      <label className="ap-campo">
        Por qué se anula
        <input value={motivo} maxLength={500} placeholder="Por ejemplo: referencia duplicada" onChange={(e) => setMotivo(e.target.value)} />
      </label>
      <div className="ap-acciones">
        <button type="button" className="ap-peligro" disabled={enviando || motivo.trim().length < 5} onClick={() => void anular()}>
          {enviando ? 'Anulando…' : 'Anular pago'}
        </button>
        <button type="button" className="ap-boton" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
      {error ? (
        <p className="ap-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const CSS = `
.ap { display: grid; gap: 12px; }
.ap-cabeza { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.ap-cabeza h3 { margin: 0; display: flex; align-items: center; gap: 8px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.ap-estado { margin: 0; padding: 10px 14px; border-radius: 12px; background: ${colores.aguaSuave}; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.ap-estado-mal { background: #FBE6BF; color: #7A4F00; }
.ap-nota { margin: 0; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.ap-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ap-pago { padding: 12px 14px; border-radius: 14px; background: ${colores.superficie2}; display: grid; gap: 10px; }
.ap-anulado { opacity: 0.7; }
.ap-anulado strong { text-decoration: line-through; }
.ap-pago-fila { display: flex; align-items: flex-start; gap: 12px; }
.ap-pago-datos { flex: 1; min-width: 0; display: grid; gap: 2px; }
.ap-pago-datos strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta}; }
.ap-pago-datos span { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; overflow-wrap: anywhere; }
.ap-pago-datos .ap-motivo { color: #9B2C1F; }
.ap-enlace { background: none; border: none; padding: 4px 0; cursor: pointer; font-family: ${fuentes.semi}; font-size: 14px;
  color: #9B2C1F; text-decoration: underline; flex-shrink: 0; }
.ap-form, .ap-anular { display: grid; gap: 12px; padding: 16px; border-radius: 16px; border: 1px solid ${colores.linea}; background: ${colores.superficie}; }
.ap-anular { padding: 0; border: none; background: none; }
.ap-fila { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.ap-campo { display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.ap-campo i { font-style: normal; font-family: ${fuentes.media}; color: ${colores.tenue}; }
.ap-campo input, .ap-campo select { min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid ${colores.lineaFuerte};
  background: ${colores.superficie}; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; box-sizing: border-box; width: 100%; }
.ap-campo input:focus, .ap-campo select:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.ap-fichas { display: flex; flex-wrap: wrap; gap: 8px; }
.ap-ficha { min-height: 38px; padding: 0 14px; border-radius: 999px; border: 1.5px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; cursor: pointer; }
.ap-ficha[aria-checked="true"] { background: ${colores.relleno}; border-color: ${colores.relleno}; color: ${colores.sobreTinta}; }
.ap-acciones { display: flex; flex-wrap: wrap; gap: 8px; }
.ap-boton { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 16px; border-radius: 999px;
  border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; cursor: pointer; }
.ap-guardar, .ap-peligro { min-height: 44px; padding: 0 20px; border-radius: 999px; border: none; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; }
.ap-guardar { background: ${colores.relleno}; color: ${colores.sobreTinta}; box-shadow: ${sombrasWeb.brillo}; }
.ap-peligro { background: #9B2C1F; color: #FFFFFF; }
.ap-guardar:disabled, .ap-peligro:disabled { opacity: 0.5; cursor: default; }
.ap-boton:focus-visible, .ap-guardar:focus-visible, .ap-peligro:focus-visible, .ap-ficha:focus-visible, .ap-enlace:focus-visible {
  outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.ap-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
`;
