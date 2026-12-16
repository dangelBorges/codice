import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, FileAudio, FileImage, FileText, Puzzle, X } from 'lucide-react';
import { motion } from 'motion/react';
import type { RestauradorExercise, RestauradorPieza } from '@/content/types';
import { playSound } from '@/lib/sound';

function IconoFormato({ formato }: { formato: string }) {
  const cls = 'h-4 w-4 shrink-0 text-[var(--cian)]';
  if (formato === 'audio') return <FileAudio className={cls} aria-hidden="true" />;
  if (formato === 'imagen') return <FileImage className={cls} aria-hidden="true" />;
  return <FileText className={cls} aria-hidden="true" />;
}

export function RestauradorPanel({
  exercise,
  onPass,
  onContinue,
  continueLabel,
}: {
  exercise: RestauradorExercise;
  onPass: () => void;
  onContinue: () => void;
  continueLabel: string;
}) {
  const [asignaciones, setAsignaciones] = useState<Record<string, string>>({});
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [resuelto, setResuelto] = useState(false);
  const pistaRef = useRef<HTMLDivElement>(null);

  const colocadas = new Set(Object.values(asignaciones));
  const piezasLibres = exercise.piezas.filter((p) => !colocadas.has(p.id));

  const intentarColocar = (ranuraId: string, piezaId: string) => {
    if (resuelto) return;
    const ranura = exercise.ranuras.find((r) => r.id === ranuraId);
    const pieza = exercise.piezas.find((p) => p.id === piezaId);
    if (!ranura || !pieza || asignaciones[ranuraId]) return;

    if (pieza.formato !== ranura.formato) {
      playSound('error');
      setAviso(`Formato incompatible: «${ranura.etiqueta}» solo admite ${ranura.formato}.`);
      return;
    }
    if (pieza.tamanoMb > ranura.capacidadMb) {
      playSound('error');
      setAviso(`No cabe: «${pieza.nombre}» pesa ${pieza.tamanoMb} MB y esta ranura admite hasta ${ranura.capacidadMb} MB.`);
      return;
    }

    const next = { ...asignaciones, [ranuraId]: piezaId };
    setAsignaciones(next);
    setSeleccionada(null);
    setAviso(null);
    playSound('blip');

    if (Object.keys(next).length === exercise.ranuras.length) {
      setResuelto(true);
      playSound('success');
      onPass();
    }
  };

  const retirarPieza = (ranuraId: string) => {
    if (resuelto) return;
    setAsignaciones((prev) => {
      const next = { ...prev };
      delete next[ranuraId];
      return next;
    });
    setAviso(null);
    playSound('click');
  };

  useEffect(() => {
    if (!resuelto) return;
    const t = setTimeout(() => pistaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 90);
    return () => clearTimeout(t);
  }, [resuelto]);

  return (
    <div className="flex h-full flex-col px-5 py-5">
      <p className="whitespace-pre-wrap text-base leading-relaxed">{exercise.question}</p>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div>
          <p className="font-code text-[10px] uppercase tracking-[0.25em] text-[var(--ambar)]">
            ▸ Ranuras del reconstructor
          </p>
          <div className="mt-2 space-y-2.5">
            {exercise.ranuras.map((r) => {
              const piezaId = asignaciones[r.id];
              const pieza = piezaId ? exercise.piezas.find((p) => p.id === piezaId) : null;
              return (
                <div
                  key={r.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain');
                    if (id) intentarColocar(r.id, id);
                  }}
                  className={`border px-3.5 py-3 transition-colors ${
                    pieza
                      ? 'border-[var(--exito)] bg-[rgba(85,214,154,0.07)]'
                      : seleccionada
                        ? 'border-dashed border-[var(--ambar)] bg-[rgba(242,184,75,0.05)]'
                        : 'border-dashed border-[var(--linea-2)] bg-[rgba(0,217,245,0.03)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-[11px] tracking-[0.08em] text-foreground/90">{r.etiqueta}</p>
                    <span className="font-code text-[10px] text-muted-foreground">
                      {r.formato} · máx {r.capacidadMb} MB
                    </span>
                  </div>
                  {pieza ? (
                    <div className="mt-2 flex items-center gap-2 border border-[rgba(85,214,154,0.35)] bg-[#050E15] px-3 py-2">
                      <IconoFormato formato={pieza.formato} />
                      <span className="min-w-0 flex-1 truncate font-code text-xs text-foreground">{pieza.nombre}</span>
                      <span className="font-code text-[10px] text-[var(--exito)]">{pieza.tamanoMb} MB</span>
                      {!resuelto && (
                        <button
                          onClick={() => retirarPieza(r.id)}
                          className="cursor-pointer p-1 text-muted-foreground hover:text-[var(--alerta)]"
                          aria-label={`Retirar ${pieza.nombre} de la ranura`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => seleccionada && intentarColocar(r.id, seleccionada)}
                      disabled={!seleccionada}
                      className="mt-2 w-full cursor-pointer border border-transparent bg-[#050E15]/60 px-3 py-2 text-left font-code text-[11px] text-muted-foreground/70 enabled:hover:border-[var(--ambar)] disabled:cursor-default"
                    >
                      {seleccionada ? 'Pulsar para colocar aquí' : 'Ranura vacía · elige una pieza'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <p className="font-code text-[10px] uppercase tracking-[0.25em] text-[var(--cian)]">
            ▸ Fragmentos recuperados ({piezasLibres.length})
          </p>
          <div className="mt-2 space-y-2">
            {piezasLibres.map((p: RestauradorPieza) => {
              const activa = seleccionada === p.id;
              return (
                <button
                  key={p.id}
                  draggable={!resuelto}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', p.id);
                    setSeleccionada(p.id);
                  }}
                  onClick={() => {
                    if (resuelto) return;
                    setSeleccionada(activa ? null : p.id);
                    setAviso(null);
                    playSound('click');
                  }}
                  aria-pressed={activa}
                  className={`flex w-full cursor-grab items-center gap-2.5 border px-3.5 py-2.5 text-left transition-all ${
                    activa
                      ? 'border-[var(--ambar)] bg-[rgba(242,184,75,0.12)] shadow-[0_0_14px_rgba(242,184,75,0.25)]'
                      : 'border-[var(--linea)] bg-[#050E15] hover:border-[var(--linea-2)]'
                  }`}
                >
                  <IconoFormato formato={p.formato} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-code text-xs text-foreground">{p.nombre}</span>
                    <span className="block font-code text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                      {p.formato}
                    </span>
                  </span>
                  <span className="shrink-0 font-code text-xs tabular-nums text-[var(--ambar)]">{p.tamanoMb} MB</span>
                </button>
              );
            })}
            {piezasLibres.length === 0 && !resuelto && (
              <p className="border border-[var(--linea)] px-3 py-2 text-xs italic text-muted-foreground">
                Todas las piezas están colocadas.
              </p>
            )}
          </div>
        </div>
      </div>

      {aviso && !resuelto && (
        <p className="mt-4 border-l-2 border-[var(--alerta)] bg-[rgba(241,93,101,0.07)] px-4 py-2.5 text-sm text-[var(--alerta)]" role="status">
          {aviso}
        </p>
      )}

      {resuelto && (
        <motion.div
          ref={pistaRef}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 scroll-mb-24 border-l-2 border-[var(--exito)] bg-[rgba(85,214,154,0.07)] px-4 py-3"
        >
          <p className="flex items-center gap-2 font-display text-[13px] tracking-[0.08em] text-[var(--exito)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ✓ FRAGMENTO RECONSTRUIDO.
          </p>
          <div className="mt-2.5 border border-[rgba(0,217,245,0.25)] bg-[#050E15] px-4 py-3">
            <p className="flex items-center gap-2 font-code text-[10px] uppercase tracking-[0.25em] text-[var(--cian)]">
              <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
              Pista de NEX descifrada
            </p>
            <p className="mt-1.5 text-sm italic leading-relaxed text-[#BFE9F2]">{exercise.pista}</p>
          </div>
          <p className="mt-2.5 text-sm text-foreground/85">{exercise.explanation}</p>
          <button onClick={onContinue} className="btn-hud btn--primary mt-3">
            {continueLabel}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </div>
  );
}
