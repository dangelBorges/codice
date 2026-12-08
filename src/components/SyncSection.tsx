import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CloudUpload, Copy, Check, KeyRound, Link2, Link2Off, Loader2,
  QrCode, RotateCcw, ShieldCheck, WifiOff, CircleAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSync } from '@/store/sync';
import { useProfile } from '@/store/profile';
import { normalizeSyncCode, mergeAndApply, buildPayload } from '@/lib/syncProtocol';
import { encodeBackup, decodeBackup } from '@/lib/backupCode';
import { playSound } from '@/lib/sound';

/**
 * Sección del perfil: sincronización en la nube (código de operador)
 * y copia de seguridad offline (QR / código para copiar).
 */
export function SyncSection() {
  const { linked, code, status, lastSyncedAt, link, unlink, syncNow } = useSync();
  const deviceId = useSync((s) => s.deviceId);
  const seenIntro = useProfile((s) => s.seenIntro);

  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkDraft, setLinkDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreDraft, setRestoreDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const busySync = status === 'syncing';

  const doSync = async () => {
    playSound('click');
    const ok = await syncNow(false);
    if (ok) {
      playSound('success');
      toast.success('Progreso sincronizado', { description: 'Tu código de operador ya guarda todo tu avance.' });
    } else {
      const st = useSync.getState();
      if (st.status === 'offline') {
        toast('Sin conexión', { description: 'Cuando tengas internet, pulsa de nuevo o espera: Códice sincroniza solo.' });
      } else {
        toast.error('No se pudo sincronizar', { description: st.lastError ?? 'El servidor no respondió.' });
      }
    }
  };

  const copyCode = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      playSound('blip');
      toast.success(`${what} copiado`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('No se pudo copiar');
    }
  };

  const adoptCode = () => {
    const c = normalizeSyncCode(linkDraft);
    if (!c) {
      toast.error('Código no válido', { description: 'Debe tener el formato XXXX-XXXX-XXXX.' });
      return;
    }
    link(c);
    setShowLinkInput(false);
    setLinkDraft('');
    playSound('success');
    toast.success('Código vinculado', { description: 'Pulsa «Sincronizar ahora» para recuperar el progreso.' });
  };

  const doRestore = async () => {
    setBusy(true);
    const payload = await decodeBackup(restoreDraft);
    setBusy(false);
    if (!payload) {
      toast.error('Código de respaldo no válido', { description: 'Debe empezar por CODO1. y estar completo.' });
      return;
    }
    mergeAndApply(payload, deviceId);
    setRestoreOpen(false);
    setRestoreDraft('');
    playSound('fanfare');
    toast.success('Progreso restaurado', { description: 'Se fusionó con lo que había aquí: no se perdió nada.' });
  };

  return (
    <div className="mt-7">
      <p className="font-code text-[10px] uppercase tracking-[0.3em] text-[var(--ambar)]">
        ▸ Sincronización y respaldo
      </p>

      <div className="mt-3 border border-[var(--linea)] bg-[#050E15] px-4 py-4">
        {/* ------- nube ------- */}
        {!linked ? (
          <div>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Vincula este equipo con un <strong className="text-foreground">código de operador</strong> para
              guardar el progreso en la nube cuando haya internet y recuperarlo en cualquier PC.
              Sin cuentas ni correos: el código es la llave.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => {
                  const c = link();
                  playSound('success');
                  toast.success('Código de operador creado', { description: `${c} — guárdalo bien.` });
                }}
                disabled={!seenIntro}
                className="btn-hud btn--primary"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Crear mi código
              </button>
              <button onClick={() => setShowLinkInput((v) => !v)} className="btn-hud btn--ghost">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Ya tengo un código
              </button>
            </div>
            <AnimatePresence>
              {showLinkInput && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 flex items-center gap-2.5">
                    <input
                      value={linkDraft}
                      onChange={(e) => setLinkDraft(e.target.value)}
                      placeholder="XXXX-XXXX-XXXX"
                      autoComplete="off"
                      spellCheck={false}
                      aria-label="Código de operador existente"
                      className="min-w-0 flex-1 border border-[var(--linea)] bg-transparent px-3.5 py-2 font-code text-sm tracking-[0.15em] text-foreground placeholder:text-muted-foreground/50 focus:border-[var(--cian)] focus:outline-none"
                    />
                    <button onClick={adoptCode} className="btn-hud btn--primary shrink-0">
                      Vincular
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--cian)]" aria-hidden="true" />
              <span className="font-code text-sm tracking-[0.2em] text-foreground">{code}</span>
              <button
                onClick={() => code && copyCode(code, 'Código de operador')}
                className="btn-hud btn--ghost !px-2.5 !py-1.5"
                title="Copiar código de operador"
                aria-label="Copiar código de operador"
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
              <span className="ml-auto flex items-center gap-1.5 font-code text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                {status === 'syncing' && <><Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Sincronizando…</>}
                {status === 'offline' && <><WifiOff className="h-3 w-3" aria-hidden="true" /> Sin conexión</>}
                {status === 'error' && <><CircleAlert className="h-3 w-3 text-[var(--ambar)]" aria-hidden="true" /> Error</>}
                {status === 'ok' && <><Check className="h-3 w-3 text-[var(--cian)]" aria-hidden="true" /> Al día</>}
                {status === 'idle' && lastSyncedAt && <>Última: {new Date(lastSyncedAt).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</>}
              </span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              Guarda este código: es la única llave de tu progreso en la nube. Códice sincroniza
              solo al abrirse con internet; también puedes forzarlo:
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button onClick={doSync} disabled={busySync} className="btn-hud btn--primary">
                {busySync ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />}
                Sincronizar ahora
              </button>
              <button
                onClick={() => {
                  unlink();
                  playSound('click');
                  toast('Equipo desvinculado', { description: 'El progreso local no se tocó; la nube conserva la última copia.' });
                }}
                className="btn-hud btn--ghost"
              >
                <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />
                Desvincular
              </button>
            </div>
          </div>
        )}

        {/* ------- respaldo offline ------- */}
        <div className="mt-4 border-t border-[var(--linea)] pt-4">
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Sin internet:</strong> lleva tu progreso a otra PC con un
            código QR (escanéalo con el móvil) o copiando el código de respaldo.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button onClick={() => setQrOpen(true)} className="btn-hud btn--ghost">
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              Mostrar QR
            </button>
            <button onClick={() => setRestoreOpen((v) => !v)} className="btn-hud btn--ghost">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restaurar desde código
            </button>
          </div>
          <AnimatePresence>
            {restoreOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <textarea
                  value={restoreDraft}
                  onChange={(e) => setRestoreDraft(e.target.value)}
                  placeholder="Pega aquí el código CODO1.…"
                  rows={3}
                  spellCheck={false}
                  aria-label="Código de respaldo"
                  className="mt-3 w-full resize-none border border-[var(--linea)] bg-transparent px-3.5 py-2.5 font-code text-[11px] leading-relaxed text-foreground placeholder:text-muted-foreground/50 focus:border-[var(--cian)] focus:outline-none"
                />
                <div className="mt-2.5 flex justify-end">
                  <button onClick={doRestore} disabled={busy || !restoreDraft.trim()} className="btn-hud btn--primary">
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                    Restaurar
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <QrModal open={qrOpen} onClose={() => setQrOpen(false)} deviceId={deviceId} />
    </div>
  );
}

