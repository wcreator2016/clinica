import { router, useLocalSearchParams } from 'expo-router';
import { Ambulance, CircleAlert, CircleHelp, FlaskConical, HeartPulse, PersonStanding, ScanLine, Accessibility, ShieldPlus, Smile, Sparkles, Wrench } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ErrorApi, type LineaServicio, pedir, type SolicitudDetalle } from '@/api/cliente';
import { Nota } from '@/componentes/app';
import { Campo } from '@/componentes/base';
import { OpcionGrande } from '@/componentes/cristal';
import { ElegirLugar, type Punto } from '@/componentes/elegir-lugar';
import { Casilla, SelectorDia, SelectorHora } from '@/componentes/formularios';
import { Paso, telefonoValido } from '@/componentes/paso';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { hoyCaracas, sumarDias } from '@/datos/horarios';
import { CATEGORIAS } from '@/datos/servicios';
import { useAtras } from '@/util/atras';

/** Pedir un traslado o un técnico, una pregunta a la vez. */
export default function NuevaSolicitud() {
  const { linea } = useLocalSearchParams<{ linea?: string }>();
  const cual: LineaServicio = linea === 'tecnica' ? 'tecnica' : 'traslados';
  return <RequiereSesion titulo={cual === 'traslados' ? 'Pedir un traslado' : 'Pedir un técnico'}>{(token) => <Pasos token={token} linea={cual} />}</RequiereSesion>;
}

/** Las opciones con palabras sencillas; lo que no esté aquí sale con su nombre de siempre. */
const OPCIONES: Record<string, { titulo?: string; detalle?: string; icono: typeof Wrench }> = {
  ambulancia_basica: { detalle: 'La persona está estable', icono: Ambulance },
  ambulancia_avanzada: { titulo: 'Ambulancia con médico y equipos', detalle: 'Necesita cuidados en el camino', icono: HeartPulse },
  silla_ruedas: { titulo: 'Va en silla de ruedas', icono: Accessibility },
  acompanado: { titulo: 'Camina, pero necesita compañía', icono: PersonStanding },
  imagen: { detalle: 'Rayos X, ecógrafos', icono: ScanLine },
  monitoreo: { icono: HeartPulse },
  esterilizacion: { icono: Sparkles },
  laboratorio: { icono: FlaskConical },
  odontologia: { icono: Smile },
  rehabilitacion: { detalle: 'Camas clínicas, sillas de ruedas', icono: ShieldPlus },
  otro: { icono: CircleHelp },
};

type Etapa = 'que' | 'lugar' | 'destino' | 'cuando' | 'detalles';
const ETAPAS: Record<LineaServicio, Etapa[]> = {
  traslados: ['que', 'lugar', 'destino', 'cuando', 'detalles'],
  tecnica: ['que', 'lugar', 'cuando', 'detalles'],
};
interface Lugar {
  direccion: string;
  ciudad: string;
  punto: Punto | null;
}
const VACIO: Lugar = { direccion: '', ciudad: '', punto: null };
const faltaLugar = (l: Lugar) =>
  l.direccion.trim().length < 5 ? 'Escribe la dirección.' : l.ciudad.trim().length < 2 ? 'Escribe la ciudad.' : !l.punto ? 'Marca el lugar en el mapa.' : null;
const deLugar = (l: Lugar) => ({ direccion: l.direccion.trim(), ciudad: l.ciudad.trim(), ...l.punto! });

