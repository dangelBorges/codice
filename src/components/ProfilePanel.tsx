import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AVATARS } from '@/components/hud/Avatar';
import { EnergyBar } from '@/components/hud/EnergyBar';
import { useProfile } from '@/store/profile';
import { useProgress, levelFromXp } from '@/store/progress';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { mundo1 } from '@/content/registry';
import { SyncSection } from '@/components/SyncSection';
import { playSound } from '@/lib/sound';

function missionsCompleted(completedLessons: string[]): number {
  let n = 0;
  for (const z of mundo1.zones) {
    for (const m of z.missions) {
      if (m.lessons.length > 0 && m.lessons.every((l) => completedLessons.includes(l.id))) n++;
    }
  }
  return n;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Panel del operador: identidad, estadísticas, logros y edición de perfil.
 * Se abre desde la insignia de la barra superior.
 */
export function ProfilePanel({ onClose }: { onClose: () => void }) {
  const { name, avatarId, createdAt, achievements, updateProfile } = useProfile();
  const xp = useProgress((s) => s.xp);
  const completedLessons = useProgress((s) => s.completedLessons);
  const lessonStars = useProgress((s) => s.lessonStars);
  const streakDays = useProgress((s) => s.streakDays);
  const totalRuns = useProgress((s) => s.totalRuns);
  const totalStars = Object.values(lessonStars).reduce((a, b) => a + b, 0);

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [draftAvatar, setDraftAvatar] = useState(avatarId);

  const { level, intoLevel, needed } = levelFromXp(xp);
  const draftOk = draftName.trim().length >= 2;

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const save = () => {
    if (!draftOk) return;
    updateProfile(draftName, draftAvatar);
    setEditing(false);
    playSound('success');
    toast.success('Perfil actualizado');
  };

  const stats: { label: string; value: string | number }[] = [
    { label: 'XP total', value: xp },
    { label: 'Nivel', value: level },
    { label: 'Racha', value: `${streakDays} ${streakDays === 1 ? 'día' : 'días'}` },
    { label: 'Lecciones', value: completedLessons.length },
    { label: 'Estrellas', value: `${totalStars} ★` },
    { label: 'Ejecuciones', value: totalRuns },
    { label: 'Misiones', value: missionsCompleted(completedLessons) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog" aria-modal="true" aria-label="Perfil del operador">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="hud-panel corners relative max-h-[86dvh] w-full max-w-2xl overflow-y-auto console-scroll"
      >
        <i className="cn" aria-hidden="true" />
        <div className="panel-head">
          <span className="led" aria-hidden="true" />
          <span className="kicker" style={{ fontSize: 10 }}>PERFIL DEL OPERADOR</span>
          <button
            onClick={onClose}
            className="ml-auto flex items-center gap-1 font-code text-[11px] tracking-[0.15em] text-muted-foreground transition-colors hover:text-[var(--cian)] cursor-pointer"
            aria-label="Cerrar perfil"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 py-5 sm:px-6 lg:px-7">
          {/* ---------- identidad ---------- */}
          {!editing ? (
            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <Avatar avatarId={avatarId} size={72} />
              <div className="min-w-0 flex-1 basis-48">
                <h2 className="font-display text-2xl font-bold tracking-[0.05em] break-words">
                  {name.toUpperCase() || 'OPERADOR'}
                </h2>
                <p className="mt-1 font-code text-[11px] tracking-[0.12em] text-muted-foreground">
                  OPERADOR · EN SERVICIO DESDE {formatDate(createdAt).toUpperCase()}
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="font-display text-[13px] tracking-[0.1em] text-[var(--ambar)]">NV. {level}</span>
                  <div className="w-40">
                    <EnergyBar value={intoLevel} max={needed} />
                  </div>
                  <span className="font-code text-[11px] text-muted-foreground tabular-nums">
                    {intoLevel}/{needed} XP
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  setDraftName(name);
                  setDraftAvatar(avatarId);
                  setEditing(true);
                  playSound('click');
                }}
                className="btn-hud btn--ghost shrink-0"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Editar
              </button>
            </div>
          ) : (
            <div>
              <p className="font-code text-[10px] uppercase tracking-[0.3em] text-[var(--cian)]">
                ▸ Editar perfil
              </p>
              <div className="mt-3 flex items-center gap-4">
                <Avatar avatarId={draftAvatar} size={64} />
                <input
                  type="text"
                  value={draftName}
                  maxLength={20}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setDraftName(e.target.value)}
                  aria-label="Nombre del operador"
                  className="min-w-0 flex-1 border border-[var(--linea)] bg-[#050E15] px-4 py-2.5 font-display text-lg tracking-[0.08em] text-foreground focus:border-[var(--cian)] focus:outline-none"
                />
              </div>
              <div className="mt-4 grid grid-cols-8 gap-2 max-sm:grid-cols-4" role="radiogroup" aria-label="Elegir insignia">
                {AVATARS.map((a) => {
                  const sel = a.id === draftAvatar;
                  return (
                    <button
                      key={a.id}
                      role="radio"
                      aria-checked={sel}
                      title={a.label}
                      onClick={() => {
                        setDraftAvatar(a.id);
                        playSound('blip');
                      }}
                      className={`flex items-center justify-center border py-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--cian)] ${
                        sel
                          ? 'border-[var(--cian)] bg-[rgba(0,217,245,0.12)] shadow-[0_0_14px_rgba(0,217,245,0.25)]'
                          : 'border-[var(--linea)] hover:border-[var(--linea-2)]'
                      }`}
                    >
                      <Avatar avatarId={a.id} size={34} />
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex items-center justify-end gap-3">
                <button
                  onClick={() => setEditing(false)}
                  className="btn-hud btn--ghost"
                >
                  Cancelar
                </button>
                <button onClick={save} disabled={!draftOk} className="btn-hud btn--primary">
                  Guardar
                </button>
              </div>
            </div>
          )}

          {/* ---------- estadísticas ---------- */}
          <p className="mt-7 font-code text-[10px] uppercase tracking-[0.3em] text-[var(--ambar)]">
            ▸ Registro de actividad
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2.5 max-sm:grid-cols-2">
            {stats.map((s) => (
              <div key={s.label} className="border border-[var(--linea)] bg-[#050E15] px-3.5 py-3">
                <p className="font-code text-[9px] uppercase tracking-[0.22em] text-muted-foreground">{s.label}</p>
                <p className="mt-1 font-display text-xl font-bold tracking-[0.04em] text-foreground tabular-nums">
                  {s.value}
                </p>
              </div>
            ))}
          </div>

          {/* ---------- logros ---------- */}
          <p className="mt-7 font-code text-[10px] uppercase tracking-[0.3em] text-[var(--ambar)]">
            ▸ Logros · {achievements.length}/{ACHIEVEMENTS.length}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5 max-sm:grid-cols-1">
            {ACHIEVEMENTS.map((a) => {
              const got = achievements.includes(a.id);
              const Icon = got ? a.icon : Lock;
              return (
                <div
                  key={a.id}
                  className={`flex items-center gap-3 border px-3.5 py-3 ${
                    got
                      ? 'border-[rgba(242,184,75,0.45)] bg-[rgba(242,184,75,0.06)]'
                      : 'border-[var(--linea)] bg-[rgba(5,14,21,0.5)] opacity-55'
                  }`}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center border"
                    style={{
                      borderColor: got ? 'rgba(242,184,75,0.5)' : 'var(--linea)',
                      color: got ? 'var(--ambar)' : 'var(--muted)',
                    }}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className={`truncate font-display text-[12.5px] font-bold tracking-[0.06em] ${got ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {a.title.toUpperCase()}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{a.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ---------- sincronización y respaldo ---------- */}
          <SyncSection />
        </div>
      </motion.div>
    </div>
  );
}
