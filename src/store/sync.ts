import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SYNC_API_URLS } from '@/lib/appMeta';
import {
  buildPayload,
  generateSyncCode,
  mergeAndApply,
  validPayload,
  type SyncPayload,
} from '@/lib/syncProtocol';

/**
 * Sincronización en la nube del progreso, con «código de operador».
 * Sin cuentas ni correos: el código ES la llave. Quien lo tenga, lee
 * y escribe el progreso — hay que guardarlo como una contraseña.
 *
 * Servidor: Cloudflare Worker + KV (ver workers/). La URL se configura
 * en appMeta.SYNC_API_URLS o en caliente con localStorage 'codice-sync-url'.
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

function apiBase(): string | null {
  try {
    const override = localStorage.getItem('codice-sync-url');
    if (override) return override.replace(/\/+$/, '');
  } catch {
    /* sin localStorage */
  }
  return SYNC_API_URLS[0]?.replace(/\/+$/, '') ?? null;
}

async function http(method: 'GET' | 'PUT', url: string, body?: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method,
      body,
      cache: 'no-store',
      signal: ctrl.signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
    });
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
        const base = apiBase();
        if (!base) {
          set({ status: 'error', lastError: 'Servidor de sincronización no configurado' });
          return false;
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          set({ status: 'offline' });
          return false;
        }
        set({ status: 'syncing', lastError: null });
        try {
          // 1) bajar remoto (puede no existir aún)
          let remote: SyncPayload | null = null;
          const resGet = await http('GET', `${base}/sync/${code}`);
          if (resGet.ok) {
            const raw: unknown = await resGet.json();
            if (validPayload(raw)) remote = raw;
          } else if (resGet.status !== 404) {
            throw new Error(`HTTP ${resGet.status}`);
          }

          // 2) fusionar y aplicar (nunca pierde datos)
          const merged = remote ? mergeAndApply(remote, deviceId) : buildPayload(deviceId);

          // 3) subir el resultado fusionado
          const resPut = await http('PUT', `${base}/sync/${code}`, JSON.stringify(merged));
          if (!resPut.ok) throw new Error(`HTTP ${resPut.status}`);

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
