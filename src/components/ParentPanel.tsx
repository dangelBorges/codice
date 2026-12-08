import { useEffect, useState } from 'react';
import { Download, Flame, GraduationCap, Trophy, Zap, RefreshCw, ExternalLink, Users, UserPlus, Loader2, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { mundo1 } from '@/content/registry';
import { allLessons } from '@/content/types';
import { useProgress, levelFromXp } from '@/store/progress';
import { useAuth } from '@/store/auth';
import { supabase } from '@/lib/supabaseClient';
import { APP_VERSION, APP_UPDATE_URL, checkForUpdate, compareVersions, type RemoteVersion } from '@/lib/appMeta';
import { flagOn, setFlag } from '@/lib/devFlags';

/** Panel del padre: progreso del estudiante y exportación del reporte. */
export function ParentPanel() {
  const { xp, streakDays, completedLessons, totalRuns, lastActiveDay, exportReport } = useProgress();
  const role = useAuth((s) => s.role);
  const { level } = levelFromXp(xp);
  const total = allLessons(mundo1);
  const totalLessons = total.length;
  const totalXp = total.reduce((acc, t) => acc + t.lesson.xp, 0);

  const missions = mundo1.zones.flatMap((z) => z.missions).filter((m) => m.lessons.length > 0);

  const stats = [
    { icon: Zap, label: 'XP total', value: `${xp}`, sub: `de ${totalXp} disponibles` },
    { icon: Trophy, label: 'Nivel', value: `${level}`, sub: 'del estudiante' },
    { icon: Flame, label: 'Racha', value: `${streakDays} ${streakDays === 1 ? 'día' : 'días'}`, sub: lastActiveDay ? `último estudio: ${lastActiveDay}` : 'sin actividad aún' },
    { icon: GraduationCap, label: 'Lecciones', value: `${completedLessons.length}/${totalLessons}`, sub: `${totalRuns} ejecuciones de código` },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20">
      <div className="mt-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Panel del mentor</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            El progreso se guarda en este dispositivo. Exporta el reporte y envíalo por correo
            para seguir la evolución del estudiante desde fuera del Códice.
          </p>
        </div>
        <button
          onClick={exportReport}
          className="flex shrink-0 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-110 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Exportar reporte
        </button>
      </div>

      {role === 'mentor' && <StudentsSection />}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-md border border-border bg-card/60 px-5 py-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <s.icon className="h-4 w-4 text-primary" aria-hidden="true" />
              {s.label}
            </div>
            <p className="font-display mt-2 text-3xl tabular-nums">{s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{s.sub}</p>
          </div>
        ))}
      </div>

      <h2 className="font-display mt-10 text-xl">Progreso por misión · Mundo I</h2>
      <div className="mt-4 space-y-4">
        {missions.map((m) => {
          const done = m.lessons.filter((l) => completedLessons.includes(l.id)).length;
          const pct = Math.round((done / m.lessons.length) * 100);
          return (
            <div key={m.id} className="rounded-md border border-border bg-card/60 px-5 py-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-display">{m.title}</p>
                <p className="text-sm tabular-nums text-muted-foreground">
                  {done}/{m.lessons.length} · {pct}%
                </p>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progreso en ${m.title}`}
              >
                <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <UpdateSection />
    </main>
  );
}

/** Gestión de estudiantes del mentor: crear cuentas y seguir su avance. */
function StudentsSection() {
  interface Alumno {
    id: string;
    username: string;
    displayName: string;
    xp: number;
    lecciones: number;
    updatedAt: string | null;
  }

  const [alumnos, setAlumnos] = useState<Alumno[] | null>(null);
  const [cursos, setCursos] = useState<{ id: string; title: string }[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ username: '', nombre: '', password: '', courseId: '' });
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = async () => {
    const [{ data: perfiles }, { data: progresos }, { data: c }] = await Promise.all([
      supabase.from('profiles').select('id, username, display_name').order('created_at'),
      supabase.from('course_progress').select('student_id, data, updated_at'),
      supabase.from('courses').select('id, title').eq('active', true).order('id'),
    ]);
    // RLS ya limita ambas listas a los alumnos que creé
    const porAlumno = new Map(
      (progresos ?? []).map((p) => {
        const d = p.data as { progress?: { xp?: number; completedLessons?: string[] } } | null;
        return [p.student_id as string, {
          xp: d?.progress?.xp ?? 0,
          lecciones: d?.progress?.completedLessons?.length ?? 0,
          updatedAt: p.updated_at as string | null,
        }];
      })
    );
    setAlumnos(
      (perfiles ?? []).map((p) => ({
        id: p.id as string,
        username: p.username as string,
        displayName: (p.display_name as string) || (p.username as string),
        xp: porAlumno.get(p.id as string)?.xp ?? 0,
        lecciones: porAlumno.get(p.id as string)?.lecciones ?? 0,
        updatedAt: porAlumno.get(p.id as string)?.updatedAt ?? null,
      }))
    );
    const listaCursos = (c ?? []) as { id: string; title: string }[];
    setCursos(listaCursos);
    setForm((f) => (f.courseId || listaCursos.length === 0 ? f : { ...f, courseId: listaCursos[0].id }));
  };

  useEffect(() => {
    void (async () => {
      await cargar();
    })();
  }, []);

  const mensajeDeError = async (err: unknown, data: unknown): Promise<string> => {
    const delCuerpo = (data as { error?: string } | null)?.error;
    if (delCuerpo) return delCuerpo;
    const ctx = (err as { context?: Response })?.context;
    if (ctx) {
      try {
        const b = (await ctx.json()) as { error?: string };
        if (b?.error) return b.error;
      } catch {
        /* cuerpo no JSON */
      }
    }
    return err instanceof Error ? err.message : 'Error desconocido';
  };

  const crear = async () => {
    if (creando) return;
    if (!/^[a-z0-9_.-]{3,24}$/.test(form.username)) {
      setError('Usuario no válido: 3-24 caracteres, minúsculas, números, _ . -');
      return;
    }
    if (!form.nombre.trim()) { setError('Falta el nombre visible.'); return; }
    if (form.password.length < 6) { setError('La contraseña necesita al menos 6 caracteres.'); return; }
    if (!form.courseId) { setError('Elige un curso.'); return; }

    setCreando(true);
    setError(null);
    const { data, error: err } = await supabase.functions.invoke('gestion-alumnos', {
      body: {
        accion: 'crear',
        username: form.username,
        password: form.password,
        display_name: form.nombre.trim(),
        course_id: form.courseId,
      },
    });
    setCreando(false);
    if (err) {
      setError(await mensajeDeError(err, data));
      return;
    }
    toast.success(`Cuenta creada para ${form.nombre.trim()}`, {
      description: `Usuario: ${form.username} — entrégale también la contraseña que definiste.`,
    });
    setForm((f) => ({ username: '', nombre: '', password: '', courseId: f.courseId }));
    setFormOpen(false);
    void cargar();
  };

  const restablecer = async (a: Alumno) => {
    const abc = 'abcdefghjkmnpqrstwxyz23456789';
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const nueva = [...bytes].map((b) => abc[b % abc.length]).join('');
    const { data, error: err } = await supabase.functions.invoke('gestion-alumnos', {
      body: { accion: 'restablecer', student_id: a.id, password: nueva },
    });
    if (err) {
      toast.error('No se pudo restablecer', { description: await mensajeDeError(err, data) });
      return;
    }
    toast.success(`Nueva contraseña de ${a.displayName}: ${nueva}`, {
      description: 'Apúntala ahora: no se volverá a mostrar.',
      duration: 20000,
    });
  };

  return (
    <section className="mt-8 rounded-md border border-border bg-card/60 px-5 py-5" aria-label="Mis estudiantes">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display flex items-center gap-2 text-xl">
          <Users className="h-5 w-5 text-primary" aria-hidden="true" />
          Mis estudiantes
        </h2>
        <button
          onClick={() => { setFormOpen((v) => !v); setError(null); }}
          className="flex items-center gap-2 rounded-md border border-primary/60 px-3.5 py-2 text-sm text-primary transition-colors hover:bg-primary/10 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Crear estudiante
        </button>
      </div>

      {formOpen && (
        <div className="mt-4 rounded-md border border-dashed border-border px-4 py-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              placeholder="Nombre visible (p. ej. Ana)"
              aria-label="Nombre visible"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-primary"
            />
            <input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
              placeholder="usuario (p. ej. ana)"
              autoCapitalize="none"
              spellCheck={false}
              aria-label="Nombre de usuario"
              className="rounded-md border border-input bg-background px-3 py-2 font-code text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-primary"
            />
            <input
              type="text"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="contraseña (mín. 6)"
              autoComplete="new-password"
              aria-label="Contraseña inicial"
              className="rounded-md border border-input bg-background px-3 py-2 font-code text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-primary"
            />
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              aria-label="Curso"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            >
              {cursos.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          {error && <p className="mt-2 text-sm text-[var(--alerta)]">{error}</p>}
          <div className="mt-3 flex justify-end">
            <button
              onClick={() => void crear()}
              disabled={creando}
              className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {creando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
              Crear cuenta
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {alumnos === null && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Cargando estudiantes…
          </p>
        )}
        {alumnos !== null && alumnos.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Aún no tienes estudiantes. Crea la primera cuenta y entrégale el usuario y la contraseña.
          </p>
        )}
        {alumnos?.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                {a.displayName}
                <span className="ml-2 font-code text-[11px] tracking-[0.12em] text-muted-foreground">@{a.username}</span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {a.lecciones} lecciones · {a.xp} XP
                {a.updatedAt && <> · sync: {new Date(a.updatedAt).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</>}
              </p>
            </div>
            <button
              onClick={() => void restablecer(a)}
              className="ml-auto flex shrink-0 items-center gap-1.5 rounded-md border border-input px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary cursor-pointer"
              title={`Restablecer la contraseña de ${a.displayName}`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Restablecer contraseña
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Comprobación de actualizaciones: el padre publica version.json en su hosting. */
function UpdateSection() {
  const [baseUrl, setBaseUrl] = useState(() => localStorage.getItem('codice-update-url') ?? APP_UPDATE_URL);
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'checking' }
    | { kind: 'latest' }
    | { kind: 'available'; remote: RemoteVersion }
    | { kind: 'error'; message: string }
  >({ kind: 'idle' });

  const check = async () => {
    const url = baseUrl.trim();
    if (!url) return;
    localStorage.setItem('codice-update-url', url);
    setState({ kind: 'checking' });
    try {
      const remote = await checkForUpdate(url);
      if (compareVersions(remote.version, APP_VERSION) > 0) {
        setState({ kind: 'available', remote });
      } else {
        setState({ kind: 'latest' });
      }
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <section className="mt-10 rounded-md border border-border bg-card/60 px-5 py-5" aria-label="Actualizaciones">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl">Actualizaciones</h2>
        <p className="text-sm text-muted-foreground tabular-nums">versión instalada: {APP_VERSION}</p>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Cuando haya internet disponible, introduce la dirección donde el mentor publica las
        versiones y comprueba si hay una nueva. La descarga se hace desde el navegador.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="url"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://tu-hosting.com/codice"
          aria-label="Dirección del repositorio de actualizaciones"
          className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-primary"
        />
        <button
          onClick={check}
          disabled={!baseUrl.trim() || state.kind === 'checking'}
          className="flex shrink-0 items-center justify-center gap-2 rounded-md border border-primary/60 px-4 py-2 text-sm text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
        >
          <RefreshCw className={`h-4 w-4 ${state.kind === 'checking' ? 'animate-spin' : ''}`} aria-hidden="true" />
          {state.kind === 'checking' ? 'Comprobando…' : 'Comprobar'}
        </button>
      </div>

      {state.kind === 'latest' && (
        <p className="mt-3 text-sm text-[var(--exito)]">Tienes la última versión del Códice.</p>
      )}
      {state.kind === 'error' && (
        <p className="mt-3 text-sm text-[var(--alerta)]">
          No se pudo comprobar: {state.message}. Revisa la dirección o inténtalo con mejor conexión.
        </p>
      )}
      {state.kind === 'available' && (
        <div className="xp-pop mt-4 rounded-md border border-primary/60 bg-primary/10 px-4 py-3">
          <p className="font-display text-primary">Nueva versión {state.remote.version} disponible</p>
          {state.remote.notes && <p className="mt-1 text-sm text-foreground/85">{state.remote.notes}</p>}
          <a
            href={state.remote.downloadUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-110 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Descargar actualización
          </a>
          <p className="mt-2 text-xs text-muted-foreground">
            Tu progreso se conserva: vive en el perfil de la aplicación, no en el archivo descargado.
          </p>
        </div>
      )}

      {/* Diagnóstico del temblor en pantallas pequeñas (temporal) */}
      <div className="mt-6 rounded-md border border-dashed border-border px-4 py-4">
        <h3 className="font-display text-sm uppercase tracking-[0.2em] text-muted-foreground">
          Diagnóstico visual
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Herramientas para localizar el temblor de scroll en pantallas pequeñas.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button
            onClick={() => { setFlag('diag', !flagOn('diag')); window.location.reload(); }}
            className="flex-1 rounded-md border border-input px-3 py-2 text-xs cursor-pointer transition-colors hover:bg-primary/10"
          >
            {flagOn('diag') ? '◉ Monitor de scroll: ACTIVO' : '○ Monitor de scroll: apagado'}
          </button>
          <button
            onClick={() => { setFlag('nofx', !flagOn('nofx')); window.location.reload(); }}
            className="flex-1 rounded-md border border-input px-3 py-2 text-xs cursor-pointer transition-colors hover:bg-primary/10"
          >
            {flagOn('nofx') ? '◉ Sin efectos: ACTIVO' : '○ Sin efectos: apagado'}
          </button>
        </div>
      </div>
    </section>
  );
}
