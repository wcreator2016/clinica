import type { PoolClient } from 'pg';

/**
 * Si el paciente no indicó su ciudad, toma la del lugar donde reserva: casi siempre es donde vive.
 * Solo si encaja con el estado que haya dado. Sirve para mostrarle primero lo cercano y para que le
 * lleguen los avisos del equipo de Sanu a su ciudad; puede cambiarla en su perfil.
 */
export async function completarCiudadPaciente(c: PoolClient, pacienteId: string, medicoConsultorioId: string): Promise<void> {
  await c.query(
    `update paciente p set ciudad = trim(co.ciudad), estado_region = coalesce(p.estado_region, co.estado_region)
       from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
      where p.usuario_id = $1 and mc.id = $2
        and nullif(trim(p.ciudad), '') is null and nullif(trim(co.ciudad), '') is not null
        and (p.estado_region is null or co.estado_region is null or lower(p.estado_region) = lower(co.estado_region))`,
    [pacienteId, medicoConsultorioId],
  );
}
