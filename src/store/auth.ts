import { create } from 'zustand';
import { supabase, emailDeUsuario } from '@/lib/supabaseClient';

/**
 * Sesión del usuario (login obligatorio con usuario + contraseña).
 * El perfil (rol, nombre visible) se lee de public.profiles tras entrar.
 *
 * Al cambiar de estudiante en el mismo equipo se reinicia el progreso local
 * antes de sincronizar: el progreso que baja de la nube es el de ESA cuenta,
 * y así dos alumnos nunca mezclan su avance en un PC compartido. Si un
 * mentor inicia sesión, el progreso local no se toca.
 */

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated';
export type Role = 'student' | 'mentor';

interface AuthState {
  status: AuthStatus;
  userId: string | null;
  username: string;
  displayName: string;
  role: Role | null;
  /** Curso del estudiante (su primera inscripción); null en mentores. */
  courseId: string | null;
  /** init ya se ejecutó (evita parpadeos al re-montar) */
  ready: boolean;

  init: () => Promise<void>;
  signIn: (username: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const LS_OWNER = 'codice-auth-owner';

/** Reinicia el estado local del juego si el equipo era de otro estudiante. */
async function prepararEquipoPara(userId: string, role: Role): Promise<void> {
  if (role !== 'student') return;
  let anterior: string | null = null;
  try {
    anterior = localStorage.getItem(LS_OWNER);
  } catch {
    /* sin localStorage */
  }
  if (anterior && anterior !== userId) {
    // Equipo de otro alumno: estado de fábrica; su nube le devuelve lo suyo
    const { useProgress } = await import('@/store/progress');
    const { useProfile } = await import('@/store/profile');
    useProgress.getState().resetProgress();
    useProfile.getState().resetProfile();
  }
  try {
    localStorage.setItem(LS_OWNER, userId);
  } catch {
    /* sin localStorage */
  }
}

async function cargarPerfil(userId: string): Promise<{ username: string; displayName: string; role: Role } | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('username, display_name, role')
    .eq('id', userId)
    .single();
  if (error || !data) return null;
  return { username: data.username, displayName: data.display_name, role: data.role as Role };
}

/** Primera inscripción del estudiante (hoy hay un solo curso activo). */
async function cargarCurso(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from('enrollments')
    .select('course_id')
    .eq('student_id', userId)
    .order('enrolled_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  return data?.course_id ?? null;
}

export const useAuth = create<AuthState>()((set, get) => ({
  status: 'loading',
  userId: null,
  username: '',
  displayName: '',
  role: null,
  courseId: null,
  ready: false,

  init: async () => {
    if (get().ready) return;
    set({ ready: true });

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const perfil = await cargarPerfil(session.user.id);
      if (perfil) {
        await prepararEquipoPara(session.user.id, perfil.role);
        const courseId = perfil.role === 'student' ? await cargarCurso(session.user.id) : null;
        set({ status: 'authenticated', userId: session.user.id, courseId, ...perfil });
      } else {
        // sesión válida pero sin perfil (cuenta a medio crear): fuera
        await supabase.auth.signOut();
        set({ status: 'anonymous' });
      }
    } else {
      set({ status: 'anonymous' });
    }

    // reaccionar a cierres de sesión (revocación, otra pestaña)
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        set({ status: 'anonymous', userId: null, username: '', displayName: '', role: null, courseId: null });
      }
    });
  },

  /** Devuelve null si entró, o el mensaje de error para mostrar. */
  signIn: async (username, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailDeUsuario(username),
      password,
    });
    if (error || !data.user) return 'Usuario o contraseña incorrectos.';

    const perfil = await cargarPerfil(data.user.id);
    if (!perfil) {
      await supabase.auth.signOut();
      return 'Tu cuenta no tiene perfil todavía. Avísale a tu mentor.';
    }
    await prepararEquipoPara(data.user.id, perfil.role);
    const courseId = perfil.role === 'student' ? await cargarCurso(data.user.id) : null;
    set({ status: 'authenticated', userId: data.user.id, courseId, ...perfil });
    return null;
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ status: 'anonymous', userId: null, username: '', displayName: '', role: null, courseId: null });
  },
}));
