import { useState } from 'react';
import { Download, Flame, GraduationCap, Trophy, Zap, RefreshCw, ExternalLink } from 'lucide-react';
import { mundo1 } from '@/content/registry';
import { allLessons } from '@/content/types';
import { useProgress, levelFromXp } from '@/store/progress';
import { APP_VERSION, APP_UPDATE_URL, checkForUpdate, compareVersions, type RemoteVersion } from '@/lib/appMeta';
import { flagOn, setFlag } from '@/lib/devFlags';

/** Panel del padre: progreso del estudiante y exportación del reporte. */
export function ParentPanel() {
  const { xp, streakDays, completedLessons, totalRuns, lastActiveDay, exportReport } = useProgress();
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
