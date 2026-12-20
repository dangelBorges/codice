import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { ArrowLeft, ArrowRight, Play, CheckCircle2, Lightbulb, CircleDashed, Loader2, Cpu, Zap, Wrench, ScrollText, MessageSquare, Shield, ShieldOff, Swords } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import type { Lesson, Mission, Block, CodeExercise, InputExercise, TallerTab } from '@/content/types';
import { runner } from '@/lib/pyodideRunner';
import { starsOf, useProgress } from '@/store/progress';
import { NexCore, type NexEstado } from '@/components/hud/NexCore';
import { NexVoice } from '@/components/hud/NexVoice';
import { SceneBackdrop } from '@/components/hud/SceneBackdrop';
import { RestauradorPanel } from '@/components/RestauradorPanel';
import { StarRating } from '@/components/hud/StarRating';
import { calcularEstrellas, STAR_LABELS, BOSS_STAR_LABELS, type AttemptEvent } from '@/lib/mastery';
import { sceneForMission } from '@/lib/scenes';
import { playSound } from '@/lib/sound';
import { BossCinematic } from '@/components/hud/BossCinematic';

/* ---------- utilidades ---------- */

function normalizeOutput(s: string): string {
  return s
    .split('\n')
    .map((l) => l.replace(/\s+$/g, ''))
    .join('\n')
    .trim();
}

function buildRunnableCode(userCode: string, stdin?: string[]): string {
  if (!stdin || stdin.length === 0) return userCode;
  const vals = JSON.stringify(stdin);
  return (
    `__codice_stdin_values__ = ${vals}\n` +
    `__codice_stdin_idx__ = [0]\n` +
    `def input(prompt=''):\n` +
    `    print(prompt, end='')\n` +
    `    __codice_stdin_idx__[0] += 1\n` +
    `    try:\n` +
    `        return __codice_stdin_values__[__codice_stdin_idx__[0] - 1]\n` +
    `    except IndexError:\n` +
    `        return ''\n\n` +
    userCode
  );
}

/* ---------- bloques de teoría ---------- */

function TheoryBlock({ block, nexEstado = 'habla' }: { block: Block; nexEstado?: NexEstado }) {
  if (block.kind === 'h')
    return <h3 className="mt-6 text-xl text-[var(--cian)] first:mt-0">{block.text}</h3>;
  if (block.kind === 'p')
    return <p className="mt-4 leading-relaxed text-foreground/90 first:mt-0">{block.text}</p>;
  if (block.kind === 'tip')
    return (
      <div className="mt-4 border-l-2 border-[var(--ambar)] bg-[rgba(242,184,75,0.06)] px-4 py-3">
        <p className="text-sm italic text-foreground/85">{block.text}</p>
      </div>
    );
  if (block.kind === 'nex')
    return (
      <div className={`hud-panel nex-transmission relative mt-4 first:mt-0${nexEstado === 'exito' ? ' nex-transmission--exito' : ''}`}>
        <div className="px-4 py-3 pl-[76px] sm:pl-[102px]">
          <div className="nex-transmission-glow" aria-hidden="true" />
          <div className="absolute left-2 top-1/2 -translate-y-1/2 sm:left-3.5" aria-hidden="true">
            <div className="sm:hidden">
              <NexCore estado={nexEstado} size={60} detailed />
            </div>
            <div className="hidden sm:block">
              <NexCore estado={nexEstado} size={76} detailed />
            </div>
          </div>
          <p className="flex items-center gap-2 font-code text-[11px] uppercase tracking-[0.25em] text-[var(--cian)]">
            NEX ▸ transmisión <NexVoice />
          </p>
          <p className="mt-1.5 text-[15.5px] italic leading-relaxed text-[#BFE9F2]">{block.text}</p>
        </div>
      </div>
    );
  return (
    <figure className="mt-4 first:mt-0">
      <pre
        className="overflow-x-auto border border-[var(--linea)] bg-[#050E15] px-4 py-3 text-sm leading-relaxed text-[#9FE7C4] console-scroll"
        style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
      >
        <code className="font-code">{block.code}</code>
      </pre>
      {block.caption && (
        <figcaption className="mt-1.5 text-xs italic text-muted-foreground">{block.caption}</figcaption>
      )}
    </figure>
  );
}

/* ---------- ejercicio de código ---------- */

type CheckState = 'idle' | 'pass' | 'fail';

