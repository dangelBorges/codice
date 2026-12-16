import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, CheckCircle2, MessageSquare, X } from 'lucide-react';
import type { BriefingChoice, BriefingLine, Mission, NexEstado } from '@/content/types';
import { sceneForZone } from '@/lib/scenes';
import { NexCore } from '@/components/hud/NexCore';
import { NexVoice } from '@/components/hud/NexVoice';
import { playSound } from '@/lib/sound';

/**
 * Cinemática de aceptación de misión: fondo a pantalla completa, NEX animado
 * y diálogo escrito entre NEX y el operador con elecciones de réplica.
 */
export function BriefingView({ mission, onClose }: { mission: Mission; onClose: () => void }) {
  const briefing = mission.briefing!;
  const reduced = useReducedMotion();
  const [queue, setQueue] = useState<BriefingLine[]>(briefing.lines);
  const [idx, setIdx] = useState(0);
  const [lineKey, setLineKey] = useState(briefing.lines[0]?.text ?? '');
  const [typed, setTyped] = useState(reduced ? (briefing.lines[0]?.text.length ?? 0) : 0);
  const [mood, setMood] = useState<NexEstado>(briefing.lines[0]?.speaker === 'nex' ? briefing.lines[0].estado ?? 'habla' : 'habla');

  const current = queue[idx];
  const isLast = idx === queue.length - 1;
  const bgSrc = sceneForZone(briefing.scene) ?? briefing.scene;

  // Al cambiar de línea se reinicia el contador de caracteres durante el render
  if (lineKey !== current.text) {
    setLineKey(current.text);
    setTyped(reduced ? current.text.length : 0);
  }
  const typedCount = lineKey === current.text ? typed : (reduced ? current.text.length : 0);
  const doneTyping = typedCount >= current.text.length;

  useEffect(() => {
    if (reduced) return;
    const iv = setInterval(() => {
      setTyped((t) => Math.min(current.text.length, t + 2));
    }, 24);
    return () => clearInterval(iv);
  }, [current.text, reduced]);

  const advance = useCallback(() => {
    if (!doneTyping) {
      setTyped(current.text.length);
      return;
    }
    if (current.speaker === 'operador' || isLast) return;
    const next = queue[idx + 1];
    if (next?.speaker === 'nex') setMood(next.estado ?? 'habla');
    setIdx((i) => i + 1);
    playSound('blip');
  }, [doneTyping, current, isLast, queue, idx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if ((e.key === ' ' || e.key === 'Enter') && current.speaker === 'nex') {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, current.speaker, onClose]);

  const choose = (choice: BriefingChoice) => {
    playSound('click');
    const replyLine: BriefingLine = { speaker: 'nex', text: choice.reply, estado: choice.estado ?? 'habla' };
    setQueue((q) => [...q.slice(0, idx + 1), replyLine, ...q.slice(idx + 1)]);
    setMood(replyLine.estado ?? 'habla');
    setIdx((i) => i + 1);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[#04090F]"
      role="dialog"
      aria-modal="true"
      aria-label={`Briefing de misión: ${mission.title}`}
    >
      {/* Fondo cinematográfico a todo el viewport */}
      <motion.img
        src={bgSrc}
        alt=""
        initial={{ scale: 1.06 }}
        animate={reduced ? { scale: 1.08 } : { scale: [1.06, 1.14] }}
        transition={{ duration: 26, ease: 'linear' }}
        className="absolute inset-0 h-full w-full object-cover"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,9,15,.68) 0%, rgba(4,9,15,.22) 35%, rgba(4,9,15,.55) 62%, rgba(4,9,15,.96) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Barras de cinemática */}
      <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} className="absolute inset-x-0 top-0 z-10 h-7 origin-top bg-black/85 sm:h-9" aria-hidden="true" />
      <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} className="absolute inset-x-0 bottom-0 z-10 h-7 origin-bottom bg-black/85 sm:h-9" aria-hidden="true" />

      {/* Cabecera de la escena */}
      <div className="relative z-20 flex items-center gap-3 px-5 pt-10 sm:px-8 sm:pt-12">
        <span className="led" aria-hidden="true" />
        <p className="font-code text-[10px] uppercase tracking-[0.28em] text-[var(--cian)] sm:text-[11px]">
          {briefing.kicker ?? `Briefing de misión · ${mission.title}`}
        </p>
        <button
          onClick={onClose}
          className="ml-auto flex cursor-pointer items-center gap-1.5 border border-[var(--linea)] bg-black/40 px-3 py-1.5 font-code text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-[var(--cian)] hover:text-[var(--cian)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Omitir cinemática
        </button>
      </div>

      {/* NEX en escena */}
      <div className="relative z-20 flex flex-1 items-end justify-start px-8 pb-2 sm:px-16 lg:px-28">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.25, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
          aria-hidden="true"
        >
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(0,217,245,.22), transparent 65%)' }}
          />
          <div className="hidden sm:block">
            <NexCore estado={mood} size={176} detailed />
          </div>
          <div className="sm:hidden">
            <NexCore estado={mood} size={104} detailed />
          </div>
        </motion.div>
      </div>

      {/* Caja de diálogo */}
      <div className="relative z-20 mx-auto w-full max-w-4xl px-4 pb-11 sm:px-6 sm:pb-14">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.45 }}
          onClick={advance}
          className="hud-panel corners relative cursor-pointer border-[rgba(0,217,245,.3)] bg-[rgba(6,17,26,.9)] px-5 py-4 backdrop-blur-md sm:px-7 sm:py-5"
        >
          <i className="cn" aria-hidden="true" />
          <div className="flex items-center gap-3">
            <p
              className="font-code text-[10px] uppercase tracking-[0.28em] sm:text-[11px]"
              style={{ color: current.speaker === 'nex' ? 'var(--cian)' : 'var(--ambar)' }}
            >
              {current.speaker === 'nex' ? 'NEX ▸ Transmisión' : 'Operador ▸ Tú'}
            </p>
            {current.speaker === 'nex' && !doneTyping && <NexVoice />}
            <span className="ml-auto font-code text-[10px] tabular-nums text-muted-foreground/70">
              {idx + 1}/{queue.length}
            </span>
          </div>

          <p className="mt-2.5 min-h-[60px] text-[15.5px] leading-relaxed text-foreground/95 sm:text-[17px]">
            {current.text.slice(0, typedCount)}
            {!doneTyping && <span className="ml-0.5 inline-block h-4 w-2 animate-pulse bg-[var(--cian)] align-middle" aria-hidden="true" />}
          </p>

          <div className="mt-3 min-h-[38px]">
            {current.speaker === 'operador' && doneTyping && (
              <div className="flex flex-col gap-2">
                {current.choices.map((c, i) => (
                  <button
                    key={i}
                    onClick={(e) => {
                      e.stopPropagation();
                      choose(c);
                    }}
                    className="group flex cursor-pointer items-center gap-2.5 border border-[rgba(242,184,75,.35)] bg-[rgba(242,184,75,.05)] px-4 py-2.5 text-left text-sm text-foreground/90 transition-all hover:border-[var(--ambar)] hover:bg-[rgba(242,184,75,.12)]"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--ambar)]" aria-hidden="true" />
                    <span>{c.text}</span>
                  </button>
                ))}
              </div>
            )}

            {current.speaker === 'nex' && !isLast && (
              <p className="text-right font-code text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {doneTyping ? 'Clic o Espacio para continuar ▸' : 'Clic para completar…'}
              </p>
            )}

            <AnimatePresence>
              {isLast && doneTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-end"
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      playSound('fanfare');
                      onClose();
                    }}
                    className="btn-hud btn--primary"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {briefing.acceptLabel ?? 'Aceptar misión ▸'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
