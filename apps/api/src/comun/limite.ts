/**
 * Límite sencillo de peticiones por clave (p. ej. la IP), en memoria.
 * Suficiente para una sola instancia de la API; con varias habría que llevarlo a la base de datos.
 */
export class LimitePeticiones {
  private readonly marcas = new Map<string, number[]>();

  constructor(
    private readonly maximo: number,
    private readonly ventanaMs: number,
  ) {}

  /** Cuenta un intento y dice si entra en el límite. */
  permitir(clave: string, ahora = Date.now()): boolean {
    const recientes = (this.marcas.get(clave) ?? []).filter((t) => ahora - t < this.ventanaMs);
    if (recientes.length >= this.maximo) {
      this.marcas.set(clave, recientes);
      return false;
    }
    recientes.push(ahora);
    this.marcas.set(clave, recientes);
    if (this.marcas.size > 10_000) this.limpiar(ahora);
    return true;
  }

  private limpiar(ahora: number): void {
    for (const [clave, tiempos] of this.marcas) {
      if (tiempos.every((t) => ahora - t >= this.ventanaMs)) this.marcas.delete(clave);
    }
  }
}
