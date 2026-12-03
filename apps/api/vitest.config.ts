import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // Las pruebas comparten la base de datos de pruebas: una detrás de otra.
    fileParallelism: false,
  },
  // SWC emite los metadatos de los decoradores que necesita la inyección de NestJS.
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
