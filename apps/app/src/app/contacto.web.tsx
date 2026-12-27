import { useState } from 'react';
import { FormularioContacto, motivos } from '@/componentes/web/asistente/asistente';
import type { MotivoContacto } from '@/componentes/web/asistente/guion';
import { PaginaTexto } from '@/componentes/web/pagina-legal';
import { useSesion } from '@/sesion/sesion';

/** Contacto (web): el mismo formulario del asistente, que llega al equipo. */
export default function Contacto() {
  const { token, usuario } = useSesion();
  const [motivo, setMotivo] = useState<MotivoContacto>('general');
  return (
    <PaginaTexto
      titulo="Contacto"
      entradilla="Escríbenos y te responde una persona del equipo de Sanu. Si es una emergencia médica, no esperes: llama a los servicios de emergencia.">
      <div className="le-motivos" role="group" aria-label="Sobre qué nos escribes">
        {(Object.keys(motivos) as MotivoContacto[]).map((m) => (
          <button key={m} type="button" className="le-motivo" aria-pressed={m === motivo} onClick={() => setMotivo(m)}>
            {motivos[m]}
          </button>
        ))}
      </div>
      {/* La clave rellena el nombre cuando llega la sesión. */}
      <FormularioContacto key={usuario?.id ?? 'sin-cuenta'} motivo={motivo} nombreInicial={usuario?.nombre ?? ''} token={token} />
    </PaginaTexto>
  );
}
