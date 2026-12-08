import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { playSound } from '@/lib/sound';

/**
 * Cinemática de jefe de zona: "encendido de instalaciones".
 * Barras de luz que se activan en secuencia + revelado del título.
 * Se cierra sola en ~3 s o al hacer clic. Respeta prefers-reduced-motion.
 */
export function BossCinematic({ title, onDone }: { title: string; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const t = setTimeout(onDone, 900);
      return () => clearTimeout(t);
    }

    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onDone();
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: finish });

      // 1) barras de luz: encendido secuencial con flicker
      tl.fromTo(
        '.cine-bar',
        { scaleX: 0, opacity: 0 },
        {
          scaleX: 1,
          opacity: 1,
          duration: 0.35,
          stagger: 0.12,
          ease: 'power3.out',
          transformOrigin: 'left center',
        }
      );
      tl.fromTo(
        '.cine-bar',
        { opacity: 0.25 },
        { opacity: 1, duration: 0.08, repeat: 3, yoyo: true, stagger: 0.05 },
        '-=0.1'
      );

      // 2) kicker: texto de alerta
      tl.fromTo(
        '.cine-kicker',
        { opacity: 0, letterSpacing: '0.9em' },
        { opacity: 1, letterSpacing: '0.5em', duration: 0.5, ease: 'power2.out' },
        '-=0.15'
      );

      // 3) título: revelado cinematográfico
      tl.fromTo(
        '.cine-title',
        { opacity: 0, scale: 0.92, filter: 'blur(6px)' },
        { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.55, ease: 'power3.out' },
        '-=0.2'
      );

      // 4) pulso final y disolución del overlay
      tl.to('.cine-inner', { opacity: 1, duration: 0.35 });
      tl.to(rootRef.current, { opacity: 0, duration: 0.45, ease: 'power2.inOut' }, '+=0.4');
    }, rootRef);

    playSound('fanfare');
    return () => ctx.revert();
  }, [onDone]);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050E15]"
      onClick={() => {
        if (!doneRef.current) {
          doneRef.current = true;
          onDone();
        }
      }}
      role="presentation"
      aria-label={`Jefe de zona: ${title}`}
    >
      <div className="cine-inner w-full max-w-3xl px-8">
        <div className="mb-8 space-y-2" aria-hidden="true">
          {[0.9, 0.55, 0.75, 0.35, 0.6].map((w, i) => (
            <div
              key={i}
              className="cine-bar h-[3px]"
              style={{
                width: `${w * 100}%`,
                background:
                  i % 2 === 0
                    ? 'linear-gradient(90deg, #F2B84B, rgba(242,184,75,0))'
                    : 'linear-gradient(90deg, #00D9F5, rgba(0,217,245,0))',
                boxShadow:
                  i % 2 === 0
                    ? '0 0 12px rgba(242,184,75,0.6)'
                    : '0 0 12px rgba(0,217,245,0.6)',
              }}
            />
          ))}
        </div>
        <p className="cine-kicker mb-3 font-code text-[11px] uppercase tracking-[0.5em] text-[var(--ambar)]">
          Alerta de sistema · Jefe de zona
        </p>
        <h2 className="cine-title font-display text-2xl tracking-[0.08em] text-foreground md:text-3xl">
          {title.toUpperCase()}
        </h2>
        <p className="cine-kicker mt-6 font-code text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          Toca para continuar ▸
        </p>
      </div>
    </div>
  );
}
