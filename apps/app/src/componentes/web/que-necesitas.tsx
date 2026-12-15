import { router } from 'expo-router';
import { Ambulance, ArrowRight, FlaskConical, HandHeart, Home, type LucideIcon, Pill, Stethoscope, Syringe } from 'lucide-react-native';
import { colores, fuentes, lavados, tonoSombra } from '@/tema/tokens';

type Area = {
  icono: LucideIcon;
  titulo: string;
  texto: string;
  lavado: number;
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
    lavado: 0,
    destino: '/buscar?area=consulta',
  },
  {
    icono: HandHeart,
    titulo: 'Terapias',
    texto: 'Fisioterapia, terapia ocupacional y psicología.',
    lavado: 1,
    destino: '/buscar?area=terapias',
    sello: 'También a domicilio',
  },
  {
    icono: Syringe,
    titulo: 'Enfermería',
    texto: 'Curas, inyecciones y cuidados.',
    lavado: 4,
    destino: '/buscar?area=enfermeria',
    sello: 'A domicilio',
  },
  {
    icono: FlaskConical,
    titulo: 'Diagnóstico',
    texto: 'Laboratorios, rayos X y ecografías.',
    lavado: 2,
    destino: '/buscar?ver=laboratorios',
    sello: 'Rayos X también a domicilio',
  },
  {
    icono: Pill,
    titulo: 'Farmacias',
    texto: 'Dirección, horario y cómo llegar.',
    lavado: 3,
    destino: '/buscar?ver=farmacias',
  },
  {
    icono: Ambulance,
    titulo: 'Traslados',
    texto: 'Ambulancias para traslados.',
    lavado: 0,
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
            <span className="qn-icono" style={{ background: lavados[a.lavado] }} aria-hidden>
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
          <button key={a.titulo} type="button" className="qn-tarjeta" onClick={() => router.push(a.destino as never)}>
            {contenido}
          </button>
        ) : (
          <div key={a.titulo} className="qn-tarjeta qn-inactiva" aria-label={`${a.titulo}: próximamente`}>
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
  display: flex; align-items: flex-start; gap: 16px; padding: 20px; text-align: left; min-height: 112px;
  border-radius: 24px; border: 1px solid ${colores.linea}; background: ${colores.superficie}; cursor: pointer;
  transition: border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease;
}
.qn-tarjeta:not(.qn-inactiva):hover { border-color: ${colores.lineaFuerte}; transform: translateY(-2px); box-shadow: 0 14px 30px -20px rgba(${tonoSombra}, 0.35); }
.qn-tarjeta:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.qn-inactiva { cursor: default; background: ${colores.superficie2}; }
.qn-inactiva .qn-icono { opacity: 0.6; }
.qn-icono { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; flex-shrink: 0; }
.qn-texto { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
.qn-titulo { font-family: ${fuentes.semi}; font-size: 18px; color: ${colores.tinta}; }
.qn-desc { font-family: ${fuentes.media}; font-size: 14px; line-height: 20px; color: ${colores.tenue}; }
.qn-sello {
  align-self: flex-start; margin-top: 6px; display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 10px; border-radius: 999px; background: ${colores.aguaSuave}; color: ${colores.aguaTexto};
  font-family: ${fuentes.semi}; font-size: 12px;
}
.qn-pronto { background: ${colores.linea}; color: ${colores.tinta2}; }
.qn-flecha { align-self: center; color: ${colores.tenue}; transition: transform 160ms ease, color 160ms ease; }
.qn-tarjeta:hover .qn-flecha { color: ${colores.tinta}; transform: translateX(3px); }
@media (prefers-reduced-motion: reduce) {
  .qn-tarjeta, .qn-flecha { transition: none; }
  .qn-tarjeta:not(.qn-inactiva):hover, .qn-tarjeta:hover .qn-flecha { transform: none; }
}
`;
