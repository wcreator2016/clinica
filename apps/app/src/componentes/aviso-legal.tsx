import { Link } from 'expo-router';
import { colores, ES_APP, fuentes } from '@/tema/tokens';

/** Enlace a la política de privacidad al crear la cuenta. Sin explicaciones: así lo pidió el dueño. */
export function AvisoLegalCuenta() {
  return (
    <Link
      href="/privacidad"
      style={{ fontFamily: fuentes.semi, fontSize: ES_APP ? 18 : 14, textDecorationLine: 'underline', color: colores.tinta, textAlign: 'center', paddingVertical: ES_APP ? 12 : 4 }}>
      Política de privacidad
    </Link>
  );
}
