import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { isMuted, toggleMuted, playSound } from '@/lib/sound';

/** Interruptor de sonido: persiste en localStorage vía la capa de sonido. */
export function SoundToggle() {
  const [muted, setMutedState] = useState(isMuted());

  const onToggle = () => {
    const nowMuted = toggleMuted();
    setMutedState(nowMuted);
    if (!nowMuted) playSound('click');
  };

  const Icon = muted ? VolumeX : Volume2;

  return (
    <button
      type="button"
      onClick={onToggle}
      className="tb-btn tb-sound"
      aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
      aria-pressed={muted}
      title={muted ? 'Activar sonido' : 'Silenciar sonido'}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}
