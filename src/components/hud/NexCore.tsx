import { useEffect, useId, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useReducedMotion } from 'motion/react';
import { flagOn } from '@/lib/devFlags';
import type { NexEstado } from '@/content/types';

export type { NexEstado } from '@/content/types';

const EYE_COLORS: Record<NexEstado, { main: string; dark: string; core: string }> = {
  reposo: { main: '#00D9F5', dark: '#006377', core: '#E8FDFF' },
  habla: { main: '#00D9F5', dark: '#006377', core: '#E8FDFF' },
  pensando: { main: '#F2B84B', dark: '#7A5212', core: '#FFF7E0' },
  alerta: { main: '#F15D65', dark: '#7A1E25', core: '#FFE8EA' },
  exito: { main: '#55D69A', dark: '#1C6B45', core: '#EBFFF5' },
};

/**
 * NEX: robot de mantenimiento prebélico en SVG + Motion.
 * Casco desgastado, ojo cíclope con seguimiento del cursor y parpadeo,
 * manos magnéticas flotantes, antena, propulsor y aro holográfico.
 * En tamaños pequeños (<72 px) muestra solo el casco para conservar nitidez.
 */
export function NexCore({
  estado = 'reposo',
  size = 46,
  className = '',
  detailed,
}: {
  estado?: NexEstado;
  size?: number;
  className?: string;
  detailed?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotion() || flagOn('nofx');
  const full = detailed ?? size >= 72;
  const svgRef = useRef<SVGSVGElement>(null);
  const [blink, setBlink] = useState(false);
  const colors = EYE_COLORS[estado];

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const eyeX = useSpring(rawX, { stiffness: 140, damping: 18, mass: 0.4 });
  const eyeY = useSpring(rawY, { stiffness: 140, damping: 18, mass: 0.4 });

  // Seguimiento suave del puntero con el iris (sin re-renderizados por frame)
  useEffect(() => {
    if (reduced || estado === 'alerta') {
      rawX.set(0);
      rawY.set(estado === 'pensando' ? -2.5 : 0);
      return;
    }
    const onMove = (e: PointerEvent) => {
      const el = svgRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      const cx = r.left + r.width * (full ? 0.56 : 0.5);
      const cy = r.top + r.height * (full ? 0.38 : 0.45);
      const dx = (e.clientX - cx) / Math.max(window.innerWidth * 0.35, 200);
      const dy = (e.clientY - cy) / Math.max(window.innerHeight * 0.35, 200);
      const len = Math.hypot(dx, dy) || 1;
      const clamp = Math.min(1, len);
      rawX.set((dx / len) * clamp * 4.5);
      rawY.set((dy / len) * clamp * 3.5);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduced, full, estado, rawX, rawY]);

  // Parpadeo periódico con intervalo variable
  useEffect(() => {
    if (reduced || estado === 'exito') return;
    let timer: ReturnType<typeof setTimeout>;
    let openTimer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setBlink(true);
        openTimer = setTimeout(() => {
          setBlink(false);
          schedule();
        }, 140);
      }, 2600 + Math.random() * 3200);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      clearTimeout(openTimer);
    };
  }, [reduced, estado]);

  const hoverDur = estado === 'alerta' ? 1.5 : estado === 'habla' ? 2.2 : 3.4;
  const viewBox = full ? '0 0 240 240' : '44 14 152 152';

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox={viewBox}
      className={`nex-core nex-core--${estado}${full ? ' nex-core--full' : ''} ${className}`}
      role="img"
      aria-label={estado === 'alerta' ? 'NEX en alerta' : 'NEX'}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={`${uid}-hull`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F0EBDF" />
          <stop offset="45%" stopColor="#CFC8B8" />
          <stop offset="80%" stopColor="#8E8779" />
          <stop offset="100%" stopColor="#5E584E" />
        </linearGradient>
        <linearGradient id={`${uid}-hull-dark`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3A4046" />
          <stop offset="100%" stopColor="#171C21" />
        </linearGradient>
        <radialGradient id={`${uid}-iris`} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor={colors.core} />
          <stop offset="35%" stopColor={colors.main} />
          <stop offset="100%" stopColor={colors.dark} />
        </radialGradient>
        <radialGradient id={`${uid}-lens`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#12303C" />
          <stop offset="75%" stopColor="#08141C" />
          <stop offset="100%" stopColor="#03090E" />
        </radialGradient>
        <linearGradient id={`${uid}-thrust`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colors.main} stopOpacity="0.85" />
          <stop offset="100%" stopColor={colors.main} stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${uid}-head-clip`}>
          <path d="M62 96 C62 56 88 36 122 36 C158 36 180 60 180 96 C180 122 164 138 122 138 C82 138 62 124 62 96 Z" />
        </clipPath>
        <filter id={`${uid}-glow`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Aro holográfico de levitación y píxeles (solo en modo completo) */}
      {full && (
        <g aria-hidden="true">
          <ellipse cx="120" cy="218" rx="66" ry="13" fill="none" stroke={colors.main} strokeWidth="1.2" opacity="0.35" />
          <motion.ellipse
            cx="120" cy="218" rx="48" ry="9" fill="none" stroke={colors.main} strokeWidth="1.8"
            strokeDasharray="18 10" opacity="0.8"
            animate={reduced ? undefined : { strokeDashoffset: [0, -56] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'linear' }}
          />
          <motion.ellipse
            cx="120" cy="218" rx="26" ry="5" fill={colors.main} opacity="0.25"
            animate={reduced ? undefined : { opacity: estado === 'habla' ? [0.2, 0.55, 0.2] : [0.18, 0.35, 0.18] }}
            transition={{ duration: hoverDur, repeat: Infinity, ease: 'easeInOut' }}
            filter={`url(#${uid}-glow)`}
          />
          {[
            { x: 46, y: 196, s: 3, d: 0 },
            { x: 188, y: 186, s: 4, d: 0.8 },
            { x: 66, y: 174, s: 2.5, d: 1.6 },
            { x: 202, y: 206, s: 2.5, d: 2.3 },
          ].map((p, i) => (
            <motion.rect
              key={i}
              x={p.x} y={p.y} width={p.s} height={p.s} fill={colors.main} opacity="0.55"
              animate={reduced ? undefined : { y: [0, -14, 0], opacity: [0.15, 0.65, 0.15] }}
              transition={{ duration: 4.5, delay: p.d, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </g>
      )}

      {/* Conjunto flotante del robot */}
      <motion.g
        animate={
          reduced
            ? undefined
            : estado === 'exito'
              ? { y: [0, -10, 0] }
              : { y: [0, -4.5, 0] }
        }
        transition={{ duration: estado === 'exito' ? 0.7 : hoverDur, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Propulsor de levitación */}
        {full && (
          <motion.path
            d="M104 176 L136 176 L146 214 L94 214 Z"
            fill={`url(#${uid}-thrust)`}
            animate={reduced ? undefined : { opacity: [0.45, 0.85, 0.45], scaleX: [0.92, 1.05, 0.92] }}
            transition={{ duration: estado === 'habla' ? 0.9 : 1.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '120px 176px' }}
          />
        )}

        {/* Mano izquierda flotante */}
        {full && (
          <motion.g
            animate={reduced ? undefined : { y: [0, 4, 0], rotate: estado === 'alerta' ? [-8, -4, -8] : [-4, 2, -4] }}
            transition={{ duration: hoverDur, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '46px 148px' }}
          >
            <path d="M22 128 C12 136 12 154 24 166 L38 158 L38 134 Z" fill={`url(#${uid}-hull)`} stroke="#2B3036" strokeWidth="1.5" />
            <path d="M24 132 L32 130 M20 142 L32 141 M22 153 L32 151" stroke="#6B6357" strokeWidth="1.5" />
            <circle cx="40" cy="148" r="9" fill={`url(#${uid}-hull-dark)`} stroke="#0E1216" strokeWidth="1.5" />
            <circle cx="40" cy="148" r="4" fill={colors.main} opacity="0.8" filter={`url(#${uid}-glow)`} />
            <path d="M30 162 C26 174 32 182 40 184" fill="none" stroke="#2B3036" strokeWidth="7" strokeLinecap="round" />
            <path d="M30 162 C26 174 32 182 40 184" fill="none" stroke="#9A9284" strokeWidth="4" strokeLinecap="round" />
            <path d="M44 165 C44 176 50 180 56 178" fill="none" stroke="#2B3036" strokeWidth="6" strokeLinecap="round" />
            <path d="M44 165 C44 176 50 180 56 178" fill="none" stroke="#8A8275" strokeWidth="3.5" strokeLinecap="round" />
          </motion.g>
        )}

        {/* Mano derecha flotante */}
        {full && (
          <motion.g
            animate={reduced ? undefined : { y: [0, 5, 0], rotate: estado === 'alerta' ? [8, 4, 8] : [4, -2, 4] }}
            transition={{ duration: hoverDur, delay: 0.3, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '194px 148px' }}
          >
            <path d="M218 128 C228 136 228 154 216 166 L202 158 L202 134 Z" fill={`url(#${uid}-hull)`} stroke="#2B3036" strokeWidth="1.5" />
            <path d="M216 132 L208 130 M220 142 L208 141 M218 153 L208 151" stroke="#6B6357" strokeWidth="1.5" />
            <circle cx="200" cy="148" r="9" fill={`url(#${uid}-hull-dark)`} stroke="#0E1216" strokeWidth="1.5" />
            <circle cx="200" cy="148" r="4" fill={colors.main} opacity="0.8" filter={`url(#${uid}-glow)`} />
            <path d="M210 162 C214 174 208 182 200 184" fill="none" stroke="#2B3036" strokeWidth="7" strokeLinecap="round" />
            <path d="M210 162 C214 174 208 182 200 184" fill="none" stroke="#9A9284" strokeWidth="4" strokeLinecap="round" />
            <path d="M196 165 C196 176 190 180 184 178" fill="none" stroke="#2B3036" strokeWidth="6" strokeLinecap="round" />
            <path d="M196 165 C196 176 190 180 184 178" fill="none" stroke="#8A8275" strokeWidth="3.5" strokeLinecap="round" />
          </motion.g>
        )}

        {/* Torso */}
        {full && (
          <g>
            <path d="M82 138 C82 130 158 130 158 138 L154 166 C152 178 88 178 86 166 Z" fill={`url(#${uid}-hull)`} stroke="#2B3036" strokeWidth="1.8" />
            <ellipse cx="120" cy="136" rx="36" ry="8" fill={`url(#${uid}-hull-dark)`} stroke="#0E1216" strokeWidth="2" />
            <path d="M92 148 L148 148 M96 166 L144 166" stroke="#7D7568" strokeWidth="1.2" opacity="0.7" />
            <rect x="112" y="152" width="16" height="12" rx="2" fill="#2B3036" />
            <rect x="115" y="155" width="10" height="2" fill={colors.main} opacity="0.85" />
            <rect x="115" y="159" width="7" height="2" fill={colors.main} opacity="0.5" />
            <path d="M102 174 L138 174 L134 182 L106 182 Z" fill={colors.main} opacity="0.9" filter={`url(#${uid}-glow)`} />
            <path d="M146 140 L152 146 L148 154 L143 148 Z" fill="#8A5A2E" opacity="0.65" />
          </g>
        )}

        {/* Antena */}
        <g>
          <path d="M90 44 L82 18" stroke="#2B3036" strokeWidth="4" strokeLinecap="round" />
          <path d="M90 44 L82 18" stroke="#8E8779" strokeWidth="2" strokeLinecap="round" />
          <motion.rect
            x="78" y="8" width="7" height="13" rx="3"
            fill={colors.main}
            animate={reduced ? undefined : { opacity: estado === 'alerta' ? [1, 0.2, 1] : [0.75, 1, 0.75] }}
            transition={{ duration: estado === 'alerta' ? 0.5 : 2, repeat: Infinity, ease: 'easeInOut' }}
            filter={`url(#${uid}-glow)`}
          />
        </g>

        {/* Pod lateral izquierdo */}
        <path d="M64 76 L54 82 L54 108 L66 114 Z" fill={`url(#${uid}-hull)`} stroke="#2B3036" strokeWidth="1.6" />
        <ellipse cx="56" cy="95" rx="5" ry="13" fill="#1B2229" stroke="#0E1216" strokeWidth="1.2" />
        <ellipse cx="55" cy="95" rx="2.5" ry="7" fill={colors.main} opacity="0.85" filter={`url(#${uid}-glow)`} />

        {/* Casco */}
        <path
          d="M62 96 C62 56 88 36 122 36 C158 36 180 60 180 96 C180 122 164 138 122 138 C82 138 62 124 62 96 Z"
          fill={`url(#${uid}-hull)`}
          stroke="#2B3036"
          strokeWidth="2"
        />

        {/* Desgaste, óxido y paneles recortados al casco */}
        <g clipPath={`url(#${uid}-head-clip)`}>
          <path d="M66 58 C90 40 140 34 172 54" fill="none" stroke="#5E584E" strokeWidth="2" opacity="0.65" />
          <path d="M70 52 L84 46 L90 52 L82 58 Z" fill="#5C5348" opacity="0.8" />
          <path d="M84 46 L94 43 L96 48 L88 52 Z" fill="#9A5F2C" opacity="0.75" />
          <path d="M156 42 L168 46 L164 53 L152 49 Z" fill="#8A5A2E" opacity="0.7" />
          <path d="M64 104 L72 102 L74 112 L66 114 Z" fill="#9A5F2C" opacity="0.6" />
          <path d="M158 124 L170 118 L168 128 L156 132 Z" fill="#4E463D" opacity="0.75" />
          <path d="M98 42 L102 52 M104 41 L108 48" stroke="#7A7163" strokeWidth="1.2" opacity="0.8" />
          <path d="M74 66 L82 62 M76 70 L86 65" stroke="#6B6256" strokeWidth="1" opacity="0.7" />
          {/* Placa derecha de la sien */}
          <path d="M172 70 L184 78 L184 108 L174 114 Z" fill="#6E675B" stroke="#2B3036" strokeWidth="1.4" opacity="0.85" />
        </g>

        {/* Estarcido NEX y triángulo de aviso */}
        <text
          x="76" y="118"
          fontFamily="'JetBrains Mono', Consolas, monospace"
          fontWeight="700"
          fontSize="12.5"
          letterSpacing="0.5"
          fill="#3E4348"
          opacity="0.82"
          transform="rotate(-5 88 114)"
        >
          NEX
        </text>
        <path d="M81 122 L88 122 L84.5 128 Z" fill="#D99A26" opacity="0.85" />

        {/* Ojo cíclope */}
        <g>
          <circle cx="138" cy="92" r="31" fill={`url(#${uid}-hull-dark)`} stroke="#11161B" strokeWidth="2.5" />
          <circle cx="138" cy="92" r="26" fill="#0D1319" stroke="#4A525A" strokeWidth="1.5" />
          <circle cx="138" cy="92" r="22" fill={`url(#${uid}-lens)`} />

          <motion.g
            animate={{ scaleY: blink ? 0.08 : 1 }}
            transition={{ duration: 0.09, ease: 'easeInOut' }}
            style={{ transformOrigin: '138px 92px' }}
          >
            <motion.g style={{ x: eyeX, y: eyeY }}>
              {estado === 'exito' ? (
                <path
                  d="M124 96 Q138 80 152 96"
                  fill="none"
                  stroke={colors.main}
                  strokeWidth="6"
                  strokeLinecap="round"
                  filter={`url(#${uid}-glow)`}
                />
              ) : (
                <>
                  <circle cx="138" cy="92" r="14" fill={`url(#${uid}-iris)`} filter={`url(#${uid}-glow)`} />
                  <motion.circle
                    cx="138" cy="92" r="18" fill="none" stroke={colors.main} strokeWidth="3"
                    strokeDasharray="52 22" strokeLinecap="round"
                    animate={reduced ? undefined : { rotate: 360 }}
                    transition={{ duration: estado === 'habla' ? 2.2 : 6, repeat: Infinity, ease: 'linear' }}
                    style={{ transformOrigin: '138px 92px' }}
                    opacity="0.9"
                  />
                  <circle cx="138" cy="92" r="6.5" fill={colors.core} />
                  <circle cx="134" cy="87" r="2.5" fill="#FFFFFF" opacity="0.9" />
                </>
              )}
            </motion.g>
          </motion.g>

          {/* Brillo superior del cristal */}
          <path d="M122 78 A22 22 0 0 1 150 74" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.22" />
        </g>
      </motion.g>
    </svg>
  );
}
