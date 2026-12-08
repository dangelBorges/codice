/**
 * Barra de energía segmentada (XP de nivel, progreso de misión).
 * `value`/`max` determinan cuántos segmentos se encienden.
 */
export function EnergyBar({
  value,
  max,
  segments = 10,
  cian = false,
  className = '',
}: {
  value: number;
  max: number;
  segments?: number;
  cian?: boolean;
  className?: string;
}) {
  const on = Math.round((Math.min(value, max) / max) * segments);
  return (
    <div
      className={`energy-bar${cian ? ' energy-bar--cian' : ''} ${className}`}
      role="progressbar"
      aria-valuenow={Math.round((value / max) * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={i < on ? 'on' : ''} />
      ))}
    </div>
  );
}
