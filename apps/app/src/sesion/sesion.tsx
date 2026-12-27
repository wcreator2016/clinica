import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ErrorApi, escucharSesionVencida, pedir, usarTokenDePrueba, type Usuario } from '@/api/cliente';
import { almacen } from './almacen';

interface ContextoSesion {
  cargando: boolean;
  token: string | null;
  usuario: Usuario | null;
  iniciar: (correo: string, clave: string) => Promise<void>;
  registrar: (datos: { nombre: string; correo: string; clave: string; telefono?: string; cedula?: string }) => Promise<void>;
  /** Alta de profesional (Sanu Pro): la cuenta queda pendiente de revisión, pero ya con sesión. */
  registrarProfesional: (datos: DatosRegistroProfesional) => Promise<void>;
  /** Alta de un negocio (Sanu Clínica, Farma o Lab): queda pendiente de revisión, ya con sesión. */
  registrarNegocio: (datos: DatosRegistroNegocio) => Promise<void>;
  /** Google: `id_token`; Facebook: token de acceso. Crea la cuenta si es la primera vez. */
  accesoExterno: (proveedor: 'google' | 'facebook', token: string) => Promise<void>;
  /** Elige la contraseña con un enlace de un solo uso y entra. */
  fijarClave: (enlace: string, clave: string) => Promise<void>;
  cerrar: () => Promise<void>;
  /** Tras editar el perfil: que el nombre nuevo se vea en toda la app sin volver a entrar. */
  actualizarUsuario: (cambios: Partial<Pick<Usuario, 'nombre'>>) => void;
}

export interface DatosRegistroNegocio {
  nombre: string;
  correo: string;
  telefono: string;
  clave: string;
  negocio: {
    tipo: 'clinica' | 'farmacia' | 'laboratorio' | 'imagen' | 'traslados' | 'tecnica';
    nombre: string;
    rif: string;
    telefono?: string;
    horario?: string;
    descripcion?: string;
  };
  ubicacion?: { direccion: string; ciudad: string; lat: number; lng: number };
  /** Solo proveedores de Traslados y Técnica: desde dónde salen y hasta dónde llegan. */
  zona?: { ciudad: string; lat: number; lng: number; radioKm: number };
}

export interface DatosRegistroProfesional {
  nombre: string;
  correo: string;
  telefono: string;
  clave: string;
  cedula: string;
  profesion: string;
  titulo: string;
  matricula: string;
}

const Contexto = createContext<ContextoSesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const guardado = await almacen.leer();
        if (guardado) {
          const yo = await pedir<Usuario>('/auth/yo', { token: guardado });
          usarTokenDePrueba(yo.esPrueba ? guardado : null);
          setToken(guardado);
          setUsuario(yo);
        }
      } catch (error) {
        // Sesión caducada: se olvida. Sin conexión: se conserva para reintentar.
        if (error instanceof ErrorApi && error.estado === 401) await almacen.borrar();
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  // Si la API rechaza el token en cualquier pantalla, la sesión se olvida y cada pantalla privada invita a
  // entrar de nuevo, en vez de mostrar «No pudimos cargar…» con un botón de reintentar que nunca funcionará.
  useEffect(
    () =>
      escucharSesionVencida((rechazado) => {
        void almacen.leer().then((guardado) => {
          if (guardado === rechazado) void almacen.borrar();
        });
        setToken((actual) => (actual === rechazado ? null : actual));
        setUsuario((actual) => (token === rechazado ? null : actual));
      }),
    [token],
  );

  const guardar = useCallback(async (respuesta: { token: string; usuario: Usuario }) => {
    await almacen.guardar(respuesta.token);
    usarTokenDePrueba(respuesta.usuario.esPrueba ? respuesta.token : null);
    setToken(respuesta.token);
    setUsuario(respuesta.usuario);
  }, []);

  const valor = useMemo<ContextoSesion>(
    () => ({
      cargando,
      token,
      usuario,
      iniciar: async (correo, clave) =>
        guardar(await pedir('/auth/sesion', { metodo: 'POST', cuerpo: { correo, clave } })),
      registrar: async (datos) => guardar(await pedir('/auth/registro', { metodo: 'POST', cuerpo: datos })),
      registrarProfesional: async (datos) => guardar(await pedir('/auth/registro-profesional', { metodo: 'POST', cuerpo: datos })),
      registrarNegocio: async (datos) => guardar(await pedir('/auth/registro-negocio', { metodo: 'POST', cuerpo: datos })),
      accesoExterno: async (proveedor, tokenProveedor) =>
        guardar(
          await pedir(`/auth/${proveedor}`, {
            metodo: 'POST',
            cuerpo: proveedor === 'google' ? { idToken: tokenProveedor } : { accessToken: tokenProveedor },
          }),
        ),
      fijarClave: async (enlace, clave) => guardar(await pedir('/auth/clave', { metodo: 'POST', cuerpo: { token: enlace, clave } })),
      cerrar: async () => {
        if (token) await pedir('/auth/sesion', { metodo: 'DELETE', token }).catch(() => undefined);
        await almacen.borrar();
        usarTokenDePrueba(null);
        setToken(null);
        setUsuario(null);
      },
      actualizarUsuario: (cambios) => setUsuario((u) => (u ? { ...u, ...cambios } : u)),
    }),
    [cargando, token, usuario, guardar],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): ContextoSesion {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSesion fuera de ProveedorSesion');
  return valor;
}
