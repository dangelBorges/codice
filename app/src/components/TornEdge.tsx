/** Borde de papel rasgado: la firma visual del Códice. */
export function TornEdge({
  color = '#f6efdd',
  flip = false,
  className = '',
}: {
  color?: string;
  flip?: boolean;
  className?: string;
}) {
  return (
    <svg
      className={className}
      style={{ transform: flip ? 'scaleY(-1)' : undefined, display: 'block' }}
      viewBox="0 0 1200 22"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0,22 L0,13 L37,17 L74,9 L123,15 L181,7 L240,14 L299,8 L358,16 L420,10 L487,17 L549,7 L612,13 L677,18 L739,8 L806,15 L870,9 L935,16 L1001,11 L1068,17 L1130,8 L1200,14 L1200,22 Z"
        fill={color}
      />
    </svg>
  );
}
