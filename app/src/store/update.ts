import { create } from 'zustand';
import {
  activeContentVersion,
  readStoredPack,
  storePack,
} from '@/content/registry';
import { parseContentPack } from '@/content/validate';
import { CONTENT_UPDATE_URLS } from '@/lib/appMeta';

/**
 * Actualizaciones de CONTENIDO (misiones, lecciones, ejercicios).
 * El motor (exe) no cambia: solo se descarga un pack JSON validado.
 *
 * Flujo: check() → manifiesto { version, pack } → si version > activa,
 * descarga pack → valida → guarda en localStorage → 'downloaded'.
 * El pack se aplica en el siguiente arranque (o al pulsar "Reiniciar").
 */

export interface ContentManifest {
  version: number;
  /** Ruta relativa al manifiesto (p. ej. "pack.json") o URL absoluta. */
  pack: string;
  notes?: string;
  /** Versión mínima de la app que puede aplicar el pack. */
  minApp?: string;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'uptodate'
  | 'downloaded'
  | 'offline'
  | 'error';

interface UpdateState {
  status: UpdateStatus;
  /** Versión de contenido activa ahora mismo. */
  activeVersion: number;
  /** Versión encontrada en el servidor (si es mayor). */
  remoteVersion: number | null;
  /** Hay un pack descargado pendiente de aplicar al reiniciar. */
  pendingRestart: boolean;
  lastError: string | null;
  check: (manual?: boolean) => Promise<void>;
  markApplied: () => void;
}

/** URLs donde buscar el manifiesto, en orden. La primera que responda bien gana. */
function manifestUrls(): string[] {
  const urls: string[] = [];
  try {
    const override = localStorage.getItem('codice-update-url');
    if (override) urls.push(override);
  } catch {
    /* sin localStorage */
  }
  // Hosting del padre (GitHub Pages u otro). Se define en appMeta.
  urls.push(...CONTENT_UPDATE_URLS);
  // Versión web: mismo origen que la app.
  urls.push('content/manifest.json');
  return urls;
}

const FETCH_TIMEOUT_MS = 9000;

async function fetchJson(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function validManifest(raw: unknown): ContentManifest | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.version !== 'number' || o.version < 1) return null;
  if (typeof o.pack !== 'string' || !o.pack) return null;
  return { version: o.version, pack: o.pack, notes: typeof o.notes === 'string' ? o.notes : undefined, minApp: typeof o.minApp === 'string' ? o.minApp : undefined };
}

function resolvePackUrl(manifestUrl: string, pack: string): string {
  if (/^https?:\/\//i.test(pack)) return pack;
  return manifestUrl.replace(/[^/]*$/, '') + pack;
}

export const useUpdate = create<UpdateState>((set, get) => ({
  status: 'idle',
  activeVersion: activeContentVersion,
  remoteVersion: null,
  pendingRestart: false,
  lastError: null,

  markApplied: () => set({ pendingRestart: false, status: 'idle', remoteVersion: null }),

  check: async (manual = false) => {
    if (get().status === 'checking') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      set({ status: 'offline' });
      if (manual) setTimeout(() => set((s) => (s.status === 'offline' ? { status: 'idle' } : s)), 4000);
      return;
    }
    set({ status: 'checking', lastError: null });
    try {
      let lastErr: unknown = null;
      for (const url of manifestUrls()) {
        try {
          const manifest = validManifest(await fetchJson(url));
          if (!manifest) throw new Error('manifiesto inválido');

          // ¿Ya lo tenemos? (activo o descargado)
          const stored = readStoredPack();
          const bestKnown = Math.max(get().activeVersion, stored?.version ?? 0);
          if (manifest.version <= bestKnown) {
            set({ status: 'uptodate', remoteVersion: null });
            if (manual) setTimeout(() => set((s) => (s.status === 'uptodate' ? { status: 'idle' } : s)), 4000);
            return;
          }

          const pack = parseContentPack(await fetchJson(resolvePackUrl(url, manifest.pack)));
          if (!pack || pack.version !== manifest.version) throw new Error('pack inválido o incompleto');

          storePack(pack);
          set({ status: 'downloaded', remoteVersion: pack.version, pendingRestart: true });
          return;
        } catch (e) {
          lastErr = e;
        }
      }
      // Ninguna URL respondió: si es automático, silencio total.
      if (manual) {
        set({ status: 'error', lastError: lastErr instanceof Error ? lastErr.message : 'sin conexión con el servidor' });
        setTimeout(() => set((s) => (s.status === 'error' ? { status: 'idle' } : s)), 5000);
      } else {
        set({ status: 'idle' });
      }
    } catch (e) {
      set({ status: manual ? 'error' : 'idle', lastError: e instanceof Error ? e.message : null });
    }
  },
}));
