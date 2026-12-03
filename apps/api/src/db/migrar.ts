/** Aplica las migraciones pendientes: `npm run db:migrate -w @clinic/api`. */
import { aplicarMigraciones } from './migraciones';
import { cargarEntorno } from '../config';

const { databaseUrl } = cargarEntorno();

aplicarMigraciones(databaseUrl)
  .then(() => {
    console.log('Migraciones aplicadas.');
  })
  .catch((error: unknown) => {
    console.error('Error al aplicar las migraciones:', error);
    process.exitCode = 1;
  });
