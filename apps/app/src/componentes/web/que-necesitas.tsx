import { router } from 'expo-router';
import { Ambulance, ArrowRight, FlaskConical, HandHeart, Home, type LucideIcon, Pill, Stethoscope, Syringe } from 'lucide-react-native';
import { colores, fuentes, sombrasWeb, tonoSombra } from '@/tema/tokens';

type Area = {
  icono: LucideIcon;
  titulo: string;
  texto: string;
  /** Color del icono y del resplandor, el mismo juego que las tarjetas de la portada. */
  brillo: string;
  /** Dónde lleva en el buscador; sin destino, la tarjeta es «Próximamente». */
  destino: string | null;
  sello?: string;
};

/** Las áreas de la propuesta v3, cada una al buscador ya filtrado. */
const areas: Area[] = [
  {
    icono: Stethoscope,
    titulo: 'Consultas',
    texto: 'Medicina y odontología.',
    brillo: '#8EC5FF',
    destino: '/buscar?area=consulta',
  },
  {
    icono: HandHeart,
    titulo: 'Terapias',
    texto: 'Fisioterapia, terapia ocupacional y psicología.',
    brillo: '#7FD8D6',
    destino: '/buscar?area=terapias',
    sello: 'También a domicilio',
  },
  {
    icono: Syringe,
    titulo: 'Enfermería',
    texto: 'Curas, inyecciones y cuidados.',
    brillo: '#FF9E8A',
    destino: '/buscar?area=enfermeria',
    sello: 'A domicilio',
  },
  {
    icono: FlaskConical,
    titulo: 'Diagnóstico',
    texto: 'Laboratorios, rayos X y ecografías.',
    brillo: '#FFB86B',
    destino: '/buscar?ver=laboratorios',
    sello: 'Rayos X también a domicilio',
  },
  {
    icono: Pill,
    titulo: 'Farmacias',
    texto: 'Dirección, horario y cómo llegar.',
    brillo: '#6FD3A0',
    destino: '/buscar?ver=farmacias',
  },
  {
    icono: Ambulance,
    titulo: 'Traslados',
    texto: 'Ambulancias para traslados.',
    brillo: '#B9A2FF',
    destino: null,
    sello: 'Próximamente',
  },
];

/**
 * «¿Qué necesitas?» (solo web): las áreas de salud de Sanu, cada una abre el buscador ya filtrado.
 * El banner muestra lugares con ruta; aquí está todo, también lo que viene a tu casa.
 */
export function QueNecesitas({ columnas }: { columnas: number }) {
  return (
    <div className="qn" style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}>
      <style>{CSS}</style>
      {areas.map((a) => {
        const Icono = a.icono;
        const contenido = (
          <>
            <span className="qn-icono" aria-hidden>
              <Icono size={24} color={colores.tinta} strokeWidth={2} />
            </span>
            <span className="qn-texto">
              <span className="qn-titulo">{a.titulo}</span>
              <span className="qn-desc">{a.texto}</span>
              {a.sello ? (
                <span className={a.destino ? 'qn-sello' : 'qn-sello qn-pronto'}>
                  {a.destino ? <Home size={13} color="currentColor" strokeWidth={2.4} /> : null}
                  {a.sello}
                </span>
              ) : null}
            </span>
            {a.destino ? (
              <span className="qn-flecha" aria-hidden>
                <ArrowRight size={18} color="currentColor" strokeWidth={2.2} />
              </span>
            ) : null}
          </>
        );
        return a.destino ? (
          <button
            key={a.titulo}
            type="button"
            className="qn-tarjeta"
            style={{ ['--brillo' as string]: a.brillo }}
            onClick={() => router.push(a.destino as never)}>
            {contenido}
          </button>
        ) : (
          <div
            key={a.titulo}
            className="qn-tarjeta qn-inactiva"
            style={{ ['--brillo' as string]: a.brillo }}
            aria-label={`${a.titulo}: próximamente`}>
            {contenido}
          </div>
        );
      })}
    </div>
  );
}

const CSS = `
.qn { display: grid; gap: 16px; }
.qn-tarjeta {
  position: relative; display: flex; align-items: flex-start; gap: 16px; padding: 20px; text-align: left; min-height: 112px;
  border-radius: 24px; border: 1px solid ${colores.linea}; background: ${colores.superficie}; cursor: pointer; font: inherit;
  box-shadow: ${sombrasWeb.tarjeta};
  transition: border-color 200ms ease, box-shadow 250ms ease, transform 250ms cubic-bezier(0.22, 1, 0.36, 1);
}
.qn-tarjeta:not(.qn-inactiva):hover {
  transform: translateY(-4px); border-color: color-mix(in srgb, var(--brillo) 70%, ${colores.linea});
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--brillo) 18%, transparent), 0 24px 40px -24px var(--brillo);
}
.qn-tarjeta:not(.qn-inactiva):active { transform: scale(0.98); }
.qn-tarjeta:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.qn-inactiva { cursor: default; background: ${colores.superficie2}; box-shadow: none; }
.qn-inactiva .qn-icono { opacity: 0.6; box-shadow: none; }
.qn-icono {
  width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; flex-shrink: 0;
  background: linear-gradient(145deg, #FFFFFF, var(--brillo));
  box-shadow: 0 12px 26px -10px var(--brillo), inset 0 -3px 0 rgba(${tonoSombra}, 0.12);
  transition: transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.qn-tarjeta:not(.qn-inactiva):hover .qn-icono { transform: rotate(-6deg) scale(1.06); }
.qn-texto { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
.qn-titulo { font-family: ${fuentes.semi}; font-size: 18px; color: ${colores.tinta}; }
.qn-desc { font-family: ${fuentes.media}; font-size: 14px; line-height: 20px; color: ${colores.tenue}; }
.qn-sello {
  align-self: flex-start; margin-top: 6px; display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 10px; border-radius: 999px; background: ${colores.aguaSuave}; color: ${colores.aguaTexto};
  font-family: ${fuentes.semi}; font-size: 12px;
}
.qn-pronto { background: ${colores.linea}; color: ${colores.tinta2}; }
.qn-flecha {
  align-self: center; width: 34px; height: 34px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center;
  color: ${colores.aguaTexto}; background: ${colores.aguaSuave};
  transition: transform 250ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms ease, background-color 200ms ease, box-shadow 200ms ease;
}
.qn-tarjeta:hover .qn-flecha { color: ${colores.sobreAgua}; background: ${colores.relleno}; box-shadow: ${sombrasWeb.brillo}; transform: translateX(3px); }
@media (prefers-reduced-motion: reduce) {
  .qn-tarjeta, .qn-flecha, .qn-icono { transition: none; }
  .qn-tarjeta:not(.qn-inactiva):hover, .qn-tarjeta:hover .qn-flecha, .qn-tarjeta:not(.qn-inactiva):hover .qn-icono { transform: none; }
}
`;
