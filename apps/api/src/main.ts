import { crearApp } from './app';
import { cargarEntorno } from './config';

async function arrancar() {
  const entorno = cargarEntorno();
  const app = await crearApp(entorno.databaseUrl);
  await app.listen(entorno.puerto, '0.0.0.0');
  console.log(`API de Clinic escuchando en http://localhost:${entorno.puerto}`);
}

void arrancar();
