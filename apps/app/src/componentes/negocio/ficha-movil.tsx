import { Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { type CuentaNegocio, ErrorApi, pedir } from '@/api/cliente';
import { Boton, Campo, Tarjeta, Texto } from '@/componentes/base';
import { colores, espacios, fuentes } from '@/tema/tokens';

const esProveedor = (c: CuentaNegocio) => c.tipo === 'traslados' || c.tipo === 'tecnica';
/** Un texto vacío no se manda: la API lo guarda como «sin dato». */
const oVacio = (t: string) => t.trim() || undefined;

/** La ficha del negocio en el teléfono: nombre, descripción, teléfonos y, en farmacias y laboratorios, el horario. */
export function FichaNegocioMovil({ token, cuenta: c, onCuenta }: { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void }) {
  const inicial = () => ({
    nombre: c.ficha.nombre,
    descripcion: c.ficha.descripcion ?? '',
    telefono: c.ficha.telefono ?? '',
    whatsapp: c.ficha.whatsapp ?? '',
    horario: c.ficha.horario ?? '',
  });
  const [datos, setDatos] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const [estado, setEstado] = useState<{ error?: string; ok?: boolean }>({});
  const nombreFijo = c.estado === 'aprobado' || c.estado === 'suspendido';
  const esClinica = c.tipo === 'clinica';
  const conHorario = !esClinica && !esProveedor(c);
  const cambiar = (campo: keyof ReturnType<typeof inicial>) => (texto: string) => {
    setDatos((d) => ({ ...d, [campo]: texto }));
    setEstado({});
  };

  const guardar = async () => {
    if (!datos.nombre.trim()) return setEstado({ error: 'Escribe el nombre del negocio.' });
    setGuardando(true);
    setEstado({});
    try {
      onCuenta(
        await pedir<CuentaNegocio>('/negocio/ficha', {
          metodo: 'PUT',
          token,
          cuerpo: {
            nombre: datos.nombre.trim(),
            descripcion: oVacio(datos.descripcion),
            telefono: oVacio(datos.telefono),
            whatsapp: oVacio(datos.whatsapp),
            horario: conHorario ? oVacio(datos.horario) : undefined,
          },
        }),
      );
      setEstado({ ok: true });
    } catch (e) {
      setEstado({ error: e instanceof ErrorApi ? e.message : 'No pudimos guardar la ficha.' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Tarjeta style={{ gap: espacios.md }}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pencil size={17} color={colores.tinta} strokeWidth={2.2} />
          <Texto variante="encabezado" accessibilityRole="header" style={{ fontSize: 17 }}>
            Tu ficha
          </Texto>
        </View>
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          {esProveedor(c)
            ? 'Es lo que ve quien pide un servicio junto a tu presupuesto. Tu teléfono solo lo recibe quien te elige.'
            : 'Es lo que ven los pacientes en el directorio y en el mapa.'}
        </Texto>
      </View>
      <Campo
        etiqueta="Nombre"
        value={datos.nombre}
        maxLength={120}
        editable={!nombreFijo}
        onChangeText={cambiar('nombre')}
        ayuda={nombreFijo ? 'Ya fue verificado. Si necesitas cambiarlo, escríbenos.' : undefined}
        style={nombreFijo ? { color: colores.tenue } : undefined}
      />
      <Campo
        etiqueta="Descripción"
        value={datos.descripcion}
        maxLength={600}
        multiline
        textAlignVertical="top"
        style={{ minHeight: 96 }}
        placeholder={
          esClinica
            ? 'Especialidades, servicios, estacionamiento…'
            : c.tipo === 'traslados'
              ? 'Unidades, tipo de soporte, si llevas silla de ruedas o camilla…'
              : c.tipo === 'tecnica'
                ? 'Qué equipos atiendes y qué servicios haces…'
                : 'Servicios, delivery, seguros que aceptan…'
        }
        onChangeText={cambiar('descripcion')}
      />
      <Campo etiqueta="Teléfono" value={datos.telefono} keyboardType="phone-pad" placeholder="0241 555 12 34" onChangeText={cambiar('telefono')} />
      <Campo etiqueta="WhatsApp" value={datos.whatsapp} keyboardType="phone-pad" placeholder="0414 123 45 67" onChangeText={cambiar('whatsapp')} />
      {conHorario ? (
        <Campo etiqueta="Horario" value={datos.horario} maxLength={200} placeholder="Lunes a sábado, de 8:00 a 20:00" onChangeText={cambiar('horario')} />
      ) : null}
      {estado.error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {estado.error}
        </Texto>
      ) : estado.ok ? (
        <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }} accessibilityLiveRegion="polite">
          Ficha guardada.
        </Texto>
      ) : null}
      <Boton titulo="Guardar la ficha" cargando={guardando} onPress={() => void guardar()} />
    </Tarjeta>
  );
}
