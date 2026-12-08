import type { ReactNode } from 'react';

/**
 * Insignias de operador: SVG puro, hexágono HUD + glifo geométrico.
 * Cada avatar es un id + color de acento + glifo centrado en viewBox 64×64.
 */

export interface AvatarDef {
  id: string;
  label: string;
  accent: string;
}

export const AVATARS: AvatarDef[] = [
  { id: 'nucleo', label: 'Núcleo', accent: '#00D9F5' },
  { id: 'rayo', label: 'Rayo', accent: '#F2B84B' },
  { id: 'ojo', label: 'Ojo', accent: '#B78CFF' },
  { id: 'onda', label: 'Onda', accent: '#55D69A' },
  { id: 'circuito', label: 'Circuito', accent: '#FF8A5C' },
  { id: 'estrella', label: 'Estrella', accent: '#F5D76E' },
  { id: 'dron', label: 'Dron', accent: '#F15D65' },
  { id: 'llave', label: 'Llave', accent: '#6CB8FF' },
];

const GLYPHS: Record<string, (c: string) => ReactNode> = {
  nucleo: (c) => (
    <>
      <circle cx="32" cy="32" r="8" fill={c} />
      <circle cx="32" cy="32" r="14" fill="none" stroke={c} strokeWidth="2.5" strokeDasharray="6 4" opacity="0.85" />
    </>
  ),
  rayo: (c) => <polygon points="37,14 23,36 31,36 27,50 43,27 34,27" fill={c} />,
  ojo: (c) => (
    <>
      <path d="M15,32 Q32,17 49,32 Q32,47 15,32 Z" fill="none" stroke={c} strokeWidth="3" />
      <circle cx="32" cy="32" r="5.5" fill={c} />
    </>
  ),
  onda: (c) => (
    <polyline
      points="14,32 22,32 26,21 32,43 38,25 42,32 50,32"
      fill="none" stroke={c} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
    />
  ),
  circuito: (c) => (
    <>
      <line x1="22" y1="22" x2="42" y2="28" stroke={c} strokeWidth="2.5" />
      <line x1="42" y1="28" x2="28" y2="44" stroke={c} strokeWidth="2.5" />
      <line x1="22" y1="22" x2="28" y2="44" stroke={c} strokeWidth="2.5" />
      <circle cx="22" cy="22" r="4" fill={c} />
      <circle cx="42" cy="28" r="4" fill={c} />
      <circle cx="28" cy="44" r="4" fill={c} />
    </>
  ),
  estrella: (c) => <polygon points="32,15 37.5,26.5 49,32 37.5,37.5 32,49 26.5,37.5 15,32 26.5,26.5" fill={c} />,
  dron: (c) => (
    <>
      <rect x="24" y="24" width="16" height="16" fill="none" stroke={c} strokeWidth="3" transform="rotate(45 32 32)" />
      <line x1="32" y1="12" x2="32" y2="20" stroke={c} strokeWidth="2.5" />
      <line x1="32" y1="44" x2="32" y2="52" stroke={c} strokeWidth="2.5" />
      <circle cx="32" cy="32" r="3.5" fill={c} />
    </>
  ),
  llave: (c) => (
    <>
      <circle cx="25" cy="25" r="7" fill="none" stroke={c} strokeWidth="3" />
      <line x1="30" y1="30" x2="45" y2="45" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
      <line x1="39" y1="39" x2="44" y2="34" stroke={c} strokeWidth="3" strokeLinecap="round" />
      <line x1="43" y1="43" x2="48" y2="38" stroke={c} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};

export function avatarDef(id: string): AvatarDef {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}

export function Avatar({
  avatarId,
  size = 40,
  className = '',
}: {
  avatarId: string;
  size?: number;
  className?: string;
}) {
  const def = avatarDef(avatarId);
  const glyph = GLYPHS[def.id] ?? GLYPHS.nucleo;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={`Insignia ${def.label}`}
    >
      <polygon
        points="32,2 58,17 58,47 32,62 6,47 6,17"
        fill="#071520"
        stroke={def.accent}
        strokeWidth="2.5"
        opacity="0.95"
      />
      <polygon
        points="32,8 52,20 52,44 32,56 12,44 12,20"
        fill="none"
        stroke={def.accent}
        strokeWidth="1"
        opacity="0.35"
      />
      {glyph(def.accent)}
    </svg>
  );
}
