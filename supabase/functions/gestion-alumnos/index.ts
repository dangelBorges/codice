// Edge Function «gestion-alumnos» — Códice
//
// Crea cuentas de estudiante y restablece sus contraseñas. Es la única vía:
// crear usuarios requiere la service_role key, que vive solo aquí (secretos
// de la función), jamás en el cliente. Solo pueden llamarla mentores.
//
// POST /functions/v1/gestion-alumnos
//   { accion: 'crear', username, password, display_name, course_id }
//   { accion: 'restablecer', student_id, password }
//
// Los estudiantes no tienen correo real: se sintetiza uno interno
// (<username>@alumnos.codice.app) porque Supabase Auth lo exige. Nunca se
// envían correos (email_confirm: true desde el alta).

import { createClient } from 'jsr:@supabase/supabase-js@2';

const DOMINIO_INTERNO = 'alumnos.codice.app';
const USERNAME_RE = /^[a-z0-9_.-]{3,24}$/;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'método no permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 1) autenticar al llamante con SU token
  const authHeader = req.headers.get('Authorization') ?? '';
  const comoLlamante = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: errUser } = await comoLlamante.auth.getUser();
  if (errUser || !user) return json({ error: 'no autenticado' }, 401);

  // 2) comprobar que es mentor (con service_role, sin depender de RLS)
  const admin = createClient(url, serviceKey);
  const { data: perfil } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();
  if (perfil?.role !== 'mentor') return json({ error: 'solo mentores' }, 403);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'JSON no válido' }, 400);
  }

  // ---------- crear estudiante ----------
  if (body.accion === 'crear') {
    const username = String(body.username ?? '').toLowerCase().trim();
    const password = String(body.password ?? '');
    const displayName = String(body.display_name ?? '').trim();
    const courseId = String(body.course_id ?? '').trim();

    if (!USERNAME_RE.test(username)) {
      return json({ error: 'usuario no válido (3-24: minúsculas, números, _ . -)' }, 400);
    }
    if (password.length < 6) return json({ error: 'contraseña de al menos 6 caracteres' }, 400);
    if (!displayName) return json({ error: 'falta el nombre visible' }, 400);

    const { data: curso } = await admin
      .from('courses').select('id').eq('id', courseId).eq('active', true).single();
    if (!curso) return json({ error: 'curso no válido' }, 400);

    const { data: creado, error: errCrear } = await admin.auth.admin.createUser({
      email: `${username}@${DOMINIO_INTERNO}`,
      password,
      email_confirm: true,
      user_metadata: { username },
    });
    if (errCrear) {
      const dup = errCrear.message.toLowerCase().includes('already');
      return json({ error: dup ? 'ese nombre de usuario ya existe' : errCrear.message }, dup ? 409 : 500);
    }

    const { error: errPerfil } = await admin.from('profiles').insert({
      id: creado.user.id,
      username,
      display_name: displayName,
      role: 'student',
      created_by: user.id,
    });
    if (errPerfil) {
      await admin.auth.admin.deleteUser(creado.user.id); // rollback
      return json({ error: errPerfil.message }, 500);
    }

    const { error: errInsc } = await admin.from('enrollments').insert({
      student_id: creado.user.id,
      course_id: courseId,
    });
    if (errInsc) {
      await admin.auth.admin.deleteUser(creado.user.id); // rollback
      return json({ error: errInsc.message }, 500);
    }

    return json({ ok: true, student_id: creado.user.id, username });
  }

  // ---------- restablecer contraseña ----------
  if (body.accion === 'restablecer') {
    const studentId = String(body.student_id ?? '');
    const password = String(body.password ?? '');
    if (password.length < 6) return json({ error: 'contraseña de al menos 6 caracteres' }, 400);

    // solo puede tocar a alumnos que él creó
    const { data: alumno } = await admin
      .from('profiles')
      .select('id')
      .eq('id', studentId)
      .eq('created_by', user.id)
      .single();
    if (!alumno) return json({ error: 'ese estudiante no es tuyo' }, 403);

    const { error: errPass } = await admin.auth.admin.updateUserById(studentId, { password });
    if (errPass) return json({ error: errPass.message }, 500);
    return json({ ok: true });
  }

  return json({ error: 'acción desconocida' }, 400);
});