function Pasos({ token, linea }: { token: string; linea: LineaServicio }) {
  const traslado = linea === 'traslados';
  const etapas = ETAPAS[linea];
  const [n, setN] = useState(0);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [lugar, setLugar] = useState(VACIO);
  const [destino, setDestino] = useState(VACIO);
  const [idaYVuelta, setIdaYVuelta] = useState(false);
  const hoy = hoyCaracas();
  const [conFecha, setConFecha] = useState(traslado);
  const [dia, setDia] = useState(sumarDias(hoy, 1));
  const [hora, setHora] = useState('09:00');
  const [descripcion, setDescripcion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const ir = (i: number) => {
    setN(i);
    setError(null);
  };
  const atras = useCallback(() => {
    if (enviando) return true;
    if (n === 0) return false;
    setN(n - 1);
    setError(null);
    return true;
  }, [enviando, n]);
  useAtras(atras);
  const comun = {
    numero: n + 1,
    de: etapas.length,
    error,
    onVolver: () => {
      if (atras()) return;
      if (router.canGoBack()) router.back();
      else router.replace('/servicios');
    },
  };
  const fechaDeseada = `${dia}T${hora}:00-04:00`;

  switch (etapas[n]) {
    case 'que':
      return (
        <Paso {...comun} titulo={traslado ? '¿Cómo va la persona?' : '¿Qué hay que reparar?'}>
          {Object.entries(CATEGORIAS[linea]).map(([clave, nombre]) => (
            <OpcionGrande
              key={clave}
              titulo={OPCIONES[clave]?.titulo ?? nombre}
              detalle={OPCIONES[clave]?.detalle}
              icono={OPCIONES[clave]?.icono}
              elegida={clave === categoria}
              onPress={() => {
                setCategoria(clave);
                ir(1);
              }}
            />
          ))}
          {traslado ? (
            <Nota icono={CircleAlert} alerta>
              ¿Es una emergencia? Llama al 911.
            </Nota>
          ) : null}
        </Paso>
      );
    case 'lugar':
      return (
        <Paso
          {...comun}
          titulo={traslado ? '¿Dónde la recogen?' : '¿Dónde está el equipo?'}
          onSeguir={() => {
            const falta = faltaLugar(lugar);
            if (falta) setError(falta);
            else ir(n + 1);
          }}>
          <CamposLugar valor={lugar} que={traslado ? 'el lugar de recogida' : 'el lugar'} onCambiar={(l) => (setLugar(l), setError(null))} />
        </Paso>
      );
    case 'destino':
      return (
        <Paso
          {...comun}
          titulo="¿A dónde la llevan?"
          onSeguir={() => {
            const falta = faltaLugar(destino);
            if (falta) setError(falta);
            else ir(n + 1);
          }}>
          <CamposLugar valor={destino} que="el destino" onCambiar={(l) => (setDestino(l), setError(null))} />
          <Casilla marcada={idaYVuelta} onCambiar={setIdaYVuelta}>
            También necesita volver
          </Casilla>
        </Paso>
      );
    case 'cuando':
      return (
        <Paso
          {...comun}
          titulo="¿Qué día y a qué hora?"
          onSeguir={() => {
            if (conFecha && Date.parse(fechaDeseada) < Date.now() + 30 * 60_000) setError('Elige una hora al menos media hora más tarde.');
            else ir(n + 1);
          }}>
          {traslado ? null : (
            <Casilla marcada={!conFecha} onCambiar={(v) => (setConFecha(!v), setError(null))}>
              Me da igual, cuando puedan
            </Casilla>
          )}
          {conFecha ? (
            <>
              <SelectorDia etiqueta="Día" valor={dia} desde={hoy} hasta={sumarDias(hoy, 89)} onCambio={(v) => (setDia(v), setError(null))} />
              <SelectorHora etiqueta="Hora" valor={hora} onCambio={(v) => (setHora(v), setError(null))} />
            </>
          ) : null}
        </Paso>
      );
    default: {
      const enviar = async () => {
        if (descripcion.trim().length < 10) return setError('Cuéntales un poco más.');
        if (!telefonoValido(telefono)) return setError('Escribe un teléfono para que te llamen.');
        setEnviando(true);
        setError(null);
        try {
          const s = await pedir<SolicitudDetalle>('/servicios/solicitudes', {
            metodo: 'POST',
            token,
            cuerpo: {
              linea,
              categoria,
              descripcion: descripcion.trim(),
              lugar: deLugar(lugar),
              destino: traslado ? deLugar(destino) : undefined,
              idaYVuelta: traslado && idaYVuelta,
              fechaDeseada: conFecha ? fechaDeseada : undefined,
              telefono: telefono.trim(),
            },
          });
          router.replace({ pathname: '/servicios/[id]', params: { id: s.id, nueva: '1' } });
        } catch (e) {
          setError(e instanceof ErrorApi ? e.message : 'No pudimos enviarlo. Inténtalo de nuevo.');
          setEnviando(false);
        }
      };
      return (
        <Paso
          {...comun}
          titulo="Lo último"
          texto="Tu dirección exacta y tu teléfono solo los verá quien tú elijas."
          boton="Pedir precios"
          ocupado={enviando}
          onSeguir={() => void enviar()}>
          <Campo
            etiqueta={traslado ? 'Cuéntanos del paciente' : 'Qué le pasa al equipo'}
            placeholder={traslado ? 'Edad, si lleva oxígeno, si hay escaleras…' : 'Marca, modelo y qué falla'}
            value={descripcion}
            maxLength={1000}
            multiline
            textAlignVertical="top"
            style={{ minHeight: 140, paddingTop: 14 }}
            onChangeText={(t) => (setDescripcion(t), setError(null))}
          />
          <Campo etiqueta="Teléfono para llamarte" placeholder="0414 123 45 67" keyboardType="phone-pad" autoComplete="tel" value={telefono} maxLength={20} onChangeText={(t) => (setTelefono(t), setError(null))} />
        </Paso>
      );
    }
  }
}

function CamposLugar({ valor, que, onCambiar }: { valor: Lugar; que: string; onCambiar: (l: Lugar) => void }) {
  return (
    <>
      <Campo etiqueta="Ciudad" placeholder="Caracas" value={valor.ciudad} maxLength={80} onChangeText={(ciudad) => onCambiar({ ...valor, ciudad })} />
      <Campo etiqueta="Dirección" placeholder="Calle, edificio, piso" value={valor.direccion} maxLength={300} onChangeText={(direccion) => onCambiar({ ...valor, direccion })} />
      <ElegirLugar valor={valor.punto} ciudad={valor.ciudad} que={que} onCambiar={(punto) => onCambiar({ ...valor, punto })} />
    </>
  );
}
