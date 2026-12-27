import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Ambulance, BadgeCheck, CircleCheck, Hospital, Microscope, Pill, ScanLine, Wrench } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { type CuentaNegocio, ErrorApi, type TipoNegocio } from '@/api/cliente';
import { AvisoLegalCuenta } from '@/componentes/aviso-legal';
import { Aviso, Boton, Campo, Cargando, Pantalla, Texto } from '@/componentes/base';
import { OpcionGrande, Volver } from '@/componentes/cristal';
import { ElegirLugar, type Punto } from '@/componentes/elegir-lugar';
import { Casilla, Fichas } from '@/componentes/formularios';
import { Paso, rifValido, telefonoValido } from '@/componentes/paso';
import { SubirDocumentoMovil } from '@/componentes/subir-documento';
import { RADIOS_PROVEEDOR } from '@/datos/negocio';
import { DIAS_PRUEBA } from '@/datos/registro-profesional';
import { useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';
import { useAtras } from '@/util/atras';

const TIPOS: { tipo: TipoNegocio; titulo: string; detalle: string; icono: typeof Pill }[] = [
  { tipo: 'clinica', titulo: 'Clínica', detalle: 'O centro médico', icono: Hospital },
  { tipo: 'farmacia', titulo: 'Farmacia', detalle: 'Con su lugar en el mapa', icono: Pill },
  { tipo: 'laboratorio', titulo: 'Laboratorio', detalle: 'Exámenes de sangre y otros', icono: Microscope },
  { tipo: 'imagen', titulo: 'Centro de imagen', detalle: 'Rayos X, ecografías, resonancias', icono: ScanLine },
  { tipo: 'traslados', titulo: 'Traslados', detalle: 'Ambulancias y paramédicos', icono: Ambulance },
  { tipo: 'tecnica', titulo: 'Servicio técnico', detalle: 'Reparación de equipos médicos', icono: Wrench },
];

type Etapa = 'tipo' | 'negocio' | 'lugar' | 'persona';

/** Registrar un negocio desde el teléfono, una cosa a la vez: qué es, sus datos, dónde está y la cuenta. */
export default function RegistroNegocio() {
  const params = useLocalSearchParams<{ tipo?: string }>();
  const { cargando, token, usuario, cerrar, registrarNegocio } = useSesion();
  const inicial = TIPOS.find((t) => t.tipo === params.tipo)?.tipo ?? null;
  const [tipo, setTipo] = useState<TipoNegocio | null>(inicial);
  const [etapa, setEtapa] = useState<Etapa>(inicial ? 'negocio' : 'tipo');
  const [fase, setFase] = useState<'datos' | 'documento' | 'listo'>('datos');
  const [documento, setDocumento] = useState(false);
  // La sesión llega antes que el cambio de fase: que no redirija a mitad.
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acepta, setAcepta] = useState(false);
  const [punto, setPunto] = useState<Punto | null>(null);
  const [radioKm, setRadio] = useState(50);
  const [d, setD] = useState({ negocio: '', rif: '', telefonoNegocio: '', horario: '', descripcion: '', direccion: '', ciudad: '', nombre: '', correo: '', telefono: '', clave: '' });
  const cambiar = (campo: keyof typeof d) => (texto: string) => {
    setD((x) => ({ ...x, [campo]: texto }));
    setError(null);
  };

  const proveedor = tipo === 'traslados' || tipo === 'tecnica';
  // Una clínica marca sus sedes después, en Mi negocio.
  const etapas: Etapa[] = tipo === 'clinica' ? ['tipo', 'negocio', 'persona'] : ['tipo', 'negocio', 'lugar', 'persona'];
  const n = etapas.indexOf(etapa);
  const ir = (e: Etapa) => {
    setEtapa(e);
    setError(null);
  };
  const atras = useCallback(() => {
    if (creando || fase === 'documento') return true;
    if (fase === 'listo') {
      router.replace('/perfil');
      return true;
    }
    setError(null);
    if (n > 0) {
      setEtapa(etapas[n - 1]);
      return true;
    }
    return false;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `etapas` solo depende del tipo.
  }, [creando, fase, n, tipo]);
  useAtras(atras);
  const volver = () => {
    if (!atras()) {
      if (router.canGoBack()) router.back();
      else router.replace('/entrar');
    }
  };

  const aMiNegocio = () => {
    router.replace('/perfil');
    router.push('/negocio');
  };

  if (cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  if (token && usuario?.rol === 'negocio' && fase === 'datos' && !creando) return <Redirect href="/negocio" />;
  if (token && usuario && usuario.rol !== 'negocio' && !creando) {
    return (
      <Pantalla>
        <Volver />
        <Aviso
          icono={BadgeCheck}
          titulo="Ya tienes una sesión abierta"
          texto={`Estás dentro como ${usuario.nombre}. La cuenta del negocio es aparte: cierra esta sesión para crearla con otro correo.`}
          accion={<Boton titulo="Cerrar sesión" variante="secundario" onPress={() => void cerrar()} />}
        />
      </Pantalla>
    );
  }

  if (fase === 'documento' && token) {
    return (
      <Pantalla>
        <Texto variante="titulo" accessibilityRole="header">
          Ya tienes tu cuenta
        </Texto>
        <Texto variante="cuerpo" color={colores.tinta2}>
          {proveedor ? 'Falta una foto del RIF o de tu credencial, para comprobar que eres tú.' : 'Falta una foto del RIF o del permiso sanitario, para comprobar que es tu negocio.'}
        </Texto>
        <SubirDocumentoMovil<CuentaNegocio>
          token={token}
          ruta="/negocio/documento"
          pista="Que se lean el nombre y el número. Solo la ve el equipo de Sanu."
          yaSubido={documento}
          onSubido={() => setDocumento(true)}
        />
        <Boton titulo={documento ? 'Seguir' : 'Lo haré después'} variante={documento ? 'primario' : 'secundario'} onPress={documento ? () => setFase('listo') : aMiNegocio} />
      </Pantalla>
    );
  }
  if (fase === 'listo') {
    return (
      <Pantalla>
        <CircleCheck size={64} color={colores.aguaTexto} strokeWidth={2} />
        <Texto variante="titulo" accessibilityRole="header">
          Estamos revisando tu negocio
        </Texto>
        <Texto variante="cuerpo" color={colores.tinta2}>
          Tarda uno o dos días hábiles. Te avisaremos en la app, y empiezas con {DIAS_PRUEBA} días gratis.
        </Texto>
        <Boton titulo={tipo === 'clinica' ? 'Añadir mis sedes' : 'Ir a mi negocio'} onPress={aMiNegocio} />
      </Pantalla>
    );
  }

  if (etapa === 'tipo' || !tipo) {
    return (
      <Paso numero={1} de={4} titulo="¿Qué negocio tienes?" onVolver={volver}>
        {TIPOS.map((t) => (
          <OpcionGrande
            key={t.tipo}
            titulo={t.titulo}
            detalle={t.detalle}
            icono={t.icono}
            elegida={t.tipo === tipo}
            onPress={() => {
              setTipo(t.tipo);
              ir('negocio');
            }}
          />
        ))}
      </Paso>
    );
  }
  const comun = { numero: n + 1, de: etapas.length, onVolver: volver, error };

  if (etapa === 'negocio') {
    const seguir = () => {
      if (d.negocio.trim().length < 2) return setError('Escribe el nombre.');
      if (!rifValido(d.rif)) return setError('Escribe el RIF completo, por ejemplo J-12345678-9.');
      if (d.telefonoNegocio.trim() && !telefonoValido(d.telefonoNegocio)) return setError('Revisa el teléfono.');
      ir(etapas[n + 1]);
    };
    return (
      <Paso {...comun} titulo={proveedor ? 'Tu servicio' : 'Tu negocio'} onSeguir={seguir}>
        <Campo etiqueta="Nombre" placeholder="Como aparecerá en Sanu" value={d.negocio} maxLength={120} onChangeText={cambiar('negocio')} />
        <Campo etiqueta="RIF" placeholder="J-12345678-9" value={d.rif} maxLength={16} autoCapitalize="characters" autoCorrect={false} onChangeText={cambiar('rif')} />
        <Campo etiqueta="Teléfono (opcional)" placeholder="0241 555 12 34" keyboardType="phone-pad" value={d.telefonoNegocio} maxLength={20} onChangeText={cambiar('telefonoNegocio')} />
        {proveedor ? (
          <Campo
            etiqueta="Qué ofreces (opcional)"
            placeholder={tipo === 'traslados' ? 'Ambulancias, camilla, silla de ruedas…' : 'Qué equipos reparas…'}
            value={d.descripcion}
            maxLength={600}
            multiline
            textAlignVertical="top"
            style={{ minHeight: 110, paddingTop: 14 }}
            onChangeText={cambiar('descripcion')}
          />
        ) : tipo !== 'clinica' ? (
          <Campo etiqueta="Horario (opcional)" placeholder="Lunes a sábado, de 8:00 a 20:00" value={d.horario} maxLength={200} onChangeText={cambiar('horario')} />
        ) : null}
      </Paso>
    );
  }

  if (etapa === 'lugar') {
    const seguir = () => {
      if (!proveedor && d.direccion.trim().length < 5) return setError('Escribe la dirección.');
      if (d.ciudad.trim().length < 2) return setError('Escribe la ciudad.');
      if (!punto) return setError(proveedor ? 'Marca en el mapa desde dónde sales.' : 'Marca en el mapa dónde queda.');
      ir('persona');
    };
    return (
      <Paso {...comun} titulo={proveedor ? '¿Hasta dónde llegas?' : '¿Dónde queda?'} onSeguir={seguir}>
        {proveedor ? null : <Campo etiqueta="Dirección" placeholder="Calle, edificio, local" value={d.direccion} maxLength={300} onChangeText={cambiar('direccion')} />}
        <Campo etiqueta={proveedor ? 'Ciudad desde la que sales' : 'Ciudad'} placeholder="Caracas" value={d.ciudad} maxLength={80} onChangeText={cambiar('ciudad')} />
        {proveedor ? <Fichas etiqueta="Llegas hasta" opciones={RADIOS_PROVEEDOR} elegida={radioKm} onElegir={setRadio} /> : null}
        <ElegirLugar
          valor={punto}
          onCambiar={(p) => {
            setPunto(p);
            setError(null);
          }}
          ciudad={d.ciudad}
          radioKm={proveedor ? radioKm : undefined}
          que={proveedor ? 'el lugar de donde sales' : 'tu negocio'}
        />
      </Paso>
    );
  }

  const crear = async () => {
    if (d.nombre.trim().length < 2) return setError('Escribe tu nombre.');
    if (!/^\S+@\S+\.\S+$/.test(d.correo.trim())) return setError('Escribe un correo válido.');
    if (!telefonoValido(d.telefono)) return setError('Escribe tu teléfono.');
    if (d.clave.length < 8) return setError('La contraseña necesita al menos 8 letras o números.');
    if (!acepta) return setError('Marca la casilla para confirmar que los datos son ciertos.');
    setCreando(true);
    setError(null);
    try {
      await registrarNegocio({
        nombre: d.nombre.trim(),
        correo: d.correo.trim(),
        telefono: d.telefono.trim(),
        clave: d.clave,
        negocio: {
          tipo,
          nombre: d.negocio.trim(),
          rif: d.rif.trim(),
          telefono: d.telefonoNegocio.trim() || undefined,
          horario: !proveedor && tipo !== 'clinica' ? d.horario.trim() || undefined : undefined,
          descripcion: proveedor ? d.descripcion.trim() || undefined : undefined,
        },
        ubicacion: !proveedor && tipo !== 'clinica' && punto ? { direccion: d.direccion.trim(), ciudad: d.ciudad.trim(), ...punto } : undefined,
        zona: proveedor && punto ? { ciudad: d.ciudad.trim(), ...punto, radioKm } : undefined,
      });
      setFase('documento');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos crear la cuenta. Inténtalo de nuevo.');
    } finally {
      setCreando(false);
    }
  };
  return (
    <Paso {...comun} titulo="Tu cuenta" texto="Con estos datos vas a entrar en Sanu." boton="Crear la cuenta" ocupado={creando} onSeguir={() => void crear()}>
      <Campo etiqueta="Tu nombre y apellido" value={d.nombre} maxLength={120} autoComplete="name" onChangeText={cambiar('nombre')} />
      <Campo etiqueta="Correo" value={d.correo} maxLength={200} keyboardType="email-address" autoComplete="email" autoCapitalize="none" autoCorrect={false} onChangeText={cambiar('correo')} />
      <Campo etiqueta="Tu teléfono" placeholder="0414 123 45 67" value={d.telefono} maxLength={20} keyboardType="phone-pad" autoComplete="tel" onChangeText={cambiar('telefono')} />
      <Campo etiqueta="Contraseña" value={d.clave} secureTextEntry autoComplete="new-password" ayuda="Al menos 8 letras o números." onChangeText={cambiar('clave')} />
      <Casilla
        marcada={acepta}
        onCambiar={(v) => {
          setAcepta(v);
          setError(null);
        }}>
        {proveedor
          ? 'Los datos son ciertos y acepto que Sanu verifique el RIF y mi credencial.'
          : 'Represento a este negocio, los datos son ciertos y acepto que Sanu verifique el RIF.'}
      </Casilla>
      <AvisoLegalCuenta paciente={false} />
    </Paso>
  );
}
