import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Perfil del operador: nombre, insignia, intro vista y logros.
 * Store separado de 'codice-progress' (que no se toca).
 */
interface ProfileState {
  name: string;
  avatarId: string;
  createdAt: string | null;
  seenIntro: boolean;
  achievements: string[];

  completeIntro: (name: string, avatarId: string) => void;
  updateProfile: (name: string, avatarId: string) => void;
  unlock: (ids: string[]) => void;
}

export const useProfile = create<ProfileState>()(
  persist(
    (set, get) => ({
      name: '',
      avatarId: 'nucleo',
      createdAt: null,
      seenIntro: false,
      achievements: [],

      completeIntro: (name, avatarId) =>
        set({
          name: name.trim(),
          avatarId,
          createdAt: get().createdAt ?? new Date().toISOString(),
          seenIntro: true,
        }),

      updateProfile: (name, avatarId) => set({ name: name.trim(), avatarId }),

      unlock: (ids) =>
        set((s) => ({ achievements: [...new Set([...s.achievements, ...ids])] })),
    }),
    { name: 'codice-profile' }
  )
);
