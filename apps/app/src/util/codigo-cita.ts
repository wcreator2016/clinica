/** Código corto de una cita, para decirlo en voz alta: «#SN-4F2A». Sale de su identificador; no sirve para buscarla. */
export const codigoCita = (id: string) => `#SN-${id.replace(/-/g, '').slice(0, 4).toUpperCase()}`;
