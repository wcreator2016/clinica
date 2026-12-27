import { Link } from 'expo-router';
import { Texto } from '@/componentes/base';
import { colores, fuentes } from '@/tema/tokens';

/** Aviso breve al crear la cuenta: qué se acepta y, para el paciente, para qué se usan sus datos. */
export function AvisoLegalCuenta({ paciente = true }: { paciente?: boolean }) {
  const enlace = { fontFamily: fuentes.semi, textDecorationLine: 'underline', color: colores.tinta } as const;
  return (
    <Texto variante="cuerpoSm" color={colores.tinta2}>
      Al crear tu cuenta aceptas los{' '}
      <Link href="/terminos" style={enlace}>
        Términos y condiciones
      </Link>{' '}
      y la{' '}
      <Link href="/privacidad" style={enlace}>
        Política de privacidad
      </Link>
      .
      {paciente
        ? ' Tu cédula, tu teléfono y el motivo de tu consulta se usan solo para gestionar tus citas y los ve el profesional que elijas.'
        : null}
    </Texto>
  );
}
