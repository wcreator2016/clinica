import type { Pool } from 'pg';
import { crearAviso } from '../citas/avisos';
import { CATEGORIAS, DIAS_SOLICITUD_ABIERTA, type Linea, sqlSolicitudVigente } from './servicios';

/**
 * Avisa a quien pidió un servicio cuando su solicitud deja de recibir presupuestos (a los
 * DIAS_SOLICITUD_ABIERTA días o al pasar su fecha) sin que eligiera ninguno, para que no se quede
 * esperando: si nadie respondió, le sugerimos ampliar los datos o llamar; si hubo presupuestos, que
 * vuelva a publicarla. El estado «vencida» se calcula al leer; el aviso tiene clave única y no se repite.
 *
 * Solo mira las vencidas recientes, para no avisar de golpe de solicitudes viejas.
 */
export async function avisarSolicitudesVencidas(pool: Pool): Promise<number> {
  const { rows } = await pool.query<{ id: string; solicitante_id: string; linea: Linea; categoria: string; ciudad: string; presupuestos: number }>(
    `select s.id, s.solicitante_id, s.linea, s.categoria, s.ciudad,
            (select count(*)::int from presupuesto p where p.solicitud_id = s.id and p.estado = 'enviado') as presupuestos
       from solicitud s
      where s.estado = 'abierta' and not ${sqlSolicitudVigente('s')}
        and s.creado_en > now() - interval '${DIAS_SOLICITUD_ABIERTA + 7} days'
        and not exists (select 1 from aviso a where a.usuario_id = s.solicitante_id and a.clave_evento = 'solicitud:' || s.id || ':vencida')
      order by s.creado_en
      limit 500`,
  );
  const c = await pool.connect();
  try {
    for (const s of rows) {
      const que = CATEGORIAS[s.linea][s.categoria] ?? 'Tu solicitud';
      await crearAviso(c, {
        usuarioId: s.solicitante_id,
        claveEvento: `solicitud:${s.id}:vencida`,
        tipo: 'servicio',
        destino: 'servicio',
        titulo: s.presupuestos ? 'Tu solicitud cerró sin elegir presupuesto' : 'Nadie respondió a tu solicitud',
        cuerpo: s.presupuestos
          ? `${que} en ${s.ciudad}: recibiste ${s.presupuestos === 1 ? '1 presupuesto' : `${s.presupuestos} presupuestos`}, pero la solicitud ya cerró. Si aún lo necesitas, publícala de nuevo.`
          : `${que} en ${s.ciudad}: ningún proveedor de la zona respondió a tiempo. Si aún lo necesitas, publícala de nuevo con más detalles o con otra fecha.${s.linea === 'traslados' ? ' Ante una emergencia, llama al 911.' : ''}`,
      });
    }
  } finally {
    c.release();
  }
  return rows.length;
}
