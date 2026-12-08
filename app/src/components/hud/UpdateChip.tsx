import { CloudDownload, Loader2, RefreshCw, WifiOff, CircleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useUpdate } from '@/store/update';
import { playSound } from '@/lib/sound';

/**
 * Chip de la TopBar para actualizaciones de contenido.
 * Automático: al abrir la app con internet y al recuperar conexión.
 * Manual: clic en el chip. Si hay pack nuevo descargado, el punto ámbar
 * indica "reinicia para aplicar".
 */
export function UpdateChip() {
  const { status, pendingRestart, remoteVersion, check } = useUpdate();

  const onClick = () => {
    if (pendingRestart) {
      toast('Actualización lista', {
        description: `Contenido v${remoteVersion} descargado. Se aplicará al reiniciar.`,
        action: { label: 'Reiniciar ahora', onClick: () => window.location.reload() },
        duration: 8000,
      });
      return;
    }
    void check(true).then(() => {
      const st = useUpdate.getState();
      if (st.status === 'downloaded') {
        playSound('fanfare');
        toast.success('¡Nuevo contenido descargado!', {
          description: `Versión ${st.remoteVersion}. Se aplicará al reiniciar Códice.`,
          action: { label: 'Reiniciar ahora', onClick: () => window.location.reload() },
          duration: 10000,
        });
      } else if (st.status === 'uptodate') {
        toast('Contenido al día', { description: `Ya tienes la versión ${st.activeVersion}.` });
      } else if (st.status === 'offline') {
        toast('Sin conexión', { description: 'Códice funciona offline; cuando tengas internet buscará actualizaciones solo.' });
      } else if (st.status === 'error') {
        toast('No se pudo comprobar', { description: 'El servidor de contenido no respondió. Lo reintentaremos más tarde.' });
      }
    });
  };

  const { icon, label, cls } = chipVisual(status, pendingRestart);

  return (
    <button
      onClick={onClick}
      className={`tb-update${cls}`}
      title={
        pendingRestart
          ? `Actualización v${remoteVersion} lista — reinicia para aplicar`
          : 'Buscar actualizaciones de contenido'
      }
      aria-label={pendingRestart ? 'Actualización pendiente de reinicio' : 'Buscar actualizaciones de contenido'}
      disabled={status === 'checking'}
    >
      {icon}
      <span>{label}</span>
      {pendingRestart && <i className="tb-update-dot" aria-hidden="true" />}
    </button>
  );
}

function chipVisual(status: string, pending: boolean) {
  if (status === 'checking')
    return { icon: <Loader2 className="tb-update-spin" aria-hidden="true" />, label: 'BUSCANDO', cls: '' };
  if (pending)
    return { icon: <RefreshCw aria-hidden="true" />, label: 'REINICIAR', cls: ' pending' };
  if (status === 'offline')
    return { icon: <WifiOff aria-hidden="true" />, label: 'SIN RED', cls: ' warn' };
  if (status === 'error')
    return { icon: <CircleAlert aria-hidden="true" />, label: 'REINTENTAR', cls: ' warn' };
  return { icon: <CloudDownload aria-hidden="true" />, label: 'ACTUALIZAR', cls: '' };
}
