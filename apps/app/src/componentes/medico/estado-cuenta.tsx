import { BadgeCheck, Circle, CircleAlert, CircleCheck, Hourglass, MessagesSquare, ShieldOff } from 'lucide-react-native';
import { type ReactNode, useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { type CuentaProfesional, ErrorApi, pedir } from '@/api/cliente';
import { Boton, Campo, Tarjeta, Texto } from '@/componentes/base';
import { SubirDocumentoMovil } from '@/componentes/subir-documento';
import { EQUIPO_ID } from '@/datos/mensajes';
import { fechaCorta, pasosCuenta } from '@/datos/registro-profesional';
import { colores, espacios, fuentes, radios } from '@/tema/tokens';

const hoyCaracas = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());
const escribirEquipo = () => router.push({ pathname: '/conversacion/[id]', params: { id: EQUIPO_ID } });

/**
 * Estado de la cuenta del profesional en la app (como `componentes/web/estado-cuenta.tsx`): en revisión
 * con lo que falta, rechazada con el motivo y cómo corregirla, suspendida, o aprobada en prueba.
 * `siempre`: en el Perfil se muestra también con la cuenta al día.
 */
export function EstadoCuentaMovil({ token, siempre = false }: { token: string; siempre?: boolean }) {
  const [cuenta, setCuenta] = useState<CuentaProfesional | null>(null);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      pedir<CuentaProfesional>('/medico/cuenta', { token }).then(
        (c) => vigente && setCuenta(c),
        () => undefined, // Si falla, la pantalla sigue funcionando: el aviso no es imprescindible.
      );
      return () => {
        vigente = false;
      };
    }, [token]),
  );

  if (!cuenta) return null;
  const c = cuenta;
  const hoy = hoyCaracas();

  if (c.estado === 'aprobado') {
    const pagada = c.pagadoHasta && c.pagadoHasta >= hoy;
    if (c.visible && c.pruebaHasta && c.pruebaHasta >= hoy && !pagada) {
      return (
        <Franja icono={BadgeCheck} tono="agua">
          Tu ficha ya está publicada. Prueba gratis hasta el {fechaCorta(c.pruebaHasta)}.
        </Franja>
      );
    }
    if (!c.visible) {
      return (
        <Franja icono={CircleAlert} tono="alerta">
          Tu suscripción no está vigente: tu ficha no aparece en el directorio. Escríbenos para renovarla.
        </Franja>
      );
    }
    return siempre ? (
      <Franja icono={BadgeCheck} tono="agua">
        Tu cuenta está aprobada y tu ficha publicada{c.pagadoHasta ? `, pagada hasta el ${fechaCorta(c.pagadoHasta)}` : ''}.
      </Franja>
    ) : null;
  }

  if (c.estado === 'suspendido') {
    return (
      <Tarjeta style={{ gap: espacios.sm, borderWidth: 1, borderColor: colores.error }}>
        <Cabeza icono={ShieldOff} titulo="Tu cuenta está suspendida" />
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          Tu ficha no aparece en el directorio y no recibes citas nuevas. Las que ya tenías reservadas se mantienen.
        </Texto>
        {c.motivo ? <Texto variante="cuerpoSm">Motivo: {c.motivo}</Texto> : null}
        <Boton titulo="Escribir al equipo de Sanu" icono={MessagesSquare} variante="secundario" onPress={escribirEquipo} />
      </Tarjeta>
    );
  }

  const rechazado = c.estado === 'rechazado';
  return (
    <Tarjeta style={{ gap: espacios.sm, borderWidth: 1, borderColor: rechazado ? colores.error : colores.aguaBorde }}>
      <Cabeza
        icono={rechazado ? CircleAlert : Hourglass}
        titulo={rechazado ? 'Necesitamos revisar tu registro' : c.documento ? 'Tu registro está en revisión' : 'Completa tu registro'}
      />
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        {rechazado
          ? 'No pudimos aprobar tu registro tal como está. Corrige lo que te indicamos y lo revisaremos de nuevo.'
          : c.documento
            ? 'Te avisaremos en tu bandeja en cuanto lo revisemos. Tu ficha aún no aparece en el directorio.'
            : 'Sube la foto de tu carnet o de tu título para que el equipo de Sanu pueda verificar tu número de registro.'}
      </Texto>
      {rechazado && c.motivo ? <Texto variante="cuerpoSm">Motivo: {c.motivo}</Texto> : null}

      <View style={{ gap: 6 }}>
        {pasosCuenta(c).map((p) => (
          <View key={p.clave} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            {p.hecho ? (
              <CircleCheck size={18} color={colores.aguaTexto} strokeWidth={2.4} />
            ) : (
              <Circle size={18} color={colores.lineaFuerte} strokeWidth={2.4} />
            )}
            <Texto variante="cuerpoSm" color={p.hecho ? colores.tinta : colores.tinta2} style={{ flex: 1 }}>
              {p.texto}
              {!p.hecho && p.clave === 'consultorios' ? ' (desde la web, por el mapa)' : !p.hecho && p.clave === 'horarios' ? ' (en Horarios)' : ''}
            </Texto>
          </View>
        ))}
      </View>

      {!c.documento || rechazado ? <SubirDocumentoMovil token={token} yaSubido={c.documento} onSubido={setCuenta} /> : null}
      {rechazado ? <CorregirRegistro token={token} cuenta={c} onGuardado={setCuenta} /> : null}
    </Tarjeta>
  );
}

function Cabeza({ icono: Icono, titulo }: { icono: typeof Hourglass; titulo: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colores.superficie2, alignItems: 'center', justifyContent: 'center' }}>
        <Icono size={19} color={colores.tinta} strokeWidth={2} />
      </View>
      <Texto variante="encabezado" accessibilityRole="header" style={{ flex: 1, fontSize: 17 }}>
        {titulo}
      </Texto>
    </View>
  );
}

function Franja({ icono: Icono, tono, children }: { icono: typeof Hourglass; tono: 'agua' | 'alerta'; children: ReactNode }) {
  return (
    <View
      accessibilityRole="summary"
      style={{
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        padding: 12,
        borderRadius: radios.md,
        borderWidth: 1,
        backgroundColor: tono === 'agua' ? colores.aguaSuave : colores.superficie,
        borderColor: tono === 'agua' ? colores.aguaBorde : colores.error,
      }}>
      <Icono size={18} color={colores.tinta} strokeWidth={2.2} />
      <Texto variante="cuerpoSm" style={{ flex: 1, fontFamily: fuentes.media }}>
        {children}
      </Texto>
    </View>
  );
}

function CorregirRegistro({ token, cuenta, onGuardado }: { token: string; cuenta: CuentaProfesional; onGuardado: (c: CuentaProfesional) => void }) {
  const [cedula, setCedula] = useState(cuenta.cedula ?? '');
  const [matricula, setMatricula] = useState(cuenta.matricula ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      onGuardado(await pedir<CuentaProfesional>('/medico/verificacion', { metodo: 'PUT', token, cuerpo: { cedula, matricula } }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <View style={{ gap: espacios.sm, marginTop: espacios.xs }}>
      <Campo etiqueta="Cédula" value={cedula} onChangeText={setCedula} maxLength={14} autoCapitalize="characters" />
      <Campo etiqueta="Número de registro" value={matricula} onChangeText={setMatricula} maxLength={40} autoCapitalize="characters" />
      <Boton titulo={guardando ? 'Enviando…' : 'Corregir y enviar a revisión'} variante="secundario" cargando={guardando} onPress={() => void guardar()} />
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
    </View>
  );
}
