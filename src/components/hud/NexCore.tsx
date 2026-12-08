import { useId } from 'react';

export type NexEstado = 'reposo' | 'habla' | 'alerta';

/**
 * NEX: núcleo holográfico. Un único SVG de 4 capas (anillo hexagonal con
 * muescas, anillo segmentado, iris con gradiente, satélite orbital ámbar)
 * animado con 4 keyframes CSS. Estado por clase: reposo | habla | alerta.
 */
export function NexCore({
  estado = 'reposo',
  size = 46,
  className = '',
}: {
  estado?: NexEstado;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gCian = `nexG-cian-${uid}`;
  const gRojo = `nexG-rojo-${uid}`;
  const alerta = estado === 'alerta';
  const stroke = alerta ? '#F15D65' : '#00D9F5';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className={`nex-core${alerta ? ' nex-core--alerta' : ''}${estado === 'habla' ? ' nex-core--habla' : ''} ${className}`}
      role="img"
      aria-label={alerta ? 'NEX en alerta' : 'NEX'}
    >
      <defs>
        <radialGradient id={gCian} cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#C8F7FF" />
          <stop offset="45%" stopColor="#00D9F5" />
          <stop offset="100%" stopColor="#007A8C" />
        </radialGradient>
        <radialGradient id={gRojo} cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#FFD9DC" />
          <stop offset="45%" stopColor="#F15D65" />
          <stop offset="100%" stopColor="#8C1F26" />
        </radialGradient>
      </defs>

      {/* Anillo hexagonal con muescas */}
      <g className="nex-ring-outer">
        <polygon
          points="100,10 177.9,55 177.9,145 100,190 22.1,145 22.1,55"
          fill="none" stroke={stroke} strokeWidth="5" opacity="0.8"
        />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <line
            key={a}
            x1="100" y1="4" x2="100" y2="18"
            stroke={stroke} strokeWidth="5" opacity="0.8"
            transform={`rotate(${a} 100 100)`}
          />
        ))}
      </g>

      {/* Anillo segmentado (contra-rotación) */}
      <g className="nex-ring-mid">
        <circle
          cx="100" cy="100" r="66" fill="none"
          stroke={stroke} strokeWidth="5" strokeDasharray="22 9 4 9" opacity="0.7"
        />
      </g>

      {/* Iris con gradiente + barrido de escaneo */}
      <circle className="nex-iris" cx="100" cy="100" r="32" fill={`url(#${alerta ? gRojo : gCian})`} />
      <line className="nex-scan" x1="62" y1="100" x2="138" y2="100" stroke="#FFFFFF" strokeWidth="3" opacity="0" />
      <circle cx="88" cy="88" r="9" fill="#FFFFFF" opacity="0.55" />

      {/* Satélite orbital ámbar */}
      <g className="nex-orbit">
        <circle cx="100" cy="34" r="7" fill="#F2B84B" />
      </g>
    </svg>
  );
}