/** Modal con el QR del progreso + el código en texto para copiar. */
function QrModal({ open, onClose, deviceId }: { open: boolean; onClose: () => void; deviceId: string }) {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [backupCode, setBackupCode] = useState('');
  const [tooBig, setTooBig] = useState(false);

  useEffect(() => {
    if (!open) {
      setQrUrl(null);
      setBackupCode('');
      setTooBig(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const code = await encodeBackup(buildPayload(deviceId));
      if (cancelled) return;
      setBackupCode(code);
      try {
        const { toDataURL } = await import('qrcode');
        const url = await toDataURL(code, {
          width: 360,
          margin: 2,
          errorCorrectionLevel: 'L', // menos denso = más fácil de escanear
          color: { dark: '#06222b', light: '#d8f6ff' },
        });
        if (!cancelled) {
          setQrUrl(url);
          setTooBig(false);
        }
      } catch {
        if (!cancelled) setTooBig(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, deviceId]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center px-4" role="dialog" aria-modal="true" aria-label="Código QR de respaldo">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.22 }}
            className="hud-panel corners relative w-full max-w-sm"
          >
            <i className="cn" aria-hidden="true" />
            <div className="panel-head">
              <span className="led" aria-hidden="true" />
              <span className="kicker" style={{ fontSize: 10 }}>RESPALDO DEL PROGRESO</span>
              <button
                onClick={onClose}
                className="ml-auto font-code text-[11px] tracking-[0.15em] text-muted-foreground transition-colors hover:text-[var(--cian)] cursor-pointer"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>
            <div className="px-6 py-5 text-center">
              {qrUrl ? (
                <img src={qrUrl} alt="Código QR con tu progreso" className="mx-auto w-64 max-w-full border border-[var(--linea)]" />
              ) : (
                <div className="mx-auto flex h-64 w-64 items-center justify-center border border-[var(--linea)]">
                  {tooBig ? (
                    <p className="px-4 text-xs text-muted-foreground">El progreso es demasiado grande para un QR; usa «copiar código».</p>
                  ) : (
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--cian)]" aria-hidden="true" />
                  )}
                </div>
              )}
              <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
                Escanéalo con el móvil o copia el código. Para restaurarlo en otra PC:
                perfil → «Restaurar desde código».
              </p>
              <button
                onClick={() => void navigator.clipboard.writeText(backupCode).then(() => toast.success('Código de respaldo copiado'))}
                disabled={!backupCode}
                className="btn-hud btn--primary mx-auto mt-3"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copiar código
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
