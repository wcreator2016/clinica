import { useEffect, useRef, useState } from 'react';
import { lavados } from '@/tema/tokens';

/**
 * Tono intenso de cada lavado, en el mismo orden que `lavados` de Océano (azul, verde, ámbar, violeta,
 * coral). Un icono en ese tono sobre su pastel tiene un contraste de al menos 4:1.
 */
const TONOS = ['#1F66C2', '#1D7A50', '#9A5C06', '#6447C0', '#BE3E2B'] as const;

/** Versión viva y luminosa de cada color, para destacar sobre el bloque oscuro (líneas, etiquetas). */
const VIVOS = ['#8EC5FF', '#6FD3A0', '#FFC266', '#B9A2FF', '#FF9D8C'] as const;

/** Pastel, tono intenso y versión viva del elemento `i` de una lista: cada uno con su color, en bucle. */
export const colorDe = (i: number) => ({
  fondo: lavados[i % lavados.length],
  tono: TONOS[i % TONOS.length],
  vivo: VIVOS[i % VIVOS.length],
});

export const movimientoReducido = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * Avisa cuando el bloque llega a la pantalla (una sola vez) y, `duracionMs` después, cuando terminó su
 * entrada, para quitar los retrasos escalonados. Con movimiento reducido, todo queda hecho desde el inicio.
 */
export function useAlEntrar<T extends HTMLElement>(duracionMs: number) {
  const [reducido] = useState(movimientoReducido);
  const [visible, setVisible] = useState(reducido);
  const [entrado, setEntrado] = useState(reducido);
  const ref = useRef<T>(null);

  useEffect(() => {
    if (visible) return;
    if (!ref.current || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observador = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          observador.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observador.observe(ref.current);
    return () => observador.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || entrado) return;
    const t = setTimeout(() => setEntrado(true), duracionMs);
    return () => clearTimeout(t);
  }, [visible, entrado, duracionMs]);

  /** Retraso de una transición mientras dura la entrada; después, ninguno. */
  const retraso = (ms: number) => (visible && !entrado ? `${ms}ms` : '0ms');

  return { ref, reducido, visible, retraso };
}
