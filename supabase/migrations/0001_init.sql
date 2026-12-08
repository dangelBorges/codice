-- Códice · Esquema inicial multi-estudiante (Supabase reemplaza al Worker de Cloudflare)
--
-- Modelo de seguridad (sin cuentas, igual que el Worker):
--   · El código de operador (XXXX-XXXX-XXXX) es la única llave de sincronización.
--   · Las tablas quedan cerradas con RLS (sin políticas = acceso directo denegado).
--   · Todo acceso pasa por las funciones RPC security definer, que solo operan
--     sobre la fila del código presentado. Nadie puede listar estudiantes ajenos.

create table public.students (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    check (code ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  name text not null default '',
  avatar text not null default '',
  -- timestamp para la fusión monótona de nombre/avatar (gana el más reciente)
  name_avatar_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.progress (
  student_id uuid primary key references public.students(id) on delete cascade,
  -- blob de progreso del juego (lecciones, XP, racha, logros; ver lib/syncProtocol.ts)
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.students enable row level security;
alter table public.progress enable row level security;
-- Sin políticas a propósito: la anon key no toca las tablas directamente.

-- sync_pull: devuelve perfil + progreso del código presentado (null si no existe)
create or replace function public.sync_pull(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student public.students%rowtype;
  v_progress public.progress%rowtype;
begin
  select * into v_student
    from public.students
    where code = upper(trim(p_code));
  if not found then
    return null;
  end if;

  select * into v_progress
    from public.progress
    where student_id = v_student.id;

  return jsonb_build_object(
    'code', v_student.code,
    'name', v_student.name,
    'avatar', v_student.avatar,
    'nameAvatarUpdatedAt', v_student.name_avatar_updated_at,
    'data', coalesce(v_progress.data, '{}'::jsonb),
    'updatedAt', v_progress.updated_at
  );
end;
$$;

-- sync_push: crea al estudiante si el código es nuevo, o actualiza su progreso.
-- La fusión monótona (unión de lecciones, máximo de XP/racha) la hace el cliente
-- con lib/syncProtocol.ts antes de subir; aquí se guarda el resultado ya fusionado.
create or replace function public.sync_push(
  p_code text,
  p_name text,
  p_avatar text,
  p_data jsonb,
  p_name_avatar_updated_at timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(p_code));
  v_student_id uuid;
  v_updated_at timestamptz := now();
begin
  -- mismo límite de cuerpo que tenía el Worker (200 KB)
  if pg_column_size(p_data) > 204800 then
    raise exception 'payload demasiado grande (máx. 200 KB)';
  end if;

  insert into public.students as s (code, name, avatar, name_avatar_updated_at)
  values (v_code, coalesce(p_name, ''), coalesce(p_avatar, ''), p_name_avatar_updated_at)
  on conflict (code) do update set
    name = case
      when excluded.name_avatar_updated_at >= s.name_avatar_updated_at
        then excluded.name else s.name end,
    avatar = case
      when excluded.name_avatar_updated_at >= s.name_avatar_updated_at
        then excluded.avatar else s.avatar end,
    name_avatar_updated_at = greatest(excluded.name_avatar_updated_at, s.name_avatar_updated_at)
  returning id into v_student_id;

  insert into public.progress as p (student_id, data, updated_at)
  values (v_student_id, p_data, v_updated_at)
  on conflict (student_id) do update set
    data = excluded.data,
    updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'updatedAt', v_updated_at);
end;
$$;

-- Solo las RPC son ejecutables por la anon key
revoke all on public.students, public.progress from anon, authenticated;
grant execute on function public.sync_pull(text) to anon, authenticated;
grant execute on function public.sync_push(text, text, text, jsonb, timestamptz) to anon, authenticated;
