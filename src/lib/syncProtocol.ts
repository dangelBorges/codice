import { useProgress } from '@/store/progress';
import { useProfile } from '@/store/profile';

/**
 * Protocolo de sincronización del progreso (nube y QR usan el mismo).
 *
 * El payload es monótono: la fusión NUNCA pierde datos.
 *  - completedLessons / achievements → unión
 *  - xp / streakDays / totalRuns     → máximo
 *  - lessonStars                     → máximo por lección
 *  - lastActiveDay                   → el más reciente
 *  - startedAt / createdAt           → el más antiguo
 *  - nombre / insignia               → del lado con updatedAt más reciente
 */

export interface SyncPayload {
  v: 1;
  updatedAt: number;
  deviceId: string;
  progress: {
    xp: number;
    completedLessons: string[];
    lessonStars?: Record<string, number>;
    streakDays: number;
    lastActiveDay: string | null;
    totalRuns: number;
    startedAt: string | null;
  };
  profile: {
    name: string;
    avatarId: string;
    createdAt: string | null;
    seenIntro: boolean;
    achievements: string[];
  };
}

export function buildPayload(deviceId: string): SyncPayload {
  const p = useProgress.getState();
  const f = useProfile.getState();
  return {
    v: 1,
    updatedAt: Date.now(),
    deviceId,
    progress: {
      xp: p.xp,
      completedLessons: p.completedLessons,
      lessonStars: p.lessonStars,
      streakDays: p.streakDays,
      lastActiveDay: p.lastActiveDay,
      totalRuns: p.totalRuns,
      startedAt: p.startedAt,
    },
    profile: {
      name: f.name,
      avatarId: f.avatarId,
      createdAt: f.createdAt,
      seenIntro: f.seenIntro,
      achievements: f.achievements,
    },
  };
}

export function validPayload(raw: unknown): raw is SyncPayload {
  if (typeof raw !== 'object' || raw === null) return false;
  const o = raw as Record<string, unknown>;
  if (o.v !== 1 || typeof o.updatedAt !== 'number') return false;
  const pr = o.progress as Record<string, unknown> | undefined;
  const pf = o.profile as Record<string, unknown> | undefined;
  if (!pr || !pf) return false;
  return (
    typeof pr.xp === 'number' &&
    Array.isArray(pr.completedLessons) &&
    pr.completedLessons.every((x) => typeof x === 'string') &&
    typeof pr.streakDays === 'number' &&
    typeof pr.totalRuns === 'number' &&
    typeof pf.name === 'string' &&
    typeof pf.avatarId === 'string' &&
    Array.isArray(pf.achievements) &&
    pf.achievements.every((x) => typeof x === 'string')
  );
}

const strMax = (a: string | null, b: string | null): string | null =>
  !a ? b : !b ? a : a > b ? a : b;
const strMin = (a: string | null, b: string | null): string | null =>
  !a ? b : !b ? a : a < b ? a : b;

function mergeStars(
  a: Record<string, number> | undefined,
  b: Record<string, number> | undefined
): Record<string, number> {
  const out: Record<string, number> = { ...(a ?? {}) };
  for (const [id, stars] of Object.entries(b ?? {})) {
    if (typeof stars === 'number' && Number.isFinite(stars)) {
      out[id] = Math.max(out[id] ?? 0, stars);
    }
  }
  return out;
}

/**
 * Fusiona el payload remoto con el estado local y APLICA el resultado
 * a los stores. Devuelve el payload fusionado (para re-subirlo).
 */
export function mergeAndApply(remote: SyncPayload, deviceId: string): SyncPayload {
  const local = buildPayload(deviceId);
  // Identidad (nombre + insignia) como unidad: gana el lado que TIENE
  // nombre; si ambos tienen, el de updatedAt más reciente.
  const pickRemoteIdentity =
    !!remote.profile.name && (!local.profile.name || remote.updatedAt > local.updatedAt);

  const merged: SyncPayload = {
    v: 1,
    updatedAt: Date.now(),
    deviceId,
    progress: {
      xp: Math.max(local.progress.xp, remote.progress.xp),
      completedLessons: [...new Set([...local.progress.completedLessons, ...remote.progress.completedLessons])],
      lessonStars: mergeStars(local.progress.lessonStars, remote.progress.lessonStars),
      streakDays: Math.max(local.progress.streakDays, remote.progress.streakDays),
      lastActiveDay: strMax(local.progress.lastActiveDay, remote.progress.lastActiveDay),
      totalRuns: Math.max(local.progress.totalRuns, remote.progress.totalRuns),
      startedAt: strMin(local.progress.startedAt, remote.progress.startedAt),
    },
    profile: {
      name: pickRemoteIdentity ? remote.profile.name : local.profile.name,
      avatarId: pickRemoteIdentity ? remote.profile.avatarId : local.profile.avatarId,
      createdAt: strMin(local.profile.createdAt, remote.profile.createdAt),
      seenIntro: local.profile.seenIntro || remote.profile.seenIntro,
      achievements: [...new Set([...local.profile.achievements, ...remote.profile.achievements])],
    },
  };

  useProgress.setState(merged.progress);
  useProfile.setState(merged.profile);
  return merged;
}
