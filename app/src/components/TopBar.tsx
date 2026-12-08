import { Flame, Map, TerminalSquare, GraduationCap, Database, Wrench } from 'lucide-react';
import { useProgress, levelFromXp } from '@/store/progress';
import { useProfile } from '@/store/profile';
import { NexCore } from '@/components/hud/NexCore';
import { EnergyBar } from '@/components/hud/EnergyBar';
import { SoundToggle } from '@/components/hud/SoundToggle';
import { UpdateChip } from '@/components/hud/UpdateChip';
import { Avatar } from '@/components/hud/Avatar';

export type ViewName = 'map' | 'archivos' | 'terminal' | 'parent' | 'taller';

export function TopBar({
  view,
  onNavigate,
  onOpenProfile,
}: {
  view: ViewName | 'lesson';
  onNavigate: (v: ViewName) => void;
  onOpenProfile: () => void;
}) {
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => s.streakDays);
  const operatorName = useProfile((s) => s.name);
  const avatarId = useProfile((s) => s.avatarId);
  const { level, intoLevel, needed } = levelFromXp(xp);

  const navBtn = (v: ViewName, label: string, Icon: typeof Map) => (
    <button
      key={v}
      onClick={() => onNavigate(v)}
      className={`tb-btn${view === v ? ' active' : ''}`}
      aria-current={view === v ? 'page' : undefined}
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </button>
  );

  return (
    <header className="topbar">
      <button
        onClick={() => onNavigate('map')}
        className="tb-brand"
        aria-label="Códice — ir al mapa"
      >
        <NexCore size={32} estado={view === 'lesson' ? 'habla' : 'reposo'} />
        <span className="tb-word">
          CÓDICE
          <small>PROYECTO GÉNESIS</small>
        </span>
      </button>

      <nav className="tb-nav" aria-label="Navegación principal">
        {navBtn('map', 'Mapa', Map)}
        {navBtn('archivos', 'Archivos', Database)}
        {navBtn('terminal', 'Terminal', TerminalSquare)}
        {navBtn('taller', 'Taller', Wrench)}
        {navBtn('parent', 'Mentor', GraduationCap)}
      </nav>

      <div className="tb-stats">
        <button
          onClick={onOpenProfile}
          className="tb-profile"
          title="Perfil del operador: estadísticas, logros e insignia"
          aria-label="Abrir perfil del operador"
        >
          <Avatar avatarId={avatarId} size={24} />
          <span>{operatorName || 'Operador'}</span>
        </button>
        <UpdateChip />
        <SoundToggle />
        <div
          className="tb-stat"
          title={`Racha de ${streak} ${streak === 1 ? 'día' : 'días'} de estudio`}
        >
          <Flame
            style={{ color: streak > 0 ? 'var(--ambar)' : 'var(--muted)' }}
            aria-hidden="true"
          />
          <span style={{ color: streak > 0 ? 'var(--ambar)' : 'var(--muted)' }} className="tabular-nums">
            {streak}
          </span>
        </div>
        <div className="tb-xp" title={`${intoLevel} / ${needed} XP para el nivel ${level + 1}`}>
          <span className="tb-nv">NV. {level}</span>
          <EnergyBar value={intoLevel} max={needed} />
          <span className="tb-stat tabular-nums" style={{ color: 'var(--muted)' }}>{xp} XP</span>
        </div>
      </div>
    </header>
  );
}
