import { useState } from 'react';
import { ErrorApi } from '@/api/cliente';
import { type CampoAcceso, primeraFalta } from '@/datos/validar';
import { useSesion } from './sesion';
import { useFacebook } from './social/facebook';
import { useGoogle } from './social/google';

export type ModoAcceso = 'iniciar' | 'crear';

/** Crear cuenta o entrar, con correo, Google o Facebook. Lo usan igual la web y la app; cada una pone su pantalla. */
export function useAcceso(modoInicial: ModoAcceso, onListo: () => void, inicial: { nombre?: string; correo?: string } = {}) {
  const { iniciar, registrar, accesoExterno } = useSesion();
  const google = useGoogle();
  const facebook = useFacebook();
  const [conProveedor, setConProveedor] = useState<'google' | 'facebook' | null>(null);
  const [modo, setModo] = useState<ModoAcceso>(modoInicial);
  const [nombre, setNombre] = useState(inicial.nombre ?? '');
  const [correo, setCorreo] = useState(inicial.correo ?? '');
  const [telefono, setTelefono] = useState('');
  const [cedula, setCedula] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Veces que no se pudo seguir: la app sacude lo que hay que corregir. */
  const [intento, setIntento] = useState(0);
  const [falta, setFalta] = useState<ReturnType<typeof primeraFalta>>(null);

  const enviar = async () => {
    setError(null);
    const f = primeraFalta(modo === 'crear' ? { nombre, correo, clave } : { correo, clave }, modo === 'crear');
    setFalta(f);
    if (f) return setIntento((n) => n + 1);
    setEnviando(true);
    try {
      if (modo === 'iniciar') {
        await iniciar(correo.trim(), clave);
      } else {
        await registrar({
          nombre: nombre.trim(),
          correo: correo.trim(),
          clave,
          telefono: telefono.trim() || undefined,
          cedula: cedula.trim() || undefined,
        });
      }
      onListo();
    } catch (e) {
      setIntento((n) => n + 1);
      setError(e instanceof ErrorApi ? e.message : 'No pudimos completar la operación.');
    } finally {
      setEnviando(false);
    }
  };

  const entrarCon = async (proveedor: 'google' | 'facebook') => {
    const acceso = proveedor === 'google' ? google : facebook;
    const nombreProveedor = proveedor === 'google' ? 'Google' : 'Facebook';
    setError(null);
    if (!acceso.disponible) {
      setError(`El acceso con ${nombreProveedor} todavía no está disponible. Usa tu correo por ahora.`);
      return;
    }
    setConProveedor(proveedor);
    try {
      const token = await acceso.iniciar();
      if (!token) return; // La persona cerró la ventana: no es un error.
      await accesoExterno(proveedor, token);
      onListo();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : `No pudimos entrar con ${nombreProveedor}. Inténtalo de nuevo.`);
    } finally {
      setConProveedor(null);
    }
  };
  /** Lo que falta en un campo. Se va en cuanto se corrige, sin esperar a enviar otra vez. */
  const faltaEn = (c: CampoAcceso) =>
    falta?.campo === c ? primeraFalta({ [c]: { nombre, correo, telefono, clave }[c] }, modo === 'crear')?.mensaje : undefined;
  const ocupado = enviando || conProveedor !== null;
  const enviarSiLibre = () => {
    if (!ocupado) void enviar();
  };
  const cambiarModo = (m: ModoAcceso) => {
    setModo(m);
    setError(null);
    setFalta(null);
  };
  // Solo se ofrecen los proveedores configurados. En desarrollo salen siempre, para poder ver el diseño.
  const proveedores = (['google', 'facebook'] as const).filter((p) => __DEV__ || (p === 'google' ? google : facebook).disponible);

  return {
    modo, cambiarModo, nombre, setNombre, correo, setCorreo, telefono, setTelefono, cedula, setCedula, clave, setClave,
    enviando, conProveedor, ocupado, error, intento, faltaEn, enviar: enviarSiLibre, entrarCon, proveedores,
  };
}
