import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** XP necesario para pasar del nivel n al n+1: crece suavemente. */
export function xpForLevel(level: number): number {
  return 80 + (level - 1) * 40;
}

export function levelFromXp(xp: number): { level: number; intoLevel: number; needed: number } {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level++;
  }
  return { level, intoLevel: remaining, needed: xpForLevel(level) };
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface ProgressState {
  xp: number;
  completedLessons: string[];
  /** Mejor marca de estrellas por lección (1–3, monótona). */
  lessonStars: Record<string, number>;
  streakDays: number;
  lastActiveDay: string | null;
  totalRuns: number;
  startedAt: string | null;

  completeLesson: (lessonId: string, xp: number) => { alreadyDone: boolean };
  recordLessonStars: (lessonId: string, stars: number) => { previous: number; current: number; improved: boolean };
  registerRun: () => void;
  touchStreak: () => void;
  exportReport: () => void;
  /** Estado de fábrica (al cambiar de estudiante en el equipo). */
  resetProgress: () => void;
}

/** Estrellas de una lección: las partidas antiguas sin registro valen 1 si ya estaba completada. */
export function starsOf(
  lessonStars: Record<string, number> | undefined,
  completedLessons: string[],
  lessonId: string
): number {
  return lessonStars?.[lessonId] ?? (completedLessons.includes(lessonId) ? 1 : 0);
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      xp: 0,
      completedLessons: [],
      lessonStars: {},
      streakDays: 0,
      lastActiveDay: null,
      totalRuns: 0,
      startedAt: null,

      touchStreak: () => {
        const today = todayStr();
        const { lastActiveDay, streakDays } = get();
        if (lastActiveDay === today) return;
        if (lastActiveDay === yesterdayStr()) {
          set({ streakDays: streakDays + 1, lastActiveDay: today });
        } else {
          set({ streakDays: 1, lastActiveDay: today });
        }
      },

      registerRun: () => set((s) => ({ totalRuns: s.totalRuns + 1 })),

      resetProgress: () =>
        set({
          xp: 0,
          completedLessons: [],
          lessonStars: {},
          streakDays: 0,
          lastActiveDay: null,
          totalRuns: 0,
          startedAt: null,
        }),

      completeLesson: (lessonId, xp) => {
        const { completedLessons } = get();
        get().touchStreak();
        if (completedLessons.includes(lessonId)) {
          return { alreadyDone: true };
        }
        set((s) => ({
          completedLessons: [...s.completedLessons, lessonId],
          xp: s.xp + xp,
          startedAt: s.startedAt ?? new Date().toISOString(),
        }));
        return { alreadyDone: false };
      },

      recordLessonStars: (lessonId, stars) => {
        const clamped = Math.max(1, Math.min(3, Math.floor(stars)));
        const previous = get().lessonStars[lessonId] ?? 0;
        const current = Math.max(previous, clamped);
        if (current !== previous) {
          set((s) => ({ lessonStars: { ...s.lessonStars, [lessonId]: current } }));
        }
        return { previous, current, improved: current > previous };
      },

      exportReport: () => {
        const s = get();
        const { level } = levelFromXp(s.xp);
        const report = {
          plataforma: 'Códice',
          generado: new Date().toISOString(),
          nivel: level,
          xp_total: s.xp,
          estrellas_total: Object.values(s.lessonStars).reduce((a, b) => a + b, 0),
          racha_dias: s.streakDays,
          ultima_actividad: s.lastActiveDay,
          lecciones_completadas: s.completedLessons,
          estrellas_por_leccion: s.lessonStars,
          ejecuciones_de_codigo: s.totalRuns,
        };
        const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `codice-progreso-${todayStr()}.json`;
        a.click();
        URL.revokeObjectURL(url);
      },
    }),
    { name: 'codice-progress' }
  )
);
