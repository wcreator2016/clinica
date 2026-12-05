import { CircleCheck, Send } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ErrorApi, pedir } from '@/api/cliente';
import { Boton, Campo, Texto } from '@/componentes/base';
import { colores, espacios } from '@/tema/tokens';
import type { AreaProfesional } from './contenido';

type Errores = Partial<Record<'nombre' | 'correo' | 'ciudad' | 'campo', string>>;

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Solicitud de información de un profesional o establecimiento. Llega al equipo por el mismo
 * canal que el asistente (`POST /contacto`, motivo «profesional»); los datos propios del área
 * van dentro del mensaje.
 */
export function FormularioSolicitud({ area }: { area: AreaProfesional }) {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [campo, setCampo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const validar = (): Errores => {
    const e: Errores = {};
    if (nombre.trim().length < 2) e.nombre = 'Escribe tu nombre.';
    if (!CORREO.test(correo.trim())) e.correo = 'Escribe un correo válido.';
    if (ciudad.trim().length < 2) e.ciudad = 'Escribe tu ciudad.';
    if (campo.trim().length < 2) e.campo = `Escribe ${area.campo.etiqueta.toLowerCase()}.`;
    return e;
  };

  const enviar = async () => {
    const e = validar();
    setErrores(e);
    setError(null);
    if (Object.keys(e).length > 0) return;
    setEnviando(true);
    const lineas = [
      `Solicitud de información · ${area.nombre}`,
      `${area.campo.etiqueta}: ${campo.trim()}`,
      `Ciudad: ${ciudad.trim()}`,
      telefono.trim() ? `Teléfono: ${telefono.trim()}` : null,
      mensaje.trim() ? `\n${mensaje.trim()}` : null,
    ].filter(Boolean);
    try {
      await pedir('/contacto', {
        metodo: 'POST',
        cuerpo: {
          motivo: 'profesional',
          nombre: nombre.trim(),
          correo: correo.trim(),
          mensaje: lineas.join('\n').slice(0, 2000),
        },
      });
      setEnviado(true);
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No pudimos enviar tu solicitud. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <View style={{ gap: espacios.sm, alignItems: 'flex-start' }} accessibilityLiveRegion="polite">
        <CircleCheck size={36} color="#1D6B3A" strokeWidth={2} />
        <Texto variante="titulo">Recibimos tu solicitud</Texto>
        <Texto variante="cuerpo" color={colores.tinta2}>
          Te escribiremos a {correo.trim()} con los siguientes pasos y los precios.
        </Texto>
      </View>
    );
  }

  return (
    <View style={{ gap: espacios.md }}>
      <Campo
        etiqueta="Tu nombre"
        value={nombre}
        onChangeText={setNombre}
        autoComplete="name"
        maxLength={80}
        error={errores.nombre}
      />
      <Campo
        etiqueta="Correo"
        value={correo}
        onChangeText={setCorreo}
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        maxLength={120}
        error={errores.correo}
      />
      <Campo
        etiqueta="Teléfono (opcional)"
        value={telefono}
        onChangeText={setTelefono}
        autoComplete="tel"
        keyboardType="phone-pad"
        maxLength={30}
      />
      <Campo
        etiqueta={area.campo.etiqueta}
        placeholder={area.campo.ejemplo}
        value={campo}
        onChangeText={setCampo}
        maxLength={120}
        error={errores.campo}
      />
      <Campo
        etiqueta="Ciudad"
        placeholder="Por ejemplo: Maracaibo"
        value={ciudad}
        onChangeText={setCiudad}
        maxLength={80}
        error={errores.ciudad}
      />
      <Campo
        etiqueta="Mensaje (opcional)"
        placeholder="Cuéntanos lo que quieras saber"
        value={mensaje}
        onChangeText={setMensaje}
        multiline
        maxLength={1500}
        style={{ minHeight: 110, paddingTop: 14, textAlignVertical: 'top' }}
      />
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : null}
      <Boton titulo="Enviar solicitud" icono={Send} cargando={enviando} onPress={() => void enviar()} />
      <Texto variante="cuerpoSm" color={colores.tenue}>
        Usamos estos datos solo para responderte.
      </Texto>
    </View>
  );
}
