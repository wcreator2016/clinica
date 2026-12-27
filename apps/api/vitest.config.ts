import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // Las pruebas comparten la base de datos de pruebas: una detrás de otra.
    fileParallelism: false,
    // La tarea de vencimientos no corre sola en las pruebas: se llama a mano cuando hace falta.
    env: { CITAS_VENCIMIENTOS_SEGUNDOS: '0', CORREOS_SEGUNDOS: '0', TELEFONO_SEGUNDOS: '0', TASA_BCV_SEGUNDOS: '0', MOSTRAR_DATOS_PRUEBA: '1' },
  },
  // SWC emite los metadatos de los decoradores que necesita la inyección de NestJS.
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
