-- Códice · Usuarios con login, roles (estudiante/mentor) y multi-curso
--
-- Sustituye el modelo de «código de operador» (0001) por cuentas reales de
-- Supabase Auth. Las tablas students/progress de 0001 quedan obsoletas
-- (se conservan por si hubiera datos que migrar; la app ya no las usa).
--
-- Seguridad: RLS con auth.uid(). El rol y el vínculo mentor→alumno solo los
-- escribe la Edge Function gestion-alumnos (service_role); el cliente jamás
-- puede ascenderse a mentor ni reasignar alumnos.

create type public.app_role as enum ('student', 'mentor');

-- Perfil público de cada usuario (1:1 con auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.-]{3,24}$'),
  display_name text not null default '',
  avatar text not null default '',
  role public.app_role not null default 'student',
  -- mentor que creó esta cuenta (null si se creó por dashboard/seed)
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Catálogo de cursos (la app hoy trae uno: python-1 = mundo1)
create table public.courses (
  id text primary key check (id ~ '^[a-z0-9-]{2,32}$'),
  title text not null,
  active boolean not null default true
);

insert into public.courses (id, title) values ('python-1', 'Python — Lógica y programación I');

-- Inscripción: en qué curso está cada estudiante
create table public.enrollments (
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null references public.courses(id) on delete restrict,
  enrolled_at timestamptz not null default now(),
  primary key (student_id, course_id)
);

-- Progreso por estudiante y curso (el blob SyncPayload de siempre)
create table public.course_progress (
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  data jsonb not null default '{}'::jsonb
    check (pg_column_size(data) <= 204800),  -- mismo límite de 200 KB
  updated_at timestamptz not null default now(),
  primary key (student_id, course_id)
);

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.course_progress enable row level security;

-- ¿El usuario actual es mentor? (security definer: evita recursión RLS)
create or replace function public.es_mentor()
returns boolean
language sql stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'mentor'
  );
$$;

-- ---------- profiles ----------
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- solo nombre visible y avatar son editables por el propio usuario;
-- role/created_by/username jamás desde el cliente
grant update (display_name, avatar) on public.profiles to authenticated;

create policy "ver perfil propio" on public.profiles
  for select using (id = auth.uid());
create policy "mentor ve a los que creó" on public.profiles
  for select using (created_by = auth.uid());
create policy "editar perfil propio" on public.profiles
  for update using (id = auth.uid());

-- ---------- courses ----------
revoke all on public.courses from anon, authenticated;
grant select on public.courses to authenticated;

create policy "cursos visibles para usuarios" on public.courses
  for select using (true);

-- ---------- enrollments ----------
revoke all on public.enrollments from anon, authenticated;
grant select on public.enrollments to authenticated;
-- alta/baja de inscripciones: solo la Edge Function (service_role)

create policy "ver inscripciones propias" on public.enrollments
  for select using (student_id = auth.uid());
create policy "mentor ve inscripciones de sus alumnos" on public.enrollments
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = student_id and p.created_by = auth.uid()
    )
  );

-- ---------- course_progress ----------
revoke all on public.course_progress from anon, authenticated;
grant select, insert, update on public.course_progress to authenticated;

create policy "progreso propio (leer)" on public.course_progress
  for select using (student_id = auth.uid());
create policy "progreso propio (crear)" on public.course_progress
  for insert with check (student_id = auth.uid());
create policy "progreso propio (actualizar)" on public.course_progress
  for update using (student_id = auth.uid());
create policy "mentor ve progreso de sus alumnos" on public.course_progress
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = student_id and p.created_by = auth.uid()
    )
  );
