import { useEffect, useRef } from 'react';

/*
 * Escenario WebP con parallax hand-rolled (scroll + puntero).
 * La imagen va a escala 1.12 para que el desplazamiento no
 * descubra los bordes; el scrim garantiza la legibilidad.
 * Sin efecto cuando prefers-reduced-motion está activo.
 */
export function SceneBackdrop({ src, opacity = 0.5 }: { src: string; opacity?: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    /* En pantallas pequeñas no se engancha el parallax: la capa de la lección
       cubre toda la página y recomponerla a cada frame de scroll desestabiliza
       WebViews modestos (temblor). En móvil el CSS la fija al viewport. */
    if (window.matchMedia('(max-width: 1023px)').matches) return;

    let mx = 0;
    let raf = 0;
    let visible = true;

    const apply = () => {
      raf = 0;
      const r = wrap.getBoundingClientRect();
      const c = r.top + r.height / 2 - window.innerHeight / 2;
      img.style.transform = `translate3d(${(mx * 10).toFixed(1)}px, ${(-c * 0.08).toFixed(1)}px, 0) scale(1.12)`;
    };
    const schedule = () => {
      if (visible && !raf) raf = requestAnimationFrame(apply);
    };
    const onScroll = () => schedule();
    const onMove = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5;
      schedule();
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(wrap);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    apply();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="scene-backdrop" aria-hidden="true">
      <img ref={imgRef} src={src} alt="" loading="lazy" style={{ opacity }} />
      <div className="scene-scrim" />
    </div>
  );
}
