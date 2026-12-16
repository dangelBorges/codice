import { useState } from 'react';
import { motion } from 'motion/react';
import { CircleAlert, KeyRound, Loader2, LogIn, User } from 'lucide-react';
import { useAuth } from '@/store/auth';
import { playSound } from '@/lib/sound';
import { NexCore } from '@/components/hud/NexCore';

/**
 * Pantalla de acceso (login obligatorio). Sin autoregistro: las cuentas
 * las crea el mentor desde su panel (Edge Function gestion-alumnos).
 * NEX da la bienvenida, fiel a la narrativa del Proyecto Génesis.
 */
export function LoginView() {
  const signIn = useAuth((s) => s.signIn);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const entrar = async () => {
    if (busy || !username.trim() || !password) return;
    setBusy(true);
    setError(null);
    playSound('click');
    const fallo = await signIn(username, password);
    setBusy(false);
    if (fallo) {
      setError(fallo);
      playSound('error');
    } else {
      playSound('fanfare');
    }
  };

  return (
    <div className="relative z-[1] flex min-h-dvh items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="hud-panel corners w-full max-w-md"
      >
        <i className="cn" aria-hidden="true" />
        <div className="panel-head">
          <span className="led" aria-hidden="true" />
          <span className="kicker" style={{ fontSize: 10 }}>PROYECTO GÉNESIS · ACCESO</span>
        </div>

        <div className="px-6 py-6 sm:px-8">
          <div className="flex items-center gap-4">
            <div className="shrink-0">
              <NexCore size={76} estado={error ? 'alerta' : busy ? 'pensando' : 'habla'} detailed />
            </div>
            <div>
              <h1 className="font-display text-2xl leading-tight text-foreground">
                Identifícate, operador
              </h1>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                Soy NEX. Tu memoria de misión vive en la nube: entra con tu
                usuario y contraseña para recuperarla.
              </p>
            </div>
          </div>

          <form
            className="mt-6 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void entrar();
            }}
          >
            <label className="flex items-center gap-2.5 border border-[var(--linea)] bg-[#050E15] px-3.5 py-2.5 focus-within:border-[var(--cian)]">
              <User className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="usuario"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-label="Nombre de usuario"
                className="min-w-0 flex-1 bg-transparent font-code text-sm tracking-[0.08em] text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2.5 border border-[var(--linea)] bg-[#050E15] px-3.5 py-2.5 focus-within:border-[var(--cian)]">
              <KeyRound className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="contraseña"
                autoComplete="current-password"
                aria-label="Contraseña"
                className="min-w-0 flex-1 bg-transparent font-code text-sm tracking-[0.08em] text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
              />
            </label>

            {error && (
              <p role="alert" className="flex items-center gap-2 text-[12.5px] text-[var(--ambar)]">
                <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}

            <button type="submit" disabled={busy || !username.trim() || !password} className="btn-hud btn--primary mt-1 justify-center">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />}
              Entrar al Códice
            </button>
          </form>

          <p className="mt-5 border-t border-[var(--linea)] pt-4 text-center text-[12px] leading-relaxed text-muted-foreground">
            ¿No tienes cuenta? Tu mentor te la crea desde su panel y te da
            el usuario y la contraseña.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