function CodePanel({
  exercise,
  pathHint,
  onPass,
  onContinue,
  continueLabel,
  onAttempt,
}: {
  exercise: CodeExercise;
  pathHint: string;
  onPass: () => void;
  onContinue: () => void;
  continueLabel: string;
  onAttempt?: (ev: AttemptEvent) => void;
}) {
  const registerRun = useProgress((s) => s.registerRun);
  const [code, setCode] = useState(exercise.starterCode);
  const [output, setOutput] = useState('');
  const [running, setRunning] = useState(false);
  const [pyStatus, setPyStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [check, setCheck] = useState<CheckState>('idle');
  const [lastHadError, setLastHadError] = useState(false);
  const nivelesPista = exercise.hints ?? (exercise.hint ? [exercise.hint] : []);
  const [pistasVisibles, setPistasVisibles] = useState(0);
  const [ranEmpty, setRanEmpty] = useState(false);
  const consoleRef = useRef<HTMLDivElement>(null);
  const etiquetasPista = ['Idea', 'Dónde mirar', 'Paso a paso'];

  useEffect(() => {
    let cancelled = false;
    runner
      .init()
      .then(() => { if (!cancelled) setPyStatus('ready'); })
      .catch(() => { if (!cancelled) setPyStatus('error'); });
    return () => { cancelled = true; };
  }, []);

  // Al ejecutar, la caja de salida puede quedar fuera de la vista en
  // ventanas bajas: la desplazamos automáticamente para que el
  // estudiante siempre vea el resultado de su programa.
  useEffect(() => {
    if (running || output || check !== 'idle' || ranEmpty) {
      consoleRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [running, output, check, ranEmpty]);

  const execute = async (verify: boolean) => {
    if (running || pyStatus !== 'ready') return;
    setRunning(true);
    setOutput('');
    setRanEmpty(false);
    setCheck('idle');
    registerRun();
    playSound('click');
    try {
      const result = await runner.run(buildRunnableCode(code, exercise.stdin));
      const pieces: string[] = [];
      if (result.output) pieces.push(result.output);
      if (result.error) pieces.push(result.error);
      setOutput(pieces.join(''));
      setRanEmpty(pieces.length === 0);
      setLastHadError(!result.ok);
      if (verify) {
        const passed =
          result.ok && normalizeOutput(result.output) === normalizeOutput(exercise.expectedOutput);
        setCheck(passed ? 'pass' : 'fail');
        playSound(passed ? 'success' : 'error');
        if (passed) onPass();
        else onAttempt?.({ type: 'fail' });
      }
    } catch {
      setOutput('El intérprete no respondió. Inténtalo de nuevo.');
      setLastHadError(true);
      if (verify) {
        setCheck('fail');
        onAttempt?.({ type: 'fail' });
      }
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-[var(--linea)] px-5 py-3.5">
        <p className="mb-1.5 font-code text-[10px] uppercase tracking-[0.3em] text-[var(--ambar)]">
          ▸ La misión pide
        </p>
        {exercise.prompt.includes('\n') ? (
          <pre className="whitespace-pre-wrap border border-[var(--linea)] bg-[#050E15] px-4 py-3 font-code text-[13.5px] leading-relaxed text-foreground/95">{exercise.prompt}</pre>
        ) : (
          <p className="whitespace-pre-wrap text-[15.5px] font-medium leading-relaxed text-foreground/95">{exercise.prompt}</p>
        )}
      </div>

      {/* Cabecera de terminal */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-[var(--linea)] bg-[#050E15] px-4 py-2">
        <span className="h-[9px] w-[9px] rounded-full bg-[var(--alerta)]" aria-hidden="true" />
        <span className="h-[9px] w-[9px] rounded-full bg-[var(--ambar)]" aria-hidden="true" />
        <span className="h-[9px] w-[9px] rounded-full bg-[var(--exito)]" aria-hidden="true" />
        <span className="ml-1.5 font-code text-[11px] text-muted-foreground">{pathHint}</span>
        <span
          className="ml-auto font-code text-[10px] tracking-[0.2em]"
          style={{ color: pyStatus === 'ready' ? 'var(--exito)' : pyStatus === 'error' ? 'var(--alerta)' : 'var(--muted)' }}
          role="status"
        >
          {pyStatus === 'ready' ? '● PYTHON · LISTO' : pyStatus === 'error' ? '● INTÉRPRETE NO DISPONIBLE' : '○ DESPERTANDO AL INTÉRPRETE…'}
        </span>
      </div>

      <div className="h-[240px] shrink-0 sm:h-[280px] lg:h-auto lg:min-h-[200px] lg:flex-1">
        <Editor
          height="100%"
          defaultLanguage="python"
          theme="codice-dark"
          value={code}
          onChange={(v) => setCode(v ?? '')}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            fontFamily: "'JetBrains Mono', 'Consolas', monospace",
            lineNumbersMinChars: 3,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 12, bottom: 12 },
            tabSize: 4,
            renderLineHighlight: 'line',
          }}
          loading={
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Preparando el editor…
            </div>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--linea)] px-4 py-3">
        <button
          onClick={() => execute(false)}
          disabled={running || pyStatus !== 'ready'}
          className="btn-hud btn--ghost"
        >
          {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
          Ejecutar
        </button>
        <button
          onClick={() => execute(true)}
          disabled={running || pyStatus !== 'ready'}
          className="btn-hud btn--primary"
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Comprobar
        </button>
        <button
          onClick={() =>
            setPistasVisibles((v) => {
              const next = v < nivelesPista.length ? v + 1 : 0;
              if (next > 0) onAttempt?.({ type: 'hint', level: next });
              return next;
            })
          }
          className="btn-hud btn--ghost ml-auto"
          aria-expanded={pistasVisibles > 0}
          style={pistasVisibles > 0 ? { boxShadow: 'inset 0 0 0 1px var(--ambar)', color: 'var(--ambar)' } : undefined}
        >
          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
          {pistasVisibles === 0
            ? 'Pista'
            : pistasVisibles < nivelesPista.length
              ? `Pista ${pistasVisibles + 1} de ${nivelesPista.length}`
              : 'Ocultar pistas'}
        </button>
      </div>

      {pistasVisibles > 0 && (
        <div className="space-y-2.5 border-t border-[var(--linea)] bg-[rgba(242,184,75,0.06)] px-5 py-3">
          {nivelesPista.slice(0, pistasVisibles).map((h, i) => (
            <div key={i}>
              {nivelesPista.length > 1 && (
                <p className="font-code text-[10px] uppercase tracking-[0.25em] text-[var(--ambar)]">
                  Pista {i + 1} · {etiquetasPista[i] ?? `Nivel ${i + 1}`}
                </p>
              )}
              <p className="mt-0.5 text-sm italic text-foreground/85">{h}</p>
            </div>
          ))}
        </div>
      )}

      <div
        ref={consoleRef}
        className="max-h-48 shrink-0 overflow-y-auto border-t border-[var(--linea)] bg-[#050E15] px-5 py-3.5 console-scroll"
        aria-live="polite"
      >
        <p className="font-code text-[10px] uppercase tracking-[0.3em] text-muted-foreground">▸ Salida del programa</p>
        {pyStatus === 'loading' && (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Despertando al intérprete de Python (solo la primera vez)…
          </p>
        )}
        {pyStatus === 'error' && (
          <p className="mt-2 text-sm text-[var(--alerta)]">No se pudo cargar el intérprete. Recarga la aplicación.</p>
        )}
        {running && (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Ejecutando…
          </p>
        )}
        {pyStatus === 'ready' && !output && !running && check === 'idle' && !ranEmpty && (
          <p className="mt-2 text-sm text-muted-foreground">La salida de tu programa aparecerá aquí.</p>
        )}
        {ranEmpty && !output && (
          <p className="mt-2 text-sm text-muted-foreground">
            ▸ El programa se ejecutó sin errores, pero no imprimió nada. Revisa que uses la instrucción print.
          </p>
        )}
        {output && (
          <pre className="mt-2 whitespace-pre-wrap font-code text-sm text-[#9FE7C4]">{output}</pre>
        )}
        {check === 'pass' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="xp-pop mt-3 border-l-2 border-[var(--exito)] bg-[rgba(85,214,154,0.08)] px-4 py-3"
          >
            <p className="font-display text-[13px] tracking-[0.08em] text-[var(--exito)]">✓ ¡CORRECTO! PROGRAMA SUPERADO.</p>
            <button
              onClick={onContinue}
              className="btn-hud btn--primary mt-3"
            >
              {continueLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
        {check === 'fail' && lastHadError && (
          <p className="mt-2 text-sm text-[var(--alerta)]">
            Tu programa lanzó un error. Lee el mensaje de arriba: casi siempre indica la línea exacta del problema.
          </p>
        )}
        {check === 'fail' && !lastHadError && (
          <div className="mt-2">
            <p className="text-sm text-[var(--alerta)]">
              Aún no coincide con lo que pide la misión. Compara:
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div className="border border-[var(--linea)] bg-black/25 px-3 py-2">
                <p className="font-code text-[10px] uppercase tracking-[0.25em] text-muted-foreground">La misión pide</p>
                <pre className="mt-1 whitespace-pre-wrap font-code text-sm text-[#9FE7C4]">
                  {exercise.expectedOutput}
                </pre>
              </div>
              <div className="border border-[var(--linea)] bg-black/25 px-3 py-2">
                <p className="font-code text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Tu programa imprimió</p>
                <pre className="mt-1 whitespace-pre-wrap font-code text-sm text-[var(--alerta)]">
                  {normalizeOutput(output) || '(no imprimió nada)'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- ejercicio de respuesta escrita ---------- */

function normalizeAnswer(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^0x/, '')
    .replace(/^0b/, '')
    .replace(/^#/, '');
}

function InputPanel({
  exercise,
  onPass,
  onContinue,
  continueLabel,
  onAttempt,
}: {
  exercise: InputExercise;
  onPass: () => void;
  onContinue: () => void;
  continueLabel: string;
  onAttempt?: (ev: AttemptEvent) => void;
}) {
  const [value, setValue] = useState('');
  const [state, setState] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const feedbackRef = useRef<HTMLDivElement>(null);

  const check = () => {
    const norm = normalizeAnswer(value);
    if (!norm) return;
    const ok = exercise.acceptedAnswers.some((a) => normalizeAnswer(a) === norm);
    setState(ok ? 'correct' : 'wrong');
    playSound(ok ? 'success' : 'error');
    if (ok) onPass();
    else onAttempt?.({ type: 'fail' });
  };

  // Igual que en el quiz: la explicación y el botón no deben quedar bajo el pliegue
  useEffect(() => {
    if (state === 'idle') return;
    const t = setTimeout(() => feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 90);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <div className="flex h-full flex-col px-5 py-5">
      {exercise.question.includes('\n') ? (
        <pre className="whitespace-pre-wrap border border-[var(--linea)] bg-[#050E15] px-4 py-3 font-code text-sm leading-relaxed text-foreground/95">{exercise.question}</pre>
      ) : (
        <p className="whitespace-pre-wrap text-base leading-relaxed">{exercise.question}</p>
      )}
      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (state !== 'correct') check();
        }}
      >
        <label htmlFor="input-answer" className="font-code text-[10px] uppercase tracking-[0.3em] text-[var(--ambar)]">
          ▸ Tu respuesta
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="input-answer"
            type="text"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (state === 'wrong') setState('idle');
            }}
            placeholder={exercise.placeholder ?? 'Escribe tu respuesta…'}
            disabled={state === 'correct'}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 border border-[var(--linea)] bg-[#050E15] px-4 py-2.5 font-code text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-[var(--cian)] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={state === 'correct' || !value.trim()}
            className="btn-hud btn--primary w-full shrink-0 justify-center sm:w-auto"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Comprobar
          </button>
        </div>
      </form>
      {state !== 'idle' && (
        <motion.div
          ref={feedbackRef}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={`mt-6 scroll-mb-24 border-l-2 px-4 py-3 ${
            state === 'correct'
              ? 'border-[var(--exito)] bg-[rgba(85,214,154,0.08)]'
              : 'border-[var(--alerta)] bg-[rgba(241,93,101,0.08)]'
          }`}
        >
          <p className={`font-display text-[13px] tracking-[0.08em] ${state === 'correct' ? 'text-[var(--exito)]' : 'text-[var(--alerta)]'}`}>
            {state === 'correct' ? '✓ CORRECTO.' : '✗ NO EXACTAMENTE.'}
          </p>
          <p className="mt-1 text-sm text-foreground/85">{exercise.explanation}</p>
          {state === 'correct' && (
            <button
              onClick={onContinue}
              className="btn-hud btn--primary mt-3"
            >
              {continueLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {state === 'wrong' && (
            <p className="mt-2 text-xs italic text-muted-foreground">
              Corrige tu respuesta y comprueba de nuevo.
            </p>
          )}
        </motion.div>
      )}
    </div>
  );
}

/* ---------- ejercicio de quiz ---------- */

function QuizPanel({
  exercise,
  onPass,
  onContinue,
  continueLabel,
  onAttempt,
}: {
  exercise: Extract<Lesson['exercises'][number], { type: 'quiz' }>;
  onPass: () => void;
  onContinue: () => void;
  continueLabel: string;
  onAttempt?: (ev: AttemptEvent) => void;
}) {
  const quiz = exercise;
  // Barajamos una vez al montar el ejercicio para que la posición de la
  // respuesta correcta no sea siempre la misma ni se memorice por letra.
  const [barajado] = useState(() => {
    const orden = exercise.options.map((_, i) => i);
    for (let i = orden.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orden[i], orden[j]] = [orden[j], orden[i]];
    }
    return {
      opciones: orden.map((i) => exercise.options[i]),
      correcta: orden.indexOf(exercise.correctIndex),
    };
  });
  const opciones = barajado.opciones;
  const correcta = barajado.correcta;
  const [selected, setSelected] = useState<number | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  const choose = (i: number) => {
    if (selected === i) return;
    setSelected(i);
    playSound(i === correcta ? 'success' : 'error');
    if (i === correcta) onPass();
    else onAttempt?.({ type: 'fail' });
  };

  // Al responder, la explicación y el botón de continuar pueden quedar
  // bajo el pliegue (sobre todo en móvil): los acercamos a la vista.
  useEffect(() => {
    if (selected === null) return;
    const t = setTimeout(() => feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 90);
    return () => clearTimeout(t);
  }, [selected]);

  return (
    <div className="flex h-full flex-col px-5 py-5">
      {quiz.question.includes('\n') ? (
        <pre className="whitespace-pre-wrap border border-[var(--linea)] bg-[#050E15] px-4 py-3 font-code text-sm leading-relaxed text-foreground/95">{quiz.question}</pre>
      ) : (
        <p className="whitespace-pre-wrap text-base leading-relaxed">{quiz.question}</p>
      )}
      <div className="mt-6 space-y-3" role="radiogroup" aria-label="Opciones de respuesta">
        {opciones.map((opt, i) => {
          const isSel = selected === i;
          const isCorrect = i === correcta;
          let cls = 'border-[var(--linea)] bg-[rgba(0,217,245,0.04)] hover:border-[var(--linea-2)]';
          if (isSel && isCorrect) cls = 'border-[var(--exito)] bg-[rgba(85,214,154,0.1)] shadow-[0_0_18px_rgba(85,214,154,0.25)]';
          else if (isSel) cls = 'border-[var(--alerta)] bg-[rgba(241,93,101,0.1)]';
          else if (selected !== null && isCorrect && selected !== correcta)
            cls = 'border-[var(--linea)] bg-[rgba(0,217,245,0.04)] opacity-50';
          return (
            <button
              key={i}
              onClick={() => choose(i)}
              role="radio"
              aria-checked={isSel}
              className={`w-full border px-4 py-3 text-left text-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--cian)] ${cls}`}
              style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
            >
              <span className="font-code">{opt}</span>
            </button>
          );
        })}
      </div>
      {selected !== null && (
        <motion.div
          ref={feedbackRef}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 scroll-mb-24 border-l-2 border-[var(--cian)] bg-[rgba(0,217,245,0.05)] px-4 py-3"
        >
          <p className={`font-display text-[13px] tracking-[0.08em] ${selected === correcta ? 'text-[var(--exito)]' : 'text-[var(--alerta)]'}`}>
            {selected === correcta ? '✓ CORRECTO.' : '✗ NO EXACTAMENTE.'}
          </p>
          <p className="mt-1 text-sm text-foreground/85">{quiz.explanation}</p>
          {selected === correcta && (
            <button
              onClick={onContinue}
              className="btn-hud btn--primary mt-3"
            >
              {continueLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {selected !== correcta && (
            <p className="mt-2 text-xs italic text-muted-foreground">Elige otra opción para continuar.</p>
          )}
        </motion.div>
      )}
    </div>
  );
}

/* ---------- vista de lección ---------- */

export interface LessonPosition {
  lessonId: string;
  exIdx: number;
  tab: 'teoria' | 'ejercicio';
}

const TALLER_TAB_LABEL: Record<TallerTab, string> = {
  conversor: 'Conversor numérico',
  flujo: 'Flujogramas',
  ecuaciones: 'Ecuaciones',
  guias: 'Guías visuales',
};

export function LessonView({
  mission,
  initialLessonId,
  initialExerciseIdx = 0,
  initialTab = 'teoria',
  onPositionChange,
  onOpenTaller,
  onShowBriefing,
  onBack,
}: {
  mission: Mission;
  initialLessonId?: string;
  initialExerciseIdx?: number;
  initialTab?: 'teoria' | 'ejercicio';
  onPositionChange?: (pos: LessonPosition) => void;
  onOpenTaller?: (pos: LessonPosition, tab?: TallerTab) => void;
  onShowBriefing?: () => void;
  onBack: () => void;
}) {
  const foundIdx = mission.lessons.findIndex((l) => l.id === initialLessonId);
  const startIdx = foundIdx >= 0 ? foundIdx : 0;
  const startLesson = mission.lessons[startIdx];
  const [idx, setIdx] = useState(startIdx);
  const [showCinematic, setShowCinematic] = useState(
    () => mission.icon === 'star' && startIdx === 0
  );
  const lesson: Lesson = mission.lessons[idx];
  const scene = sceneForMission(mission.id);
  const completedLessons = useProgress((s) => s.completedLessons);
  const lessonStars = useProgress((s) => s.lessonStars);
  const completeLesson = useProgress((s) => s.completeLesson);
  const recordLessonStars = useProgress((s) => s.recordLessonStars);
  const passed = completedLessons.includes(lesson.id);
  const [justPassed, setJustPassed] = useState(false);
  const [lastEarned, setLastEarned] = useState<number | null>(null);
  const [shields, setShields] = useState(startLesson.boss?.shields ?? 0);
  const [recharges, setRecharges] = useState(0);
  const [bossNotice, setBossNotice] = useState<string | null>(null);
  const [bossLessonKey, setBossLessonKey] = useState(lesson.id);
  const statsRef = useRef({ maxHint: 0, fails: 0 });
  const passBoxRef = useRef<HTMLDivElement>(null);
  const [exIdx, setExIdx] = useState(() =>
    Math.max(0, Math.min(initialExerciseIdx, Math.max(0, startLesson.exercises.length - 1)))
  );
  // En pantallas ≤1023 px, teoría y ejercicio se alternan con pestañas
  const [tab, setTab] = useState<'teoria' | 'ejercicio'>(() =>
    initialTab === 'ejercicio' && startLesson.exercises.length > 0 ? 'ejercicio' : 'teoria'
  );

  // Reinicia escudos y avisos al cambiar de lección (sin efectos en cascada)
  if (bossLessonKey !== lesson.id) {
    setBossLessonKey(lesson.id);
    setShields(lesson.boss?.shields ?? 0);
    setRecharges(0);
    setBossNotice(null);
  }

  useEffect(() => {
    onPositionChange?.({ lessonId: lesson.id, exIdx, tab });
  }, [lesson.id, exIdx, tab, onPositionChange]);

  // Blip de NEX y reinicio de la traza de maestría al cambiar de lección
  useEffect(() => {
    statsRef.current = { maxHint: 0, fails: 0 };
    playSound('blip');
  }, [lesson.id]);

  const handleAttempt = useCallback(
    (ev: AttemptEvent) => {
      if (ev.type === 'hint') {
        statsRef.current.maxHint = Math.max(statsRef.current.maxHint, ev.level);
        return;
      }
      statsRef.current.fails += 1;
      const boss = mission.lessons[idx]?.boss;
      if (!boss || passed || shields <= 0) return;
      const next = shields - 1;
      setShields(next);
      if (next === 0) {
        setRecharges((r) => r + 1);
        setBossNotice(boss.rechargeText);
        statsRef.current.maxHint = 3;
        setTab('teoria');
        playSound('error');
        setTimeout(() => {
          setShields(boss.shields);
          setBossNotice(null);
        }, 4500);
      }
    },
    [mission.lessons, idx, passed, shields]
  );

  const exercises = lesson.exercises;
  const exercise = exercises[Math.min(exIdx, exercises.length - 1)];
  const isLastExercise = exIdx === exercises.length - 1;

  const isLast = idx === mission.lessons.length - 1;

  const goToLesson = (i: number) => {
    setJustPassed(false);
    setLastEarned(null);
    setIdx(i);
    setExIdx(0);
    setTab('teoria');
  };

  const handlePass = () => {
    const res = completeLesson(lesson.id, lesson.xp);
    const { maxHint, fails } = statsRef.current;
    const earned = calcularEstrellas(maxHint, fails, recharges);
    const starRes = recordLessonStars(lesson.id, earned);
    const labels = lesson.boss ? BOSS_STAR_LABELS : STAR_LABELS;
    setJustPassed(true);
    setLastEarned(earned);
    // Al superar la lección, el aviso de éxito vive en el panel de teoría
    setTab('teoria');
    playSound(res.alreadyDone ? 'success' : 'fanfare');
    if (!res.alreadyDone) {
      toast.success(`+${lesson.xp} XP — ${lesson.title}`, {
        description: lesson.boss ? lesson.boss.victoryText : isLast ? '¡Misión completada!' : 'Lección superada. La memoria de NEX se restaura.',
      });
      if (lesson.fragmento) {
        toast.success('Fragmento de memoria recuperado', {
          description: `«${lesson.fragmento.titulo}» · Léelo en Archivos → Memoria recuperada.`,
          duration: 6000,
        });
      }
    } else if (starRes.improved && starRes.previous > 0) {
      toast.success(`¡Nueva mejor marca: ${earned} ${earned === 1 ? 'estrella' : 'estrellas'}!`, {
        description: labels[earned],
      });
    }
    setTimeout(() => passBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
  };

  const goNext = () => {
    if (isLast) onBack();
    else goToLesson(idx + 1);
  };

  const handleExerciseContinue = () => {
    if (isLastExercise) handlePass();
    else setExIdx(exIdx + 1);
  };

  const dots = useMemo(
    () =>
      mission.lessons.map((l, i) => ({
        id: l.id,
        done: completedLessons.includes(l.id),
        current: i === idx,
      })),
    [mission.lessons, completedLessons, idx]
  );

  const continueLabel =
    exercises.length === 0
      ? 'Continuar'
      : isLastExercise
        ? isLast
          ? 'Completar misión ▸'
          : 'Completar lección ▸'
        : 'Siguiente ejercicio ▸';

  return (
    <main className="relative mx-auto flex max-w-7xl flex-col px-3 py-3 sm:px-4 sm:py-4 lg:h-[calc(100dvh-62px-var(--tabbar-h,0px))]">
      {showCinematic && (
        <BossCinematic title={mission.title} onDone={() => setShowCinematic(false)} />
      )}
      {scene && <SceneBackdrop src={scene} opacity={0.38} />}
      {/* cabecera */}
      <div className="relative z-[1] flex flex-wrap items-center gap-x-4 gap-y-2 pb-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-2 py-1.5 font-display text-[11px] uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:text-[var(--cian)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--cian)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Mapa
        </button>
        {onShowBriefing && (
          <button
            onClick={onShowBriefing}
            className="flex cursor-pointer items-center gap-1.5 border border-[var(--linea)] px-2.5 py-1.5 font-code text-[10px] uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:border-[var(--cian)] hover:text-[var(--cian)]"
            title="Volver a ver la cinemática de la misión"
          >
            <MessageSquare className="h-3 w-3" aria-hidden="true" />
            Briefing
          </button>
        )}
        <div className="order-3 w-full min-w-0 lg:order-none lg:w-auto lg:flex-1">
          <p className="truncate font-code text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
            {mission.title} · REG-{String(idx + 1).padStart(2, '0')}
          </p>
          <h1 className="text-lg font-bold leading-tight tracking-[0.04em] break-words sm:text-xl lg:truncate">{lesson.title.toUpperCase()}</h1>
        </div>
        <div
          className={`ml-auto flex items-center justify-end lg:ml-0${dots.length > 10 ? ' flex-wrap gap-0.5' : ' gap-1'}`}
          aria-label={`Lección ${idx + 1} de ${mission.lessons.length}`}
        >
          {dots.map((d, i) => (
            <button
              key={d.id}
              onClick={() => goToLesson(i)}
              className={`rounded-full cursor-pointer transition-all hover:bg-[rgba(0,217,245,0.14)] focus-visible:outline-2 focus-visible:outline-[var(--cian)]${dots.length > 10 ? ' p-1.5' : ' p-2'}`}
              aria-label={`Ir a la lección ${i + 1}${d.done ? ' (completada)' : ''}`}
            >
              {d.done ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--exito)]" aria-hidden="true" />
              ) : (
                <CircleDashed
                  className={`h-3.5 w-3.5 ${d.current ? 'text-[var(--cian)]' : 'text-muted-foreground/50'}`}
                  aria-hidden="true"
                />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Barra de Jefe de Sector: escudos de integridad del núcleo */}
      {lesson.boss && (
        <div className="hud-panel corners relative z-[1] mb-3 border-[rgba(241,93,101,.4)] px-4 py-2.5">
          <i className="cn" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 font-display text-[11px] tracking-[0.14em] text-[var(--alerta)]">
              <Swords className="h-4 w-4" aria-hidden="true" />
              JEFE DE SECTOR · INTEGRIDAD DEL NÚCLEO
            </span>
            <div
              className="ml-auto flex items-center gap-1.5"
              role="status"
              aria-label={`${shields} de ${lesson.boss.shields} escudos`}
            >
              {Array.from({ length: lesson.boss.shields }, (_, i) =>
                i < shields ? (
                  <Shield key={i} className="h-4 w-4 fill-[var(--cian)] text-[var(--cian)]" aria-hidden="true" />
                ) : (
                  <ShieldOff key={i} className="h-4 w-4 text-[var(--alerta)]" aria-hidden="true" />
                )
              )}
            </div>
          </div>
          {bossNotice && (
            <p className="mt-2 border-l-2 border-[var(--ambar)] bg-[rgba(242,184,75,.08)] px-3 py-2 text-sm text-[var(--ambar)]">
              {bossNotice}
            </p>
          )}
        </div>
      )}

      {/* pestañas móviles: teoría ↔ ejercicio (solo ≤1023 px) */}
      {exercises.length > 0 && (
        <div role="tablist" aria-label="Alternar teoría y ejercicio" className="lesson-tabs relative z-[1] lg:hidden">
          <button
            role="tab"
            aria-selected={tab === 'teoria'}
            className={`lesson-tab${tab === 'teoria' ? ' is-active' : ''}`}
            onClick={() => setTab('teoria')}
          >
            <Cpu className="h-4 w-4" aria-hidden="true" />
            REGISTRO
          </button>
          <button
            role="tab"
            aria-selected={tab === 'ejercicio'}
            className={`lesson-tab${tab === 'ejercicio' ? ' is-active' : ''}`}
            onClick={() => setTab('ejercicio')}
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            EJERCICIO {Math.min(exIdx + 1, exercises.length)}/{exercises.length}
          </button>
        </div>
      )}

      {/* cuerpo: teoría + ejercicio */}
      <div className="relative z-[1] grid min-h-0 flex-1 gap-4 lg:grid-cols-2">
        <section
          aria-label="Teoría"
          className={`hud-panel corners min-h-0 overflow-y-auto console-scroll${tab === 'teoria' ? '' : ' hidden'} lg:block`}
        >
          <i className="cn" aria-hidden="true" />
          <div className="panel-head">
            <span className="led" aria-hidden="true" />
            <span className="kicker" style={{ fontSize: 10 }}>
              REGISTRO RECUPERADO · LECCIÓN {idx + 1} DE {mission.lessons.length}
            </span>
            <span className="chip" style={{ marginLeft: 'auto' }}>~{lesson.minutes} MIN</span>
          </div>
          <div className="px-6 py-5 lg:px-7">
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-code text-[11px] tracking-[0.15em] text-muted-foreground">
              <span style={{ color: 'var(--ambar)' }}>{lesson.xp} XP</span>
              <span aria-hidden="true">·</span>
              <span>{exercises.length} {exercises.length === 1 ? 'EJERCICIO' : 'EJERCICIOS'}</span>
              <span aria-hidden="true">·</span>
              <span style={{ color: 'var(--exito)' }}>SEÑAL ESTABLE</span>
            </div>
            {lesson.theory.map((b, i) => (
              <motion.div
                key={`${lesson.id}-${i}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.07, 0.6), duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              >
                <TheoryBlock block={b} nexEstado={justPassed ? 'exito' : bossNotice ? 'alerta' : 'habla'} />
              </motion.div>
            ))}

            {/* Fin del registro: en móvil la pestaña de ejercicio queda fuera
                de la vista; este CTA guía el siguiente paso (en escritorio
                ambos paneles conviven y no hace falta) */}
            {exercises.length > 0 && !passed && !justPassed && (
              <div className="mt-8 border-t border-[var(--linea)] pt-5 lg:hidden">
                <p className="text-sm text-muted-foreground">
                  Fin del registro. Es hora de comprobar lo aprendido:
                </p>
                <button
                  onClick={() => {
                    playSound('click');
                    setTab('ejercicio');
                  }}
                  className="btn-hud btn--primary mt-3 w-full justify-center"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  Ir al ejercicio {Math.min(exIdx + 1, exercises.length)} de {exercises.length}
                </button>
                {onOpenTaller && lesson.tallerTab && (
                  <button
                    onClick={() => {
                      playSound('click');
                      onOpenTaller({ lessonId: lesson.id, exIdx, tab: 'teoria' }, lesson.tallerTab);
                    }}
                    className="btn-hud btn--ghost mt-2.5 w-full justify-center"
                  >
                    <Wrench className="h-4 w-4" aria-hidden="true" />
                    Ir al taller: {TALLER_TAB_LABEL[lesson.tallerTab]}
                  </button>
                )}
              </div>
            )}

            {(passed || justPassed) && (
              <div ref={passBoxRef} className="xp-pop corners corners--exito mt-8 border border-[rgba(85,214,154,0.4)] bg-[rgba(85,214,154,0.07)] px-5 py-4">
                <i className="cn" aria-hidden="true" />
                <p className="font-display text-[15px] tracking-[0.1em] text-[var(--exito)]">▸ LECCIÓN SUPERADA — +{lesson.xp} XP</p>
                <p className="mt-1.5 text-sm text-foreground/85">
                  {lesson.boss && justPassed
                    ? lesson.boss.victoryText
                    : isLast
                      ? 'Has completado todas las lecciones de esta misión. El sector continúa en el mapa.'
                      : 'Puedes repasar la teoría o avanzar al siguiente registro del Códice.'}
                </p>
                {(() => {
                  const shownStars = lastEarned ?? starsOf(lessonStars, completedLessons, lesson.id);
                  const labels = lesson.boss ? BOSS_STAR_LABELS : STAR_LABELS;
                  return (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <StarRating value={shownStars} size={16} />
                      <span className="font-code text-[10px] uppercase tracking-[0.18em] text-[var(--ambar)]">
                        {labels[shownStars]}
                      </span>
                    </div>
                  );
                })()}
                {lesson.fragmento && (
                  <p className="mt-2.5 flex items-center gap-2 border border-[rgba(0,217,245,0.25)] bg-[#050E15]/70 px-3 py-2 text-xs text-[#BFE9F2]">
                    <ScrollText className="h-3.5 w-3.5 shrink-0 text-[var(--cian)]" aria-hidden="true" />
                    Fragmento recuperado: «{lesson.fragmento.titulo}» · Archivos → Memoria recuperada
                  </p>
                )}
                <button
                  onClick={goNext}
                  className="btn-hud btn--primary mt-4"
                >
                  {isLast ? 'Volver al mapa' : 'Siguiente registro ▸'}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </section>

        <section
          aria-label="Ejercicio"
          className={`hud-panel min-h-0 overflow-y-auto console-scroll${tab === 'ejercicio' ? '' : ' hidden'} lg:flex lg:flex-col`}
        >
          <div className="panel-head">
            <span className="led" style={{ background: 'var(--ambar)', boxShadow: '0 0 8px var(--ambar)' }} aria-hidden="true" />
            <span className="kicker" style={{ fontSize: 10, color: 'var(--ambar)' }}>
              EJERCICIO {Math.min(exIdx + 1, exercises.length)} DE {exercises.length}
            </span>
            <div className="ml-auto flex items-center gap-2.5">
              {onOpenTaller && (
                <button
                  onClick={() => {
                    playSound('click');
                    onOpenTaller({ lessonId: lesson.id, exIdx, tab }, lesson.tallerTab);
                  }}
                  className={`btn-hud ${lesson.tallerTab ? 'btn--primary' : 'btn--ghost'} btn-hud--sm`}
                  title={lesson.tallerTab ? `Abrir ${TALLER_TAB_LABEL[lesson.tallerTab]} en el Taller` : 'Abrir el Taller de herramientas'}
                >
                  <Wrench aria-hidden="true" />
                  Ir al taller
                </button>
              )}
              <div className="seg" aria-hidden="true">
                {exercises.map((_, i) => (
                  <i key={i} className={i < exIdx ? 'done' : i === exIdx ? 'now' : ''} />
                ))}
              </div>
            </div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${lesson.id}-${exIdx}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col"
            >
              {exercise.type === 'code' && (
                <CodePanel
                  exercise={exercise}
                  pathHint={`terminal://asentamiento/${lesson.id}.py`}
                  onPass={() => {}}
                  onContinue={handleExerciseContinue}
                  continueLabel={continueLabel}
                  onAttempt={handleAttempt}
                />
              )}
              {exercise.type === 'input' && (
                <InputPanel
                  exercise={exercise}
                  onPass={() => {}}
                  onContinue={handleExerciseContinue}
                  continueLabel={continueLabel}
                  onAttempt={handleAttempt}
                />
              )}
              {exercise.type === 'quiz' && (
                <QuizPanel
                  exercise={exercise}
                  onPass={() => {}}
                  onContinue={handleExerciseContinue}
                  continueLabel={continueLabel}
                  onAttempt={handleAttempt}
                />
              )}
              {exercise.type === 'restaurador' && (
                <RestauradorPanel
                  exercise={exercise}
                  onPass={() => {}}
                  onContinue={handleExerciseContinue}
                  continueLabel={continueLabel}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </main>
  );
}
