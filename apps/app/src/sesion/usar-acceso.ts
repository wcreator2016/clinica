import { useState } from 'react';
import { ErrorApi } from '@/api/cliente';
import { useSesion } from './sesion';
import { useFacebook } from './social/facebook';
import { useGoogle } from './social/google';

export type ModoAcceso = 'iniciar' | 'crear';

/** Crear cuenta o entrar, con correo, Google o Facebook. Lo usan igual la web y la app; cada una pone su pantalla. */
export function useAcceso(modoInicial: ModoAcceso, onListo: () => void) {
  const { iniciar, registrar, accesoExterno } = useSesion();
  const google = useGoogle();
  const facebook = useFacebook();
  const [conProveedor, setConProveedor] = useState<'google' | 'facebook' | null>(null);
  const [modo, setModo] = useState<ModoAcceso>(modoInicial);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [cedula, setCedula] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async () => {
    setEnviando(true);
    setError(null);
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
  const ocupado = enviando || conProveedor !== null;
  const enviarSiLibre = () => {
    if (!ocupado) void enviar();
  };
  const cambiarModo = (m: ModoAcceso) => {
    setModo(m);
    setError(null);
  };
  // Solo se ofrecen los proveedores configurados. En desarrollo salen siempre, para poder ver el diseño.
  const proveedores = (['google', 'facebook'] as const).filter((p) => __DEV__ || (p === 'google' ? google : facebook).disponible);

  return {
    modo, cambiarModo, nombre, setNombre, correo, setCorreo, telefono, setTelefono, cedula, setCedula, clave, setClave,
    enviando, conProveedor, ocupado, error, enviar: enviarSiLibre, entrarCon, proveedores,
  };
}
