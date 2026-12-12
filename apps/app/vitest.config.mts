import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Pruebas de la lógica pura de la app (sin React Native ni Expo): `npm test -w @clinic/app`.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
