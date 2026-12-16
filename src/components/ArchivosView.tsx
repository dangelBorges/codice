import { useState } from 'react';
import { Database, Lock, ScrollText, Unlock } from 'lucide-react';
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

interface FragmentoVista {
  lessonId: string;
  mision: string;
  leccion: string;
  titulo: string;
  texto: string;
}

function useFragmentos(): FragmentoVista[] {
  const out: FragmentoVista[] = [];
  for (const zone of mundo1.zones)
    for (const mission of zone.missions)
      for (const lesson of mission.lessons) {
        if (lesson.fragmento) {
          out.push({
            lessonId: lesson.id,
            mision: mission.title,
            leccion: lesson.title,
            titulo: lesson.fragmento.titulo,
            texto: lesson.fragmento.texto,
          });
        }
      }
  return out;
}

export function ArchivosView() {
  const unlocked = useUnlocked();
  const completed = useProgress((s) => s.completedLessons);
  const fragmentos = useFragmentos();
  const [vista, setVista] = useState<'nex' | 'memoria'>('nex');
  const [openId, setOpenId] = useState<string | null>(null);
  const totalUnlocked = archivosNex.filter((a) => unlocked[a.missionId]).length;
  const totalFragmentos = fragmentos.filter((f) => completed.includes(f.lessonId)).length;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20">
      <div className="mt-8 rounded-md hud-panel px-6 py-5">
        <div className="flex items-center gap-3">
          {vista === 'nex' ? (
            <Database className="h-6 w-6 shrink-0 text-[var(--cian)]" aria-hidden="true" />
          ) : (
            <ScrollText className="h-6 w-6 shrink-0 text-[var(--cian)]" aria-hidden="true" />
          )}
          <div>
            <h1 className="font-display text-2xl">
              {vista === 'nex' ? 'Archivos de NEX' : 'Memoria recuperada'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {vista === 'nex'
                ? 'Fragmentos de la memoria dañada de NEX. Cada misión completada restaura uno.'
                : 'Registros del mundo anterior que recuperas al superar lecciones del Prólogo.'}
            </p>
          </div>
          <p className="ml-auto font-code text-sm text-[var(--cian)] tabular-nums">
            {vista === 'nex'
              ? `${totalUnlocked}/${archivosNex.length}`
              : `${totalFragmentos}/${fragmentos.length}`}
          </p>
        </div>
      </div>

      <div role="tablist" aria-label="Tipo de archivo" className="mt-5 flex gap-2">
        <button
          role="tab"
          aria-selected={vista === 'nex'}
          onClick={() => { setVista('nex'); setOpenId(null); }}
          className={`taller-tab${vista === 'nex' ? ' active' : ''}`}
        >
          <Database className="h-4 w-4" aria-hidden="true" />
          <span>Archivos de NEX</span>
        </button>
        <button
          role="tab"
          aria-selected={vista === 'memoria'}
          onClick={() => { setVista('memoria'); setOpenId(null); }}
          className={`taller-tab${vista === 'memoria' ? ' active' : ''}`}
        >
          <ScrollText className="h-4 w-4" aria-hidden="true" />
          <span>Memoria recuperada</span>
        </button>
      </div>

      {vista === 'nex' ? (
        <div className="mt-6 space-y-4">
          {archivosNex.map((a) => {
            const isOpen = unlocked[a.missionId];
            const expanded = openId === a.id;
            return (
              <article
                key={a.id}
                className={`rounded-md border px-5 py-4 transition-colors ${
                  isOpen ? 'hud-panel' : 'hud-panel opacity-50 saturate-50'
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
      ) : (
        <div className="mt-6 space-y-3">
          {fragmentos.length === 0 ? (
            <p className="hud-panel px-5 py-6 text-sm text-muted-foreground">
              Las lecciones con registros recuperables aparecerán aquí a medida que avances.
            </p>
          ) : (
            fragmentos.map((f, i) => {
              const isOpen = completed.includes(f.lessonId);
              const expanded = openId === f.lessonId;
              return (
                <article
                  key={f.lessonId}
                  className={`rounded-md border px-5 py-4 transition-colors ${
                    isOpen ? 'hud-panel' : 'hud-panel opacity-50 saturate-50'
                  }`}
                >
                  <button
                    onClick={() => isOpen && setOpenId(expanded ? null : f.lessonId)}
                    className={`flex w-full items-center gap-3 text-left ${
                      isOpen ? 'cursor-pointer' : 'cursor-not-allowed'
                    } focus-visible:outline-2 focus-visible:outline-primary`}
                    aria-expanded={isOpen ? expanded : undefined}
                  >
                    {isOpen ? (
                      <Unlock className="h-4 w-4 shrink-0 text-[var(--exito)]" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="font-code text-[10px] uppercase tracking-[0.22em] text-[var(--cian)]">
                        REG-{String(i + 1).padStart(2, '0')} · {f.mision}
                      </p>
                      <h2 className="font-display text-base leading-snug">
                        {isOpen ? f.titulo : '▓▓▓▓▓▓▓▓▓▓▓▓'}
                      </h2>
                    </div>
                    {!isOpen && (
                      <p className="ml-auto max-w-[40%] shrink-0 text-right text-[11px] italic text-muted-foreground">
                        Supera «{f.leccion}»
                      </p>
                    )}
                  </button>
                  {isOpen && expanded && (
                    <p className="mt-4 whitespace-pre-wrap border-t border-[var(--linea)] pt-4 text-sm leading-relaxed text-[#BFE9F2]">
                      {f.texto}
                    </p>
                  )}
                  {!isOpen && (
                    <pre className="mt-3 select-none overflow-hidden whitespace-pre-wrap font-code text-xs leading-relaxed text-muted-foreground/40" aria-hidden="true">
                      {textoCorrupto(f.lessonId)}
                    </pre>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      <p className="mt-10 text-center text-sm italic text-muted-foreground">
        «El futuro no se hereda. Se construye.»
      </p>
    </main>
  );
}
