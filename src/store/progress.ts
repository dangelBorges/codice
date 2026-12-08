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
  streakDays: number;
  lastActiveDay: string | null;
  totalRuns: number;
  startedAt: string | null;

  completeLesson: (lessonId: string, xp: number) => { alreadyDone: boolean };
  registerRun: () => void;
  touchStreak: () => void;
  exportReport: () => void;
  /** Estado de fábrica (al cambiar de estudiante en el equipo). */
  resetProgress: () => void;
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      xp: 0,
      completedLessons: [],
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

      exportReport: () => {
        const s = get();
        const { level } = levelFromXp(s.xp);
        const report = {
          plataforma: 'Códice',
          generado: new Date().toISOString(),
          nivel: level,
          xp_total: s.xp,
          racha_dias: s.streakDays,
          ultima_actividad: s.lastActiveDay,
          lecciones_completadas: s.completedLessons,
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
