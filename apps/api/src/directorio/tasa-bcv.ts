import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { z } from 'zod';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';

export interface TasaBcv {
  /** Bolívares por un dólar. */
  valor: number;
  /** Día de la tasa (AAAA-MM-DD). */
  fecha: string;
}

/**
 * De dónde sale la tasa: DolarAPI, que publica la oficial del BCV en JSON. La web del BCV no sirve
 * directamente: no ofrece datos, solo una página, y su certificado no se puede verificar.
 */
const FUENTE = 'https://ve.dolarapi.com/v1/dolares/oficial';
const esquemaFuente = z.object({ promedio: z.number().positive().max(1e9), fechaActualizacion: z.string().regex(/^\d{4}-\d{2}-\d{2}/) });

/** Una tasa más vieja que esto ya no se enseña: mejor solo dólares que un precio en bolívares falso. */
const DIAS_VIGENCIA = 10;
const UN_DIA = 24 * 60 * 60 * 1000;

/** Cada cuántos segundos se consulta. `TASA_BCV_SEGUNDOS=0` la detiene (lo usan las pruebas). */
function intervalo(): number {
  const valor = process.env.TASA_BCV_SEGUNDOS;
  if (valor === undefined || valor.trim() === '') return 3600;
  const segundos = Number(valor);
  return Number.isFinite(segundos) && segundos > 0 ? segundos : 0;
}

const hoyCaracas = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA }).format(new Date());
const diasEntre = (desde: string, hasta: string) => (Date.parse(hasta) - Date.parse(desde)) / UN_DIA;

/**
 * Tasa BCV guardada en `ajuste`. Se actualiza sola al arrancar y cada hora, y el administrador puede
 * escribirla a mano: la suya manda hasta que se publique una de un día posterior. Si la fuente falla,
 * sigue la última guardada.
 */
@Injectable()
export class TasaBcvServicio implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('TasaBcv');
  private temporizador?: NodeJS.Timeout;
  private enCurso?: Promise<void>;

  constructor(private readonly base: BaseDatos) {}

  onApplicationBootstrap(): void {
    const segundos = intervalo();
    if (!segundos) return;
    this.pasar();
    this.temporizador = setInterval(() => this.pasar(), segundos * 1000);
    this.temporizador.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.temporizador);
    await this.enCurso;
  }

  private pasar(): void {
    this.enCurso ??= this.actualizar()
      .then(() => undefined)
      .catch((e: unknown) => this.log.warn(`No se pudo actualizar la tasa BCV: ${e instanceof Error ? e.message : String(e)}`))
      .finally(() => {
        this.enCurso = undefined;
      });
  }

  /** La tasa para enseñar, o null si no hay ninguna reciente. */
  async vigente(): Promise<TasaBcv | null> {
    const tasa = await this.guardada();
    return tasa && diasEntre(tasa.fecha, hoyCaracas()) <= DIAS_VIGENCIA ? { valor: tasa.valor, fecha: tasa.fecha } : null;
  }

  /** Consulta la fuente y guarda la tasa si es de un día posterior. Devuelve si cambió. */
  async actualizar(): Promise<boolean> {
    const r = await fetch(FUENTE, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`la fuente respondió ${r.status}`);
    const datos = esquemaFuente.parse(await r.json());
    const nueva: TasaBcv = { valor: datos.promedio, fecha: datos.fechaActualizacion.slice(0, 10) };
    const anterior = await this.guardada();
    if (anterior && nueva.fecha <= anterior.fecha) return false;
    // Un error de la fuente (una coma corrida) no debe llegar a los precios: el salto lo revisa una persona.
    if (anterior && diasEntre(anterior.fecha, nueva.fecha) <= DIAS_VIGENCIA && (nueva.valor > anterior.valor * 2 || nueva.valor < anterior.valor / 2)) {
      throw new Error(`salto no creíble, de ${anterior.valor} a ${nueva.valor}`);
    }
    await this.guardar(nueva, null);
    this.log.log(`Tasa BCV del ${nueva.fecha}: ${nueva.valor}`);
    return true;
  }

  async guardar(tasa: TasaBcv, usuarioId: string | null): Promise<void> {
    await this.base.pool.query(
      `insert into ajuste (clave, valor, actualizado_por) values ('tasa_bcv', $1, $2)
       on conflict (clave) do update set valor = excluded.valor, actualizado_por = excluded.actualizado_por, actualizado_en = now()`,
      [tasa, usuarioId],
    );
  }

  private async guardada(): Promise<TasaBcv | null> {
    const { rows } = await this.base.pool.query<{ valor: TasaBcv }>(`select valor from ajuste where clave = 'tasa_bcv'`);
    return rows[0]?.valor ?? null;
  }
}
