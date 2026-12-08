import { useState } from 'react';
import { Database, Lock, Unlock } from 'lucide-react';
import { archivosNex, textoCorrupto } from '@/content/archivosNex';
import { mundo1 } from '@/content/registry';
import { useProgress } from '@/store/progress';

/** Un archivo se desbloquea cuando TODAS las lecciones de su misión están completas. */
function useUnlocked(): Record<string, boolean> {
  const completed = useProgress((s) => s.completedLessons);
  const unlocked: Record<string, boolean> = {};
  for (const zone of mundo1.zones)
    for (const mission of zone.missions)
      unlocked[mission.id] =
        mission.lessons.length > 0 &&
        mission.lessons.every((l) => completed.includes(l.id));
  return unlocked;
}

export function ArchivosView() {
  const unlocked = useUnlocked();
  const [openId, setOpenId] = useState<string | null>(null);
  const totalUnlocked = archivosNex.filter((a) => unlocked[a.missionId]).length;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20">
      <div className="mt-8 rounded-md hud-panel px-6 py-5">
        <div className="flex items-center gap-3">
          <Database className="h-6 w-6 text-[var(--cian)]" aria-hidden="true" />
          <div>
            <h1 className="font-display text-2xl">Archivos de NEX</h1>
            <p className="text-sm text-muted-foreground">
              Fragmentos de la memoria dañada de NEX. Cada misión completada restaura uno.
            </p>
          </div>
          <p className="ml-auto font-code text-sm text-[var(--cian)] tabular-nums">
            {totalUnlocked}/{archivosNex.length}
          </p>
        </div>
      </div>

      <div className="mt-8 space-y-4">
        {archivosNex.map((a) => {
          const isOpen = unlocked[a.missionId];
          const expanded = openId === a.id;
          return (
            <article
              key={a.id}
              className={`rounded-md border px-5 py-4 transition-colors ${
                isOpen
                  ? 'hud-panel'
                  : 'hud-panel opacity-50 saturate-50'
              }`}
            >
              <button
                onClick={() => isOpen && setOpenId(expanded ? null : a.id)}
                className={`flex w-full items-center gap-3 text-left ${
                  isOpen ? 'cursor-pointer' : 'cursor-not-allowed'
                } focus-visible:outline-2 focus-visible:outline-primary`}
                aria-expanded={isOpen ? expanded : undefined}
              >
                {isOpen ? (
                  <Unlock className="h-4 w-4 shrink-0 text-[var(--cian)]" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="font-code text-xs uppercase tracking-[0.25em] text-[var(--cian)]">
                    {a.numero}
                  </p>
                  <h2 className="font-display text-lg leading-snug">
                    {isOpen ? a.titulo : '▓▓▓▓▓▓▓▓▓▓▓▓'}
                  </h2>
                </div>
                {!isOpen && (
                  <p className="ml-auto shrink-0 text-xs italic text-muted-foreground">
                    Completa su misión para restaurarlo
                  </p>
                )}
              </button>
              {isOpen && expanded && (
                <p className="mt-4 whitespace-pre-wrap border-t border-[var(--linea)] pt-4 text-sm leading-relaxed text-[#BFE9F2]">
                  {a.texto}
                </p>
              )}
              {!isOpen && (
                <pre className="mt-3 select-none overflow-hidden whitespace-pre-wrap font-code text-xs leading-relaxed text-muted-foreground/40" aria-hidden="true">
                  {textoCorrupto(a.id)}
                </pre>
              )}
            </article>
          );
        })}
      </div>

      <p className="mt-10 text-center text-sm italic text-muted-foreground">
        «El futuro no se hereda. Se construye.»
      </p>
    </main>
  );
}
