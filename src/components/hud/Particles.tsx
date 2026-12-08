import { Particles as TsParticles, ParticlesProvider } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';
import type { ISourceOptions } from '@tsparticles/engine';

/**
 * Campo de partículas ambientales (tsParticles slim):
 * motas de polvo cian/ámbar que ascienden lentamente con parpadeo.
 * Respeta prefers-reduced-motion: no se monta el motor.
 */
const OPTIONS: ISourceOptions = {
  fullScreen: { enable: false },
  background: { color: { value: 'transparent' } },
  fpsLimit: 60,
  detectRetina: true,
  particles: {
    number: { value: 70 },
    color: { value: ['#00D9F5', '#F2B84B'] },
    shape: { type: 'circle' },
    opacity: {
      value: { min: 0.15, max: 0.55 },
      animation: { enable: true, speed: 0.5, sync: false, mode: 'auto', startValue: 'random' },
    },
    size: { value: { min: 0.6, max: 2.4 } },
    move: {
      enable: true,
      direction: 'top',
      speed: 0.4,
      random: true,
      straight: false,
      outModes: { default: 'out' },
    },
  },
  interactivity: { events: {} },
};

const initEngine = async (engine: Parameters<typeof loadSlim>[0]) => {
  await loadSlim(engine);
};

import { flagOn } from '@/lib/devFlags';

export function Particles() {
  if (typeof window !== 'undefined') {
    // Diagnóstico del temblor: con ?nofx=1 se apagan todos los efectos
    if (flagOn('nofx')) return null;
    // Sin partículas en pantallas pequeñas: el canvas a 60fps compone a
    // pantalla completa y en WebViews modestos penaliza el scroll
    if (window.matchMedia('(max-width: 1023px)').matches) return null;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  }
  return (
    <ParticlesProvider init={initEngine}>
      <TsParticles
        id="ambient-particles"
        options={OPTIONS}
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
    </ParticlesProvider>
  );
}
