/**
 * Sanu Traslados y Sanu Técnica, contra PostgreSQL real: los proveedores se registran con su zona,
 * ven solo las solicitudes que esta alcanza (sin dirección ni teléfono), mandan presupuesto, y al
 * elegir uno se intercambian los datos de contacto.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TareaVencimientos } from '../src/citas/tarea-vencimientos';
import { Entorno, prepararEntorno } from './utilidades';

let entorno: Entorno;

async function pedir(metodo: string, ruta: string, token: string | null, cuerpo?: unknown) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: {
      ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const tipo = r.headers.get('content-type') ?? '';
  return { estado: r.status, cuerpo: tipo.includes('json') ? await r.json() : null };
}

const VALENCIA = { lat: 10.162, lng: -68.0077 };
const MARACAY = { lat: 10.2469, lng: -67.5958 };
const CARACAS = { lat: 10.4806, lng: -66.9036 };

/** Un proveedor aprobado y en su prueba gratis. */
async function proveedor(tipo: 'traslados' | 'tecnica', zona: { lat: number; lng: number }, radioKm: number, aprobado = true) {
  const nombre = `${tipo === 'traslados' ? 'Traslados' : 'Biomédica'} ${randomUUID().slice(0, 6)}`;
  const r = await pedir('POST', '/auth/registro-negocio', null, {
    nombre: 'Responsable Prueba',
    correo: `prov-${randomUUID()}@prueba.local`,
    telefono: '0414 111 22 33',
    clave: 'clave-segura-123',
    negocio: { tipo, nombre, rif: 'J-12345678-9', whatsapp: '0412 999 88 77' },
    zona: { ciudad: 'Zona', ...zona, radioKm },
  });
  expect(r.estado).toBe(201);
  const id = r.cuerpo.usuario.id as string;
  if (aprobado) {
    await entorno.pool.query(`update negocio set estado = 'aprobado', prueba_hasta = current_date + 30 where usuario_id = $1`, [id]);
  }
  return { id, token: r.cuerpo.token as string, nombre };
}

async function paciente() {
  const r = await pedir('POST', '/auth/registro', null, {
    nombre: 'Marta Paciente',
    correo: `pac-${randomUUID()}@prueba.local`,
    clave: 'clave-segura-123',
  });
  expect(r.estado).toBe(201);
  return { id: r.cuerpo.usuario.id as string, token: r.cuerpo.token as string };
}

const enDosDias = () => new Date(Date.now() + 2 * 86_400_000).toISOString();

const traslado = (extra: Record<string, unknown> = {}) => ({
  linea: 'traslados',
  categoria: 'ambulancia_basica',
  descripcion: 'Alta de la clínica a casa, paciente en camilla.',
  lugar: { direccion: 'Clínica Guerra Méndez, Av. Bolívar', ciudad: 'Valencia', ...VALENCIA },
  destino: { direccion: 'Urb. El Viñedo, calle 3, casa 12', ciudad: 'Valencia', lat: 10.19, lng: -68.0 },
  fechaDeseada: enDosDias(),
  telefono: '0414 555 66 77',
  ...extra,
});

beforeAll(async () => {
  entorno = await prepararEntorno();
});
afterAll(async () => {
  await entorno?.cerrar();
});

