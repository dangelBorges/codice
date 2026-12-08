import { useEffect, useRef, useState } from 'react';

/**
 * Monitor de scroll en vivo (diagnóstico del "temblor" en WebViews Android).
 * Muestrea cada 100 ms y muestra: posición de scroll, amplitud de oscilación
 * en los últimos 5 s, viewport visual y alto del documento. Si la amplitud
 * es >0 sin tocar la pantalla, el scroll sí se está moviendo (y no es un
 * artefacto del compositor).
 */
export function ScrollDiag() {
  const [, force] = useState(0);
  const ref = useRef({ min: Infinity, max: -Infinity, t0: Date.now() });

  useEffect(() => {
    const t = setInterval(() => {
      const y = window.scrollY;
      const s = ref.current;
      s.min = Math.min(s.min, y);
      s.max = Math.max(s.max, y);
      // ventana deslizante de 5 s: reinicia el rango periódicamente
      if (Date.now() - s.t0 > 5000) { s.min = y; s.max = y; s.t0 = Date.now(); }
      force((n) => n + 1);
    }, 100);
    return () => clearInterval(t);
  }, []);

  const s = ref.current;
  const amp = s.max === -Infinity ? 0 : Math.round((s.max - s.min) * 10) / 10;
  const vv = window.visualViewport;

  return (
    <div
      style={{
        position: 'fixed', left: 8, bottom: 70, zIndex: 9999,
        background: 'rgba(0,0,0,0.85)', color: '#00D9F5',
        fontFamily: 'monospace', fontSize: 11, lineHeight: 1.5,
        padding: '6px 8px', borderRadius: 4, pointerEvents: 'none',
        border: '1px solid rgba(0,217,245,0.4)',
      }}
    >
      <div>scrollY: {Math.round(window.scrollY * 10) / 10}</div>
      <div style={{ color: amp > 1 ? '#F2B84B' : '#7CFC00' }}>
        amplitud 5s: {amp}px {amp > 1 ? '¡OSCILA!' : 'estable'}
      </div>
      <div>viewport: {vv ? `${Math.round(vv.offsetTop)},${Math.round(vv.height)}` : 'n/a'}</div>
      <div>doc alto: {document.documentElement.scrollHeight}</div>
    </div>
  );
}
