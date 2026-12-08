import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/store/auth';
import { buildPayload, mergeAndApply, validPayload } from '@/lib/syncProtocol';

/**
 * Sincronización del progreso en la nube (Supabase, con sesión).
 *
 * El progreso vive en public.course_progress, una fila por (estudiante,
 * curso). RLS garantiza que cada quien solo lee/escribe la suya; la
 * fusión monótona (lib/syncProtocol.ts) sigue ocurriendo en el cliente:
 * bajar → fusionar sin perder nada → subir el resultado.
 *
 * Solo sincronizan los estudiantes (los mentores no tienen progreso).
 */

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'offline' | 'error';

interface SyncState {
  deviceId: string;
  status: SyncStatus;
  lastSyncedAt: number | null;
  lastError: string | null;

  /** Baja, fusiona (sin perder nada) y re-sube el resultado. */
  syncNow: (silent?: boolean) => Promise<boolean>;
}

export const useSync = create<SyncState>()(
  persist(
    (set, get) => ({
      deviceId: crypto.randomUUID(),
      status: 'idle',
      lastSyncedAt: null,
      lastError: null,

      syncNow: async (silent = false) => {
        const { deviceId, status } = get();
        if (status === 'syncing') return false;

        const { status: authStatus, userId, role, courseId } = useAuth.getState();
        if (authStatus !== 'authenticated' || !userId || role !== 'student' || !courseId) {
          return false;
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          set({ status: 'offline' });
          return false;
        }

        set({ status: 'syncing', lastError: null });
        try {
          // 1) bajar remoto (puede no existir aún: primer sync de la cuenta)
          const { data: fila, error: errPull } = await supabase
            .from('course_progress')
            .select('data')
            .eq('student_id', userId)
            .eq('course_id', courseId)
            .maybeSingle();
          if (errPull) throw new Error(errPull.message);
          const remote = fila && validPayload(fila.data) ? fila.data : null;

          // 2) fusionar y aplicar (nunca pierde datos)
          const merged = remote ? mergeAndApply(remote, deviceId) : buildPayload(deviceId);

          // 3) subir el resultado fusionado
          const { error: errPush } = await supabase
            .from('course_progress')
            .upsert({
              student_id: userId,
              course_id: courseId,
              data: merged,
              updated_at: new Date().toISOString(),
            });
          if (errPush) throw new Error(errPush.message);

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
        deviceId: s.deviceId,
        lastSyncedAt: s.lastSyncedAt,
      }),
    }
  )
);
