import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/lib/appMeta';
import {
  buildPayload,
  generateSyncCode,
  mergeAndApply,
  validPayload,
} from '@/lib/syncProtocol';

/**
 * Sincronización en la nube del progreso, con «código de operador».
 * Sin cuentas ni correos: el código ES la llave. Quien lo tenga, lee
 * y escribe el progreso — hay que guardarlo como una contraseña.
 *
 * Servidor: Supabase (Postgres + PostgREST). Las tablas están cerradas
 * con RLS; la app solo llama las RPC sync_pull/sync_push con la
 * publishable key (ver supabase/migrations/0001_init.sql). Se puede
 * apuntar a otro proyecto en caliente: localStorage 'codice-sync-url'
 * y 'codice-sync-key'.
 */

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'offline' | 'error';

interface SyncState {
  linked: boolean;
  code: string | null;
  deviceId: string;
  status: SyncStatus;
  lastSyncedAt: number | null;
  lastError: string | null;

  link: (existingCode?: string) => string;
  unlink: () => void;
  /** Baja, fusiona (sin perder nada) y re-sube el resultado. */
  syncNow: (silent?: boolean) => Promise<boolean>;
}

const FETCH_TIMEOUT_MS = 10000;

function lsOverride(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null; // sin localStorage
  }
}

function supabaseConfig(): { url: string; key: string } {
  const url = (lsOverride('codice-sync-url') ?? SUPABASE_URL).replace(/\/+$/, '');
  const key = lsOverride('codice-sync-key') ?? SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Sincronización no configurada');
  return { url, key };
}

/** Fila que devuelve sync_pull: perfil + blob de progreso (SyncPayload). */
interface PullRow {
  data?: unknown;
}

async function rpc(fn: 'sync_pull' | 'sync_push', args: Record<string, unknown>): Promise<unknown> {
  const { url, key } = supabaseConfig();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      cache: 'no-store',
      signal: ctrl.signal,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

export const useSync = create<SyncState>()(
  persist(
    (set, get) => ({
      linked: false,
      code: null,
      deviceId: crypto.randomUUID(),
      status: 'idle',
      lastSyncedAt: null,
      lastError: null,

      link: (existingCode) => {
        const code = existingCode ?? generateSyncCode();
        set({ linked: true, code });
        return code;
      },

      unlink: () => set({ linked: false, code: null, status: 'idle', lastError: null }),

      syncNow: async (silent = false) => {
        const { linked, code, deviceId, status } = get();
        if (!linked || !code || status === 'syncing') return false;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          set({ status: 'offline' });
          return false;
        }
        set({ status: 'syncing', lastError: null });
        try {
          // 1) bajar remoto (null si el código aún no existe en la nube)
          const row = (await rpc('sync_pull', { p_code: code })) as PullRow | null;
          const remote = row && validPayload(row.data) ? row.data : null;

          // 2) fusionar y aplicar (nunca pierde datos)
          const merged = remote ? mergeAndApply(remote, deviceId) : buildPayload(deviceId);

          // 3) subir el resultado fusionado; nombre/avatar van también como
          //    columnas y el servidor los protege con su propio timestamp
          await rpc('sync_push', {
            p_code: code,
            p_name: merged.profile.name,
            p_avatar: merged.profile.avatarId,
            p_data: merged,
            p_name_avatar_updated_at: new Date(merged.updatedAt).toISOString(),
          });

          set({ status: 'ok', lastSyncedAt: Date.now() });
          if (!silent) setTimeout(() => set((s) => (s.status === 'ok' ? { status: 'idle' } : s)), 5000);
          return true;
        } catch (e) {
          set({
            status: silent ? 'idle' : 'error',
            lastError: e instanceof Error ? e.message : 'error de red',
          });
          return false;
        }
      },
    }),
    {
      name: 'codice-sync',
      partialize: (s) => ({
        linked: s.linked,
        code: s.code,
        deviceId: s.deviceId,
        lastSyncedAt: s.lastSyncedAt,
      }),
    }
  )
);
