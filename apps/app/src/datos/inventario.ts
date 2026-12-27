import { useDatos } from './usar-datos';

/** Qué filtros tienen hoy algún resultado. */
interface Inventario {
  domicilio: boolean;
  /** Técnicos radiólogos con equipo portátil. */
  rayosDomicilio: boolean;
  /** Centros de rayos X y ecografía. */
  imagen: boolean;
}

const NADA: Inventario = { domicilio: false, rayosDomicilio: false, imagen: false };

/** Mientras no se sepa, esos filtros no se enseñan: mejor eso que un botón que no lleva a nada. */
export const useInventario = (): Inventario => useDatos<Inventario>('/inventario').datos ?? NADA;
