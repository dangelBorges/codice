import {
  Cpu, Database, Flag, Flame, Package, Play, Radio, Shield, Sparkles, Swords, Zap,
  type LucideIcon,
} from 'lucide-react';
import { mundo1 } from '@/content/registry';
import { levelFromXp } from '@/store/progress';

/** Datos del progreso que los logros pueden consultar. */
export interface AchievementCtx {
  xp: number;
  level: number;
  lessons: number;
  streak: number;
  runs: number;
  completedLessons: string[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  check: (ctx: AchievementCtx) => boolean;
}

function missionLessonIds(missionId: string): string[] {
  for (const z of mundo1.zones) {
    for (const m of z.missions) {
      if (m.id === missionId) return m.lessons.map((l) => l.id);
    }
  }
  return [];
}

function zoneLessonIds(zoneId: string): string[] {
  return (
    mundo1.zones
      .find((z) => z.id === zoneId)
      ?.missions.flatMap((m) => m.lessons.map((l) => l.id)) ?? []
  );
}

const allDone = (ctx: AchievementCtx, ids: string[]) =>
  ids.length > 0 && ids.every((id) => ctx.completedLessons.includes(id));

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'senal-inicial',
    title: 'Primera señal',
    description: 'Completa tu primera lección.',
    icon: Radio,
    check: (c) => c.lessons >= 1,
  },
  {
    id: 'diez-registros',
    title: 'Diez registros',
    description: 'Completa 10 lecciones del Códice.',
    icon: Database,
    check: (c) => c.lessons >= 10,
  },
  {
    id: 'treinta-registros',
    title: 'Treinta registros',
    description: 'Completa 30 lecciones del Códice.',
    icon: Database,
    check: (c) => c.lessons >= 30,
  },
  {
    id: 'mision-cumplida',
    title: 'Misión cumplida',
    description: 'Completa la misión «El Archivo Inicial».',
    icon: Flag,
    check: (c) => allDone(c, missionLessonIds('m1-pergamino')),
  },
  {
    id: 'sala-maquinas',
    title: 'Sala de Máquinas restaurada',
    description: 'Completa todas las lecciones del Sector 0.',
    icon: Cpu,
    check: (c) => allDone(c, zoneLessonIds('zona-0a')),
  },
  {
    id: 'primer-jefe',
    title: 'El primer jefe',
    description: 'Supera la batalla de jefe del Sector 1A.',
    icon: Swords,
    check: (c) => allDone(c, missionLessonIds('m4-mercader')),
  },
  {
    id: 'sector-1a',
    title: 'Sector 1A restaurado',
    description: 'Completa todas las lecciones del Sector 1A.',
    icon: Shield,
    check: (c) => allDone(c, zoneLessonIds('zona-1a')),
  },
  {
    id: 'guardian-puerta',
    title: 'Guardián de la Puerta',
    description: 'Supera la batalla de jefe del Sector 1B.',
    icon: Swords,
    check: (c) => allDone(c, missionLessonIds('m8-guardian')),
  },
  {
    id: 'sector-1b',
    title: 'Sector 1B restaurado',
    description: 'Completa todas las lecciones del Sector 1B.',
    icon: Shield,
    check: (c) => allDone(c, zoneLessonIds('zona-1b')),
  },
  {
    id: 'inventario-vivo',
    title: 'Inventario con vida',
    description: 'Supera la batalla de jefe del Sector 1C.',
    icon: Package,
    check: (c) => allDone(c, missionLessonIds('m13-inventario-v1')),
  },
  {
    id: 'sector-1c',
    title: 'Sector 1C restaurado',
    description: 'Completa todas las lecciones del Sector 1C.',
    icon: Shield,
    check: (c) => allDone(c, zoneLessonIds('zona-1c')),
  },
  {
    id: 'nivel-5',
    title: 'Operador nivel 5',
    description: 'Alcanza el nivel 5.',
    icon: Zap,
    check: (c) => c.level >= 5,
  },
  {
    id: 'nivel-10',
    title: 'Operador nivel 10',
    description: 'Alcanza el nivel 10.',
    icon: Zap,
    check: (c) => c.level >= 10,
  },
  {
    id: 'mil-xp',
    title: 'Mil puntos de señal',
    description: 'Acumula 1000 XP.',
    icon: Sparkles,
    check: (c) => c.xp >= 1000,
  },
  {
    id: 'racha-3',
    title: 'Tres días seguidos',
    description: 'Estudia 3 días en racha.',
    icon: Flame,
    check: (c) => c.streak >= 3,
  },
  {
    id: 'racha-7',
    title: 'Semana en llamas',
    description: 'Estudia 7 días en racha.',
    icon: Flame,
    check: (c) => c.streak >= 7,
  },
  {
    id: 'diez-ejecuciones',
    title: 'Manos en el teclado',
    description: 'Ejecuta código 10 veces.',
    icon: Play,
    check: (c) => c.runs >= 10,
  },
  {
    id: 'cincuenta-ejecuciones',
    title: 'Motor en caliente',
    description: 'Ejecuta código 50 veces.',
    icon: Cpu,
    check: (c) => c.runs >= 50,
  },
];

export function buildCtx(p: {
  xp: number;
  completedLessons: string[];
  streakDays: number;
  totalRuns: number;
}): AchievementCtx {
  return {
    xp: p.xp,
    level: levelFromXp(p.xp).level,
    lessons: p.completedLessons.length,
    streak: p.streakDays,
    runs: p.totalRuns,
    completedLessons: p.completedLessons,
  };
}

/** Logros ganados que aún no estaban desbloqueados. */
export function evaluateAchievements(
  ctx: AchievementCtx,
  unlocked: string[]
): Achievement[] {
  return ACHIEVEMENTS.filter((a) => !unlocked.includes(a.id) && a.check(ctx));
}
