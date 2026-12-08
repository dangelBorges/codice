import { Howl, Howler } from 'howler';
import clickUrl from '@/assets/audio/click.ogg';
import blipUrl from '@/assets/audio/blip.ogg';
import successUrl from '@/assets/audio/success.ogg';
import errorUrl from '@/assets/audio/error.ogg';
import fanfareUrl from '@/assets/audio/fanfare.ogg';
import ambientUrl from '@/assets/audio/ambient.ogg';

/** Capa de sonido: todos los assets son locales (offline). Generados proceduralmente. */

type SoundName = 'click' | 'blip' | 'success' | 'error' | 'fanfare';

const MUTE_KEY = 'codice-muted';

const howls: Record<SoundName, Howl> = {
  click: new Howl({ src: [clickUrl], volume: 0.35, preload: true }),
  blip: new Howl({ src: [blipUrl], volume: 0.25, preload: true }),
  success: new Howl({ src: [successUrl], volume: 0.5, preload: true }),
  error: new Howl({ src: [errorUrl], volume: 0.4, preload: true }),
  fanfare: new Howl({ src: [fanfareUrl], volume: 0.55, preload: true }),
};

let ambient: Howl | null = null;
let muted = localStorage.getItem(MUTE_KEY) === '1';
let ambientWanted = false;

function applyMute() {
  Howler.mute(muted);
}

applyMute();

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  applyMute();
}

export function toggleMuted(): boolean {
  setMuted(!muted);
  return muted;
}

export function playSound(name: SoundName) {
  if (muted) return;
  try {
    howls[name].play();
  } catch {
    /* WebAudio aún bloqueado: se reactiva con la primera interacción. */
  }
}

/**
 * Ambiente del refugio: loop suave. Se inicia tras la primera interacción
 * del usuario (política de autoplay de Chromium).
 */
export function startAmbient() {
  if (ambientWanted) return;
  ambientWanted = true;
  const boot = () => {
    if (!ambient) {
      ambient = new Howl({
        src: [ambientUrl],
        volume: 0.14,
        loop: true,
        preload: true,
      });
    }
    if (!ambient.playing()) ambient.play();
  };
  let unlocked = false;
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    boot();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

export function stopAmbient() {
  ambientWanted = false;
  ambient?.stop();
}
