import { useProgress } from '@/store/progress';
import { useProfile } from '@/store/profile';

/**
 * Protocolo de sincronización del progreso (nube y QR usan el mismo).
 *
 * El payload es monótono: la fusión NUNCA pierde datos.
 *  - completedLessons / achievements → unión
 *  - xp / streakDays / totalRuns     → máximo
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

/** Alfabeto sin caracteres ambiguos (0/O, 1/I/L, U/V). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTWXYZ23456789';

export function generateSyncCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]);
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export const SYNC_CODE_RE = /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

export function normalizeSyncCode(input: string): string | null {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 12) return null;
  const code = `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
  return SYNC_CODE_RE.test(code) ? code : null;
}
