/** La web tiene sus propias paletas: el aspecto claro u oscuro es solo de la app. */
export type Aspecto = 'cristal' | 'noche';
export const aspectoGuardado = (): Aspecto => 'cristal';
export async function elegirAspecto() {}
