import { mundo1 } from '@/content/registry';
import type { Mission } from '@/content/types';
import { starsOf, useProgress } from '@/store/progress';
import { SceneBackdrop } from '@/components/hud/SceneBackdrop';
import { StarRating } from '@/components/hud/StarRating';
import { sceneForZone } from '@/lib/scenes';
import { motion } from 'motion/react';
import { useEffect } from 'react';

const cardVariants = {
  hidden: { opacity: 0, y: 18 },
  show: (order: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: Math.min(order * 0.045, 0.5),
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

type MissionStatus = 'completed' | 'current' | 'available' | 'locked' | 'forge';

function useMissionStatuses(): Record<string, MissionStatus> {
  const completed = useProgress((s) => s.completedLessons);
  const statuses: Record<string, MissionStatus> = {};
  let previousDone = true; // la primera misión siempre está desbloqueada

  for (const zone of mundo1.zones) {
    for (const mission of zone.missions) {
      if (mission.lessons.length === 0) {
        statuses[mission.id] = 'forge';
        continue;
      }
      const doneCount = mission.lessons.filter((l) => completed.includes(l.id)).length;
      const isDone = doneCount === mission.lessons.length;
      if (isDone) statuses[mission.id] = 'completed';
      else if (!previousDone) statuses[mission.id] = 'locked';
      else statuses[mission.id] = doneCount > 0 ? 'current' : 'available';
      previousDone = isDone;
    }
  }
  return statuses;
}

const HEX = '30,4 52.6,17 52.6,43 30,56 7.4,43 7.4,17';

/** Marcador hexagonal de nodo, según estado de la misión. */
function MissionNode({ status, boss }: { status: MissionStatus; boss: boolean }) {
  if (status === 'completed')
    return (
      <svg viewBox="0 0 60 60" role="img" aria-label="Completada">
        <polygon points={HEX} fill="rgba(85,214,154,.12)" stroke="#55D69A" strokeWidth="2" />
        <path d="M20 30l7 7 14-14" fill="none" stroke="#55D69A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (status === 'current' || status === 'available')
    return (
      <svg viewBox="0 0 60 60" className="pulse-node" role="img" aria-label="Disponible">
        <polygon
          points={HEX}
          fill={boss ? 'rgba(242,184,75,.14)' : 'rgba(0,217,245,.14)'}
          stroke={boss ? '#F2B84B' : '#00D9F5'}
          strokeWidth="2"
        />
        {boss ? (
          <path d="M30 18l3.5 7.5 8 .8-6 5.5 1.8 8-7.3-4.3-7.3 4.3 1.8-8-6-5.5 8-.8z" fill="#F2B84B" />
        ) : (
          <circle cx="30" cy="30" r="7" fill="#00D9F5" />
        )}
      </svg>
    );
  if (status === 'forge')
    return (
      <svg viewBox="0 0 60 60" role="img" aria-label="Sector dañado: contenido en preparación">
        <polygon points={HEX} fill="none" stroke="#F2B84B" strokeWidth="2" strokeDasharray="5 5" opacity=".8" />
        <path d="M30 20v12m0 6v.5" stroke="#F2B84B" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 60 60" role="img" aria-label="Bloqueada">
      <polygon
        points={HEX} fill="none" strokeWidth="2" opacity=".8"
        stroke={boss ? '#F2B84B' : '#7FA3B5'}
      />
      {boss ? (
        <path d="M30 18l3.5 7.5 8 .8-6 5.5 1.8 8-7.3-4.3-7.3 4.3 1.8-8-6-5.5 8-.8z" fill="#F2B84B" opacity=".8" />
      ) : (
        <>
          <rect x="23" y="27" width="14" height="11" fill="none" stroke="#7FA3B5" strokeWidth="2" />
          <path d="M26 27v-3a4 4 0 018 0v3" fill="none" stroke="#7FA3B5" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

function MissionCard({
  mission,
  status,
  secCode,
  onOpen,
  order,
}: {
  mission: Mission;
  status: MissionStatus;
  secCode: string;
  onOpen: (m: Mission) => void;
  order: number;
}) {
  const completed = useProgress((s) => s.completedLessons);
  const lessonStars = useProgress((s) => s.lessonStars);
  const doneCount = mission.lessons.filter((l) => completed.includes(l.id)).length;
  const totalXp = mission.lessons.reduce((acc, l) => acc + l.xp, 0);
  const totalExercises = mission.lessons.reduce((acc, l) => acc + l.exercises.length, 0);
  const maxStars = mission.lessons.length * 3;
  const earnedStars = mission.lessons.reduce((acc, l) => acc + starsOf(lessonStars, completed, l.id), 0);
  const clickable = status === 'completed' || status === 'current' || status === 'available';
  const boss = mission.icon === 'star';

  const chip =
    status === 'completed' ? <span className="chip chip--exito" style={{ marginLeft: 'auto', flexShrink: 0 }}>Completada</span>
    : status === 'current' ? <span className="chip" style={{ marginLeft: 'auto', flexShrink: 0 }}>En progreso</span>
    : status === 'available' ? <span className="chip" style={{ marginLeft: 'auto', flexShrink: 0 }}>Disponible</span>
    : status === 'forge' ? <span className="chip chip--ambar" style={{ marginLeft: 'auto', flexShrink: 0 }}>Sector dañado</span>
    : <span className="chip chip--apagado" style={{ marginLeft: 'auto', flexShrink: 0 }}>Bloqueada</span>;

  const coord =
    status === 'forge' ? `${secCode} // SEÑAL DEGRADADA`
    : status === 'locked' ? `${secCode} // SIN SEÑAL`
    : status === 'current' ? `${secCode} // SEÑAL ACTIVA`
    : secCode;

  const inner = (
    <div className={`hud-panel card${status === 'current' ? ' corners' : ''}${boss && clickable ? ' corners corners--ambar' : ''}${status === 'completed' ? ' card--restored' : ''}`}>
      {(status === 'current' || (boss && clickable)) && <i className="cn" aria-hidden="true" />}
      <div className="top">
        <div>
          <span className="coord">{coord}</span>
          <h3 style={status === 'current' || status === 'available' ? { color: boss ? 'var(--ambar)' : 'var(--cian)' } : undefined}>
            {boss && <span className="boss-tag">JEFE DE SECTOR · </span>}
            {mission.title}
          </h3>
          <p className="desc">{mission.description}</p>
        </div>
        {chip}
      </div>
      {mission.lessons.length > 0 ? (
        <div className="meta">
          <span>{doneCount}/{mission.lessons.length} LECCIONES</span>
          <span>{totalExercises} EJERCICIOS</span>
          <span><b>{totalXp} XP</b></span>
          {earnedStars > 0 && (
            <span className="inline-flex items-center gap-1.5" title={`${earnedStars} de ${maxStars} estrellas de maestría`}>
              <StarRating value={Math.max(1, Math.round((earnedStars / maxStars) * 3))} size={12} />
              <b style={{ color: 'var(--ambar)' }}>{earnedStars}/{maxStars} ★</b>
            </span>
          )}
          {status === 'current' && (
            <div className="energy-bar energy-bar--cian" style={{ width: 120, marginLeft: 'auto' }} aria-hidden="true">
              {mission.lessons.map((l, i) => (
                <span key={l.id} className={i < doneCount ? 'on' : ''} />
              ))}
            </div>
          )}
          {status === 'completed' && (
            <span style={{ marginLeft: 'auto', color: 'var(--exito)' }}>ARCHIVO RESTAURADO ▸</span>
          )}
          {status === 'locked' && (
            <span style={{ marginLeft: 'auto' }}>COMPLETA LA MISIÓN ANTERIOR</span>
          )}
          {clickable && (
            <span className="enter">{status === 'completed' ? 'REPASAR ▸' : status === 'current' ? 'CONTINUAR ▸' : 'ENTRAR ▸'}</span>
          )}
        </div>
      ) : (
        <div className="meta">
          <span style={{ color: 'var(--ambar)' }}>
            ESTE SECTOR SIGUE DAÑADO. NEX LO RECONSTRUIRÁ EN LA PRÓXIMA ACTUALIZACIÓN DEL CÓDICE.
          </span>
        </div>
      )}
    </div>
  );

  const nodeClass = `node${clickable ? ' clickable' : ''}${status === 'locked' ? ' locked' : ''}${status === 'forge' ? ' damaged' : ''}`;
  const markerEl = (
    <div className="marker" aria-hidden="true">
      <MissionNode status={status} boss={boss} />
    </div>
  );

  if (!clickable) {
    return (
      <motion.div
        id={`mision-${mission.id}`}
        className={nodeClass}
        variants={cardVariants}
        custom={order}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-40px' }}
      >
        {markerEl}
        {inner}
      </motion.div>
    );
  }
  return (
    <motion.button
      id={`mision-${mission.id}`}
      onClick={() => onOpen(mission)}
      className={nodeClass}
      style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit' }}
      variants={cardVariants}
      custom={order}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.99 }}
    >
      {markerEl}
      {inner}
    </motion.button>
  );
}

const futureWorlds = [
  { n: 2, title: 'El Archivo', desc: 'Estructuras de datos y algoritmos' },
  { n: 3, title: 'La Red', desc: 'Ingeniería de software' },
  { n: 4, title: 'Elige tu Camino', desc: 'Especialización' },
  { n: 5, title: 'La Génesis', desc: 'Proyecto profesional' },
];

const lockIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7FA3B5" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0110 0v4" />
  </svg>
);

export function WorldMap({ onOpenMission }: { onOpenMission: (m: Mission) => void }) {
  const statuses = useMissionStatuses();

  // Al entrar al mapa, el foco va a la misión que el estudiante está
  // haciendo (o a la primera disponible si aún no empieza ninguna).
  useEffect(() => {
    let foco: string | null = null;
    for (const zone of mundo1.zones) {
      for (const m of zone.missions) {
        const st = statuses[m.id];
        if (st === 'current') { foco = m.id; break; }
        if (st === 'available' && !foco) foco = m.id;
      }
      if (foco && statuses[foco] === 'current') break;
    }
    if (!foco) return;
    const t = setTimeout(() => {
      document.getElementById(`mision-${foco}`)?.scrollIntoView({ block: 'center', behavior: 'auto' });
    }, 80); // deja montar las tarjetas antes de centrar
    return () => clearTimeout(t);
    // Solo al montar: recentrar en cada cambio de estado sería mareante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Índice global de misión para coordenadas SEC-XX y cálculo de la línea de flujo
  let missionCounter = 0;

  return (
    <main className="mx-auto max-w-4xl px-4 pb-24 sm:px-6">
      <div className="map-head">
        <div className="reticle l" aria-hidden="true" />
        <div className="reticle r" aria-hidden="true" />
        <span className="kicker">TEMPORADA I · SEMESTRE 1 · INGENIERÍA INFORMÁTICA</span>
        <h1>
          {(() => {
            const t = mundo1.title.toUpperCase();
            const i = t.indexOf('DEL CÓDIGO');
            return i >= 0 ? (
              <>
                {t.slice(0, i)}
                <span style={{ color: 'var(--cian)' }}>{t.slice(i)}</span>
              </>
            ) : (
              t
            );
          })()}
        </h1>
        <p className="sub glow-ambar">MAPA TÁCTICO DE RECONSTRUCCIÓN · SECTOR PLANETARIO 7</p>
        <p className="brief">
          La guerra borró la tecnología del mundo. Cada misión que superas restaura un fragmento de la
          memoria de NEX… y devuelve un poco del conocimiento perdido a tu asentamiento.
        </p>
      </div>

      {mundo1.zones.map((zone, zi) => {
        const total = zone.missions.length;
        const doneInZone = zone.missions.filter((m) => statuses[m.id] === 'completed').length;
        const zoneRestored = total > 0 && doneInZone === total;
        // La línea de flujo cubre el tramo completado de la ruta
        const flowPct = total > 0 ? Math.min(1, (doneInZone + 0.08) / total) : 0;
        return (
          <section className={`zone${zoneRestored ? ' zone--restored' : ''}`} key={zone.id} aria-label={zone.title}>
            {sceneForZone(zone.id) && (
              <SceneBackdrop src={sceneForZone(zone.id)!} opacity={0.55} />
            )}
            <div className="zone-head">
              <span className="zid">SECTOR {['0', '1A', '1B', '1C', '1D'][zi] ?? zi + 1}</span>
              <h2>{zone.title.toUpperCase()}</h2>
              {zoneRestored && <span className="chip chip--exito">✓ SECTOR RESTAURADO</span>}
              {zone.weeks && <span className="weeks">{zone.weeks.toUpperCase()}</span>}
            </div>

            <div className="path">
              {doneInZone > 0 && (
                <div className="flowline" style={{ height: `calc(${(flowPct * 100).toFixed(1)}% - 32px)` }} aria-hidden="true" />
              )}
              {zone.missions.map((mission) => {
                missionCounter += 1;
                const sec = `SEC-${String(missionCounter).padStart(2, '0')} // 27.${42 + missionCounter * 5} N`;
                const status = statuses[mission.id];
                return (
                  <MissionCard key={mission.id} mission={mission} status={status} secCode={sec} onOpen={onOpenMission} order={missionCounter - 1} />
                );
              })}
            </div>
          </section>
        );
      })}

      <div className="next-worlds">
        <span className="kicker">EL PROYECTO GÉNESIS CONTINÚA…</span>
        <div className="grid">
          {futureWorlds.map((w) => (
            <div
              key={w.n}
              className="hud-panel nw"
              title="Se desbloquea al completar el mundo anterior"
            >
              {lockIcon}
              <div>
                <b>TEMPORADA {['I', 'II', 'III', 'IV', 'V'][w.n - 1]} · {w.title.toUpperCase()}</b>
                <small>{w.desc}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
