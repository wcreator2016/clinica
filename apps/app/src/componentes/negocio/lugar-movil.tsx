import { useState } from 'react';
import { View } from 'react-native';
import { type CuentaNegocio, ErrorApi, pedir } from '@/api/cliente';
import { Boton, Campo, Tarjeta, Texto } from '@/componentes/base';
import { ElegirLugar, type Punto } from '@/componentes/elegir-lugar';
import { Fichas, TextoError } from '@/componentes/formularios';
import { rifValido } from '@/componentes/paso';
import { RADIOS_PROVEEDOR } from '@/datos/negocio';
import { colores, espacios } from '@/tema/tokens';

type Props = { token: string; cuenta: CuentaNegocio; onCuenta: (c: CuentaNegocio) => void };

/** Dónde queda una farmacia o un laboratorio, o la zona que cubre un proveedor. */
export function LugarNegocioMovil({ token, cuenta: c, onCuenta }: Props) {
  const proveedor = c.tipo === 'traslados' || c.tipo === 'tecnica';
  const f = c.ficha;
  const actual: Punto | null = proveedor ? (c.zona ? { lat: c.zona.lat, lng: c.zona.lng } : null) : f.lat !== null && f.lng !== null ? { lat: f.lat, lng: f.lng } : null;
  const [editando, setEditando] = useState(false);
  const [direccion, setDireccion] = useState(f.direccion ?? '');
  const [ciudad, setCiudad] = useState((proveedor ? c.zona?.ciudad : f.ciudad) ?? '');
  const [radioKm, setRadio] = useState(c.zona?.radioKm ?? 50);
  const [punto, setPunto] = useState<Punto | null>(actual);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (!proveedor && direccion.trim().length < 5) return setError('Escribe la dirección.');
    if (ciudad.trim().length < 2) return setError('Escribe la ciudad.');
    if (!punto) return setError('Marca el lugar en el mapa.');
    setGuardando(true);
    setError(null);
    try {
      onCuenta(
        await pedir<CuentaNegocio>(proveedor ? '/negocio/zona' : '/negocio/ubicacion', {
          metodo: 'PUT',
          token,
          cuerpo: proveedor
            ? { ciudad: ciudad.trim(), ...punto, radioKm }
            : { direccion: direccion.trim(), ciudad: ciudad.trim(), estadoRegion: f.estadoRegion ?? undefined, ...punto },
        }),
      );
      setEditando(false);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };
  const cancelar = () => {
    setEditando(false);
    setError(null);
    setDireccion(f.direccion ?? '');
    setCiudad((proveedor ? c.zona?.ciudad : f.ciudad) ?? '');
    setRadio(c.zona?.radioKm ?? 50);
    setPunto(actual);
  };

  return (
    <View style={{ gap: espacios.sm, marginTop: espacios.sm }}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {proveedor ? 'Hasta dónde llegas' : 'Dónde queda'}
      </Texto>
      <Tarjeta style={{ gap: espacios.md }}>
        {editando ? (
          <>
            {proveedor ? null : <Campo etiqueta="Dirección" value={direccion} maxLength={300} onChangeText={setDireccion} />}
            <Campo etiqueta={proveedor ? 'Ciudad desde la que sales' : 'Ciudad'} value={ciudad} maxLength={80} onChangeText={setCiudad} />
            {proveedor ? <Fichas etiqueta="Llegas hasta" opciones={RADIOS_PROVEEDOR} elegida={radioKm} onElegir={setRadio} /> : null}
            <ElegirLugar valor={punto} onCambiar={setPunto} ciudad={ciudad} radioKm={proveedor ? radioKm : undefined} que={proveedor ? 'el lugar de donde sales' : 'tu negocio'} />
            <TextoError>{error}</TextoError>
            <View style={{ gap: espacios.sm }}>
              <Boton titulo="Guardar" compacto cargando={guardando} onPress={() => void guardar()} />
              <Boton titulo="Cancelar" compacto variante="secundario" onPress={cancelar} />
            </View>
          </>
        ) : (
          <>
            <Texto variante="cuerpo">
              {proveedor
                ? c.zona
                  ? `Sales de ${c.zona.ciudad} y llegas hasta ${c.zona.radioKm} km.`
                  : 'Aún no has marcado tu zona.'
                : f.direccion
                  ? `${f.direccion}${f.ciudad && !f.direccion.includes(f.ciudad) ? `, ${f.ciudad}` : ''}`
                  : 'Aún no has marcado el lugar.'}
            </Texto>
            <Boton titulo="Cambiar" etiquetaAccesible={proveedor ? 'Cambiar tu zona' : 'Cambiar dónde queda'} variante="secundario" compacto onPress={() => setEditando(true)} />
          </>
        )}
      </Tarjeta>
    </View>
  );
}

/** Corregir el RIF mientras el negocio no esté aprobado. */
export function CorregirRif({ token, cuenta, onCuenta }: Props) {
  const [rif, setRif] = useState(cuenta.rif);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const guardar = async () => {
    if (!rifValido(rif)) return setError('Escribe el RIF completo, por ejemplo J-12345678-9.');
    setGuardando(true);
    setError(null);
    try {
      onCuenta(await pedir<CuentaNegocio>('/negocio/rif', { metodo: 'PUT', token, cuerpo: { rif } }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar el RIF.');
    } finally {
      setGuardando(false);
    }
  };
  return (
    <View style={{ gap: espacios.sm }}>
      <Campo etiqueta="RIF" value={rif} maxLength={16} autoCapitalize="characters" autoCorrect={false} onChangeText={setRif} />
      <TextoError>{error}</TextoError>
      <Boton titulo="Guardar el RIF" variante="secundario" compacto cargando={guardando} desactivado={rif.trim() === cuenta.rif} onPress={() => void guardar()} />
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        Al corregirlo, volvemos a revisar tu negocio.
      </Texto>
    </View>
  );
}
