import { createClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/lib/appMeta';

/**
 * Cliente de Supabase (Auth + PostgREST con RLS).
 * La publishable key es pública por diseño; la seguridad la dan las
 * políticas RLS (ver supabase/migrations/0002_usuarios_cursos.sql).
 *
 * Las cuentas no usan correo real: Supabase Auth exige un email, así que
 * se sintetiza <usuario>@alumnos.codice.app (mismo dominio para alumnos
 * y mentores; el rol vive en profiles). Nunca se envían correos.
 */
export const DOMINIO_CUENTAS = 'alumnos.codice.app';

export const emailDeUsuario = (username: string): string =>
  `${username.toLowerCase().trim()}@${DOMINIO_CUENTAS}`;

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    // sesión persistente en localStorage + renovación automática del token:
    // tras el primer login, la app puede abrirse sin internet
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false, // sin OAuth ni magic links
  },
});
