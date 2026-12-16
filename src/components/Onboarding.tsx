import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { NexCore } from '@/components/hud/NexCore';
import { Avatar, AVATARS } from '@/components/hud/Avatar';
import { useProfile } from '@/store/profile';
import { playSound } from '@/lib/sound';

type Step = 'intro' | 'name' | 'avatar' | 'ready';

const NAME_MIN = 2;
const NAME_MAX = 20;

const stepAnim = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -14 },
  transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
};

/**
 * Primer arranque: cinemática de bienvenida + registro del operador
 * (nombre + insignia). Se muestra una sola vez; luego vive en el perfil.
 */
export function Onboarding() {
  const completeIntro = useProfile((s) => s.completeIntro);
  const [step, setStep] = useState<Step>('intro');
  const [name, setName] = useState('');
  const [avatarId, setAvatarId] = useState('nucleo');
  const [touched, setTouched] = useState(false);

  const nameOk = name.trim().length >= NAME_MIN;

  const go = (next: Step) => {
    playSound('click');
    setStep(next);
  };

  const finish = () => {
    completeIntro(name, avatarId);
    playSound('fanfare');
    toast.success('Perfil de operador creado', {
      description: `Bienvenido al Proyecto Génesis, ${name.trim()}.`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04090F]/[0.985] px-4 py-8">
      <div className="pointer-events-none absolute inset-0 opacity-[0.35]" aria-hidden="true"
        style={{ background: 'radial-gradient(ellipse 60% 45% at 50% 30%, rgba(0,217,245,0.14), transparent 70%)' }}
      />
      <div className="relative w-full max-w-2xl">
        <AnimatePresence mode="wait">
          {/* ---------- cinemática de introducción ---------- */}
          {step === 'intro' && (
            <motion.div key="intro" {...stepAnim} className="flex flex-col items-center text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="relative">
                  <div
                    className="pointer-events-none absolute inset-0 -z-10 scale-150 rounded-full opacity-70"
                    style={{ background: 'radial-gradient(circle, rgba(0,217,245,0.22), transparent 65%)' }}
                    aria-hidden="true"
                  />
                  <NexCore size={176} estado="habla" detailed />
                </div>
              </motion.div>
              <motion.p
                className="mt-6 font-code text-[11px] uppercase tracking-[0.4em] text-[var(--ambar)]"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}
              >
                Señal entrante · Proyecto Génesis
              </motion.p>
              <motion.h1
                className="mt-3 font-display text-3xl font-bold tracking-[0.06em] sm:text-4xl"
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
              >
                EL DESPERTAR <span className="text-[var(--cian)]">DEL CÓDIGO</span>
              </motion.h1>
              <motion.div
                className="mt-6 max-w-xl space-y-3 text-[15.5px] leading-relaxed text-foreground/85"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }}
              >
                <p>
                  La guerra borró la tecnología del mundo. Los archivos que sobrevivieron están
                  corruptos y nadie recuerda cómo funcionaban las máquinas.
                </p>
                <p>
                  Tú eres el operador que va a reconstruir ese conocimiento:
                  <span className="text-[var(--cian)]"> misión a misión, línea de código a línea de código</span>.
                </p>
              </motion.div>
              <motion.div
                className="mt-6 flex flex-wrap items-center justify-center gap-2.5"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}
              >
                {['Python real, desde cero', 'Funciona 100% sin internet', 'Tu progreso se guarda en este equipo'].map((t) => (
                  <span
                    key={t}
                    className="border border-[var(--linea)] bg-[rgba(0,217,245,0.05)] px-3 py-1.5 font-code text-[11px] tracking-[0.08em] text-foreground/75"
                    style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
                  >
                    {t}
                  </span>
                ))}
              </motion.div>
              <motion.div
                className="mt-9 flex flex-col items-center gap-3"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}
              >
                <button onClick={() => go('name')} className="btn-hud btn--primary">
                  Comenzar
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  onClick={() => go('name')}
                  className="font-code text-[11px] tracking-[0.15em] text-muted-foreground underline-offset-4 hover:text-[var(--cian)] hover:underline cursor-pointer"
                >
                  Omitir introducción
                </button>
              </motion.div>
            </motion.div>
          )}

          {/* ---------- nombre del operador ---------- */}
          {step === 'name' && (
            <motion.div key="name" {...stepAnim} className="flex flex-col items-center">
              <p className="font-code text-[11px] uppercase tracking-[0.4em] text-[var(--ambar)]">
                Registro de operador · Paso 1 de 2
              </p>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-[0.05em] sm:text-3xl">
                ¿CÓMO TE IDENTIFICAS?
              </h2>
              <p className="mt-3 max-w-md text-center text-sm leading-relaxed text-foreground/75">
                Este nombre aparecerá en tu consola, en tus logros y en los informes de progreso
                que puedas exportar.
              </p>
              <form
                className="mt-8 w-full max-w-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  setTouched(true);
                  if (nameOk) go('avatar');
                }}
              >
                <label htmlFor="ob-name" className="font-code text-[10px] uppercase tracking-[0.3em] text-[var(--cian)]">
                  ▸ Nombre del operador
                </label>
                <input
                  id="ob-name"
                  type="text"
                  value={name}
                  maxLength={NAME_MAX}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Escribe tu nombre…"
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full border border-[var(--linea)] bg-[#050E15] px-4 py-3 text-center font-display text-lg tracking-[0.08em] text-foreground placeholder:text-muted-foreground/50 focus:border-[var(--cian)] focus:outline-none"
                />
                {touched && !nameOk && (
                  <p className="mt-2 text-center text-xs text-[var(--alerta)]">
                    Necesitas al menos {NAME_MIN} caracteres.
                  </p>
                )}
                <div className="mt-8 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => go('intro')}
                    className="btn-hud btn--ghost"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Atrás
                  </button>
                  <button type="submit" disabled={!nameOk} className="btn-hud btn--primary">
                    Continuar
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ---------- insignia ---------- */}
          {step === 'avatar' && (
            <motion.div key="avatar" {...stepAnim} className="flex flex-col items-center">
              <p className="font-code text-[11px] uppercase tracking-[0.4em] text-[var(--ambar)]">
                Registro de operador · Paso 2 de 2
              </p>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-[0.05em] sm:text-3xl">
                ELIGE TU INSIGNIA
              </h2>
              <p className="mt-3 max-w-md text-center text-sm leading-relaxed text-foreground/75">
                Te acompañará en el mapa, en tu perfil y junto a cada logro que desbloquees.
              </p>
              <div className="mt-8 grid grid-cols-4 gap-4" role="radiogroup" aria-label="Insignias disponibles">
                {AVATARS.map((a) => {
                  const sel = a.id === avatarId;
                  return (
                    <button
                      key={a.id}
                      role="radio"
                      aria-checked={sel}
                      onClick={() => {
                        setAvatarId(a.id);
                        playSound('blip');
                      }}
                      className={`flex flex-col items-center gap-2 border px-3 py-3.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--cian)] ${
                        sel
                          ? 'border-[var(--cian)] bg-[rgba(0,217,245,0.1)] shadow-[0_0_18px_rgba(0,217,245,0.25)]'
                          : 'border-[var(--linea)] bg-[rgba(0,217,245,0.03)] hover:border-[var(--linea-2)]'
                      }`}
                      style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
                    >
                      <Avatar avatarId={a.id} size={44} />
                      <span className={`font-code text-[10px] uppercase tracking-[0.14em] ${sel ? 'text-[var(--cian)]' : 'text-muted-foreground'}`}>
                        {a.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-8 flex w-full max-w-sm items-center justify-between">
                <button onClick={() => go('name')} className="btn-hud btn--ghost">
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Atrás
                </button>
                <button onClick={() => go('ready')} className="btn-hud btn--primary">
                  Crear perfil
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {/* ---------- confirmación ---------- */}
          {step === 'ready' && (
            <motion.div key="ready" {...stepAnim} className="flex flex-col items-center text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <Avatar avatarId={avatarId} size={92} />
              </motion.div>
              <p className="mt-6 font-code text-[11px] uppercase tracking-[0.4em] text-[var(--exito)]">
                ▸ Consola vinculada
              </p>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-[0.05em] sm:text-3xl">
                BIENVENIDO, <span className="text-[var(--cian)]">{name.trim().toUpperCase()}</span>
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-foreground/75">
                Tu primera misión te espera en el Sector 0: la Sala de Máquinas.
                NEX te acompañará en cada registro.
              </p>
              <button onClick={finish} className="btn-hud btn--primary mt-9">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Iniciar primera misión
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
