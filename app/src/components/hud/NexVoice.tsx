/**
 * Onda de voz de NEX: 5 barras animadas con CSS puro.
 * Acompaña a las transmisiones de NEX en la lección.
 */
export function NexVoice({ className = '' }: { className?: string }) {
  return (
    <span className={`nex-voice ${className}`} aria-hidden="true">
      <i /><i /><i /><i /><i />
    </span>
  );
}