describe('solicitudes y presupuestos', () => {
  it('de punta a punta: zona, privacidad, presupuestos y elección', async () => {
    const cerca = await proveedor('traslados', MARACAY, 80);
    const otro = await proveedor('traslados', VALENCIA, 20);
    const lejos = await proveedor('traslados', CARACAS, 30);
    const tecnico = await proveedor('tecnica', VALENCIA, 50);
    const p = await paciente();

    const creada = await pedir('POST', '/servicios/solicitudes', p.token, traslado());
    expect(creada.estado).toBe(201);
    const id = creada.cuerpo.id as string;
    expect(creada.cuerpo).toMatchObject({ estado: 'abierta', presupuestos: [] });

    // Lo ven los de la zona y de la línea; sin dirección ni teléfono.
    const vista = (await pedir('GET', '/proveedor/solicitudes', cerca.token)).cuerpo;
    expect(vista.activo).toBe(true);
    const s = vista.solicitudes.find((x: { id: string }) => x.id === id);
    expect(s).toMatchObject({ ciudad: 'Valencia', destinoCiudad: 'Valencia', estado: 'abierta', miPresupuesto: null, contacto: null });
    expect(s.distanciaKm).toBeGreaterThan(40);
    expect(JSON.stringify(s)).not.toContain('0414 555 66 77');
    expect(JSON.stringify(s)).not.toContain('El Viñedo');
    for (const fuera of [lejos, tecnico]) {
      const r = (await pedir('GET', '/proveedor/solicitudes', fuera.token)).cuerpo;
      expect(r.solicitudes.some((x: { id: string }) => x.id === id)).toBe(false);
    }
    // Aviso solo a los de la zona.
    const { rows: avisados } = await entorno.pool.query<{ usuario_id: string }>(
      `select usuario_id from aviso where clave_evento = $1`,
      [`solicitud:${id}`],
    );
    expect(avisados.map((a) => a.usuario_id).sort()).toEqual([cerca.id, otro.id].sort());

    // Un proveedor de fuera no puede presupuestar.
    expect((await pedir('PUT', `/proveedor/solicitudes/${id}/presupuesto`, lejos.token, { monto: 30, moneda: 'USD' })).cuerpo.error).toBe(
      'solicitud_no_disponible',
    );

    // Dos presupuestos; el primero se corrige.
    await pedir('PUT', `/proveedor/solicitudes/${id}/presupuesto`, cerca.token, { monto: 60, moneda: 'USD', mensaje: 'Incluye camilla' });
    const corregido = await pedir('PUT', `/proveedor/solicitudes/${id}/presupuesto`, cerca.token, { monto: 45, moneda: 'USD' });
    expect(corregido.estado).toBe(200);
    await pedir('PUT', `/proveedor/solicitudes/${id}/presupuesto`, otro.token, { monto: 50, moneda: 'USD' });
    const { rows: nuevos } = await entorno.pool.query(`select 1 from aviso where usuario_id = $1 and titulo = 'Nuevo presupuesto'`, [p.id]);
    expect(nuevos).toHaveLength(2);

    const conPresupuestos = (await pedir('GET', `/servicios/solicitudes/${id}`, p.token)).cuerpo;
    expect(conPresupuestos.presupuestos).toHaveLength(2);
    expect(conPresupuestos.presupuestos[0]).toMatchObject({ monto: 45, estado: 'enviado', contacto: null, proveedor: { nombre: cerca.nombre } });

    // Otro paciente no ve la solicitud ajena.
    const ajeno = await paciente();
    expect((await pedir('GET', `/servicios/solicitudes/${id}`, ajeno.token)).estado).toBe(404);

    // Elige: contacto para ambos; el otro queda descartado.
    const elegida = await pedir('POST', `/servicios/solicitudes/${id}/elegir`, p.token, { presupuestoId: conPresupuestos.presupuestos[0].id });
    expect(elegida.cuerpo.estado).toBe('asignada');
    expect(elegida.cuerpo.presupuestos[0].contacto).toMatchObject({ telefono: '0414 111 22 33', whatsapp: '0412 999 88 77' });
    expect(elegida.cuerpo.presupuestos).toHaveLength(1);

    const ganador = (await pedir('GET', '/proveedor/solicitudes', cerca.token)).cuerpo.solicitudes.find((x: { id: string }) => x.id === id);
    expect(ganador.miPresupuesto.estado).toBe('elegido');
    expect(ganador.contacto).toMatchObject({ nombre: 'Marta Paciente', telefono: '0414 555 66 77', destinoDireccion: 'Urb. El Viñedo, calle 3, casa 12' });
    const perdedor = (await pedir('GET', '/proveedor/solicitudes', otro.token)).cuerpo.solicitudes.find((x: { id: string }) => x.id === id);
    expect(perdedor).toMatchObject({ estado: 'asignada', contacto: null, miPresupuesto: { estado: 'descartado' } });

    // Cerrada: ni presupuestos nuevos ni otra elección.
    expect((await pedir('PUT', `/proveedor/solicitudes/${id}/presupuesto`, otro.token, { monto: 10, moneda: 'USD' })).estado).toBe(409);
    // Ya asignada: cancelar exige motivo.
    expect((await pedir('POST', `/servicios/solicitudes/${id}/cancelar`, p.token)).cuerpo.error).toBe('motivo_requerido');
  });

  it('un servicio asignado se marca como cumplido o se cancela con motivo', async () => {
    const prov = await proveedor('traslados', VALENCIA, 50);
    const p = await paciente();
    const asignar = async () => {
      const s = await pedir('POST', '/servicios/solicitudes', p.token, traslado());
      await pedir('PUT', `/proveedor/solicitudes/${s.cuerpo.id}/presupuesto`, prov.token, { monto: 40, moneda: 'USD' });
      const d = (await pedir('GET', `/servicios/solicitudes/${s.cuerpo.id}`, p.token)).cuerpo;
      await pedir('POST', `/servicios/solicitudes/${s.cuerpo.id}/elegir`, p.token, { presupuestoId: d.presupuestos[0].id });
      return s.cuerpo.id as string;
    };
    const verProveedor = async (id: string) =>
      (await pedir('GET', '/proveedor/solicitudes', prov.token)).cuerpo.solicitudes.find((x: { id: string }) => x.id === id);

    // Una abierta no se marca como cumplida.
    const abierta = await pedir('POST', '/servicios/solicitudes', p.token, traslado());
    expect((await pedir('POST', `/servicios/solicitudes/${abierta.cuerpo.id}/cumplida`, p.token)).cuerpo.error).toBe('solicitud_no_asignada');

    // Cumplida: el proveedor recibe el aviso y conserva el contacto.
    const hecha = await asignar();
    const cumplida = await pedir('POST', `/servicios/solicitudes/${hecha}/cumplida`, p.token);
    expect(cumplida.estado).toBe(200);
    expect(cumplida.cuerpo).toMatchObject({ estado: 'cumplida', motivoCierre: null });
    expect(await verProveedor(hecha)).toMatchObject({ estado: 'cumplida', contacto: { telefono: '0414 555 66 77' } });
    const { rows: avisoCumplida } = await entorno.pool.query(`select 1 from aviso where clave_evento = $1 and usuario_id = $2`, [
      `solicitud:${hecha}:cumplida`,
      prov.id,
    ]);
    expect(avisoCumplida).toHaveLength(1);
    // Ya cerrada: ni otra vez cumplida ni cancelar.
    expect((await pedir('POST', `/servicios/solicitudes/${hecha}/cumplida`, p.token)).estado).toBe(409);
    expect((await pedir('POST', `/servicios/solicitudes/${hecha}/cancelar`, p.token, { motivo: 'Ya no lo necesito' })).cuerpo.error).toBe(
      'solicitud_cerrada',
    );

    // Cancelada con motivo: el proveedor lo ve, recibe el aviso y deja de ver dirección y teléfono.
    const cancelable = await asignar();
    expect((await pedir('POST', `/servicios/solicitudes/${cancelable}/cancelar`, p.token, { motivo: 'no' })).estado).toBe(400);
    const cancelada = await pedir('POST', `/servicios/solicitudes/${cancelable}/cancelar`, p.token, { motivo: 'Me dieron el alta otro día' });
    expect(cancelada.cuerpo).toMatchObject({ estado: 'cancelada', motivoCierre: 'Me dieron el alta otro día' });
    expect(await verProveedor(cancelable)).toMatchObject({
      estado: 'cancelada',
      contacto: null,
      motivoCancelacion: 'Me dieron el alta otro día',
    });
    const { rows: avisoCancelada } = await entorno.pool.query<{ cuerpo: string }>(
      `select cuerpo from aviso where clave_evento = $1 and usuario_id = $2`,
      [`solicitud:${cancelable}:cancelada-asignada`, prov.id],
    );
    expect(avisoCancelada[0].cuerpo).toContain('Me dieron el alta otro día');

    // Otro paciente no puede tocarla.
    const ajeno = await paciente();
    expect((await pedir('POST', `/servicios/solicitudes/${hecha}/cumplida`, ajeno.token)).estado).toBe(404);
  });

  it('valida la solicitud y limita las abiertas', async () => {
    const p = await paciente();
    const sinDestino = await pedir('POST', '/servicios/solicitudes', p.token, traslado({ destino: undefined }));
    expect(sinDestino.estado).toBe(400);
    const pasada = await pedir('POST', '/servicios/solicitudes', p.token, traslado({ fechaDeseada: new Date(Date.now() - 3600_000).toISOString() }));
    expect(pasada.estado).toBe(400);
    const categoria = await pedir('POST', '/servicios/solicitudes', p.token, traslado({ categoria: 'imagen' }));
    expect(categoria.estado).toBe(400);
    // Técnica: sin destino ni fecha.
    const tecnica = await pedir('POST', '/servicios/solicitudes', p.token, {
      linea: 'tecnica',
      categoria: 'esterilizacion',
      descripcion: 'El autoclave no llega a temperatura.',
      lugar: { direccion: 'Consultorio 4, Torre Médica', ciudad: 'Valencia', ...VALENCIA },
      telefono: '0414 555 66 77',
    });
    expect(tecnica.estado).toBe(201);
    expect(tecnica.cuerpo.destinoDireccion).toBeNull();
    for (let i = 0; i < 4; i++) expect((await pedir('POST', '/servicios/solicitudes', p.token, traslado())).estado).toBe(201);
    const sexta = await pedir('POST', '/servicios/solicitudes', p.token, traslado());
    expect(sexta.cuerpo.error).toBe('demasiadas_solicitudes');
    // Cancelar libera un lugar.
    await pedir('POST', `/servicios/solicitudes/${tecnica.cuerpo.id}/cancelar`, p.token);
    expect((await pedir('POST', '/servicios/solicitudes', p.token, traslado())).estado).toBe(201);
    const lista = (await pedir('GET', '/servicios/solicitudes', p.token)).cuerpo as { estado: string }[];
    expect(lista).toHaveLength(6);
    expect(lista.filter((s) => s.estado === 'cancelada')).toHaveLength(1);
  });

  it('avisa una sola vez cuando una solicitud vence sin elegir presupuesto', async () => {
    const prov = await proveedor('tecnica', VALENCIA, 50);
    const p = await paciente();
    const tecnica = (extra = {}) => ({
      linea: 'tecnica',
      categoria: 'esterilizacion',
      descripcion: 'El autoclave no llega a temperatura.',
      lugar: { direccion: 'Consultorio 4, Torre Médica', ciudad: 'Valencia', ...VALENCIA },
      telefono: '0414 555 66 77',
      ...extra,
    });
    const sinRespuestas = (await pedir('POST', '/servicios/solicitudes', p.token, tecnica())).cuerpo.id as string;
    const conPresupuesto = (await pedir('POST', '/servicios/solicitudes', p.token, tecnica())).cuerpo.id as string;
    const vigente = (await pedir('POST', '/servicios/solicitudes', p.token, tecnica())).cuerpo.id as string;
    await pedir('PUT', `/proveedor/solicitudes/${conPresupuesto}/presupuesto`, prov.token, { monto: 25, moneda: 'USD' });
    // Dos vencen por antigüedad; la tercera sigue abierta.
    await entorno.pool.query(`update solicitud set creado_en = now() - interval '15 days' where id = any($1)`, [[sinRespuestas, conPresupuesto]]);

    const avisos = async () =>
      (
        await entorno.pool.query<{ clave_evento: string; titulo: string; cuerpo: string }>(
          `select clave_evento, titulo, cuerpo from aviso where usuario_id = $1 and clave_evento like '%:vencida' order by titulo`,
          [p.id],
        )
      ).rows;
    const tarea = entorno.app.get(TareaVencimientos);
    await tarea.pasar();
    await tarea.pasar();
    const lista = await avisos();
    expect(lista.map((a) => a.clave_evento).sort()).toEqual([`solicitud:${conPresupuesto}:vencida`, `solicitud:${sinRespuestas}:vencida`].sort());
    expect(lista.find((a) => a.clave_evento.includes(sinRespuestas))).toMatchObject({ titulo: 'Nadie respondió a tu solicitud' });
    expect(lista.find((a) => a.clave_evento.includes(conPresupuesto))?.cuerpo).toContain('recibiste 1 presupuesto');
    expect(lista.some((a) => a.clave_evento.includes(vigente))).toBe(false);
    // Para quien la pidió aparece como vencida.
    expect((await pedir('GET', `/servicios/solicitudes/${sinRespuestas}`, p.token)).cuerpo.estado).toBe('vencida');
  });

  it('un proveedor sin aprobar no presupuesta, y no puede pedir', async () => {
    const pendiente = await proveedor('traslados', VALENCIA, 50, false);
    const p = await paciente();
    const s = await pedir('POST', '/servicios/solicitudes', p.token, traslado());
    const vista = (await pedir('GET', '/proveedor/solicitudes', pendiente.token)).cuerpo;
    expect(vista).toMatchObject({ activo: false, solicitudes: [] });
    const r = await pedir('PUT', `/proveedor/solicitudes/${s.cuerpo.id}/presupuesto`, pendiente.token, { monto: 20, moneda: 'USD' });
    expect(r.cuerpo.error).toBe('cuenta_no_activa');
    expect((await pedir('POST', '/servicios/solicitudes', pendiente.token, traslado())).estado).toBe(403);
    // Su cuenta muestra la zona.
    const cuenta = (await pedir('GET', '/negocio/cuenta', pendiente.token)).cuerpo;
    expect(cuenta).toMatchObject({ tipo: 'traslados', zona: { radioKm: 50 }, ficha: { nombre: pendiente.nombre, whatsapp: '0412 999 88 77' } });
    const cambio = await pedir('PUT', '/negocio/zona', pendiente.token, { ciudad: 'Valencia', ...VALENCIA, radioKm: 120 });
    expect(cambio.cuerpo.zona.radioKm).toBe(120);
    expect((await pedir('GET', '/proveedor/solicitudes', p.token)).estado).toBe(403);
  });
});
