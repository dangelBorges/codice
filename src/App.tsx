import { useCallback, useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { TopBar, type ViewName } from '@/components/TopBar';
import { WorldMap } from '@/components/WorldMap';
import { ArchivosView } from '@/components/ArchivosView';
import { LessonView, type LessonPosition } from '@/components/LessonView';
import { BriefingView } from '@/components/BriefingView';
import { TerminalView } from '@/components/TerminalView';
import { ParentPanel } from '@/components/ParentPanel';
import { LoginView } from '@/components/LoginView';
import { TallerView } from '@/components/taller/TallerView';
import { Onboarding } from '@/components/Onboarding';
import { ProfilePanel } from '@/components/ProfilePanel';
import { BackgroundFX } from '@/components/hud/BackgroundFX';
import { Particles } from '@/components/hud/Particles';
import { ScrollDiag } from '@/components/hud/ScrollDiag';
import { flagOn } from '@/lib/devFlags';
import type { Mission, TallerTab } from '@/content/types';
import { playSound, startAmbient } from '@/lib/sound';
import { useProgress } from '@/store/progress';
import { useProfile } from '@/store/profile';
import { buildCtx, evaluateAchievements } from '@/lib/achievements';
import { useUpdate } from '@/store/update';
import { useSync } from '@/store/sync';
import { useAuth } from '@/store/auth';
import { Loader2 } from 'lucide-react';

interface LessonReturn {
  mission: Mission;
  pos: LessonPosition;
}

export default function App() {
  const [view, setView] = useState<ViewName | 'lesson'>('map');
  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [lessonPos, setLessonPos] = useState<LessonPosition | null>(null);
  const [resumePos, setResumePos] = useState<LessonPosition | null>(null);
  const [tallerReturn, setTallerReturn] = useState<LessonReturn | null>(null);
  const [tallerTab, setTallerTab] = useState<TallerTab | undefined>(undefined);
  const [briefingMission, setBriefingMission] = useState<Mission | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const seenIntro = useProfile((s) => s.seenIntro);
  const authStatus = useAuth((s) => s.status);

  // Sesión: restaurar al abrir (el login es obligatorio)
  useEffect(() => {
    void useAuth.getState().init();
  }, []);

  useEffect(() => {
    startAmbient();
  }, []);

  // Actualización de contenido: silenciosa al abrir y al recuperar conexión.
  // Solo avisa si descargó un pack nuevo; si no hay internet, no molesta.
  useEffect(() => {
    const silent = () =>
      void useUpdate.getState().check(false).then(() => {
        const st = useUpdate.getState();
        if (st.status === 'downloaded') {
          playSound('fanfare');
          toast.success('¡Nuevo contenido descargado!', {
            description: `Versión ${st.remoteVersion}. Se aplicará al reiniciar Códice.`,
            action: { label: 'Reiniciar ahora', onClick: () => window.location.reload() },
            duration: 12000,
          });
        }
      });
    const t = setTimeout(silent, 3000); // deja arrancar la app primero
    window.addEventListener('online', silent);
    return () => {
      clearTimeout(t);
      window.removeEventListener('online', silent);
    };
  }, []);

  // Sincronización del progreso en la nube (estudiantes con sesión):
  // al entrar con internet, al recuperar conexión, y en segundo plano un
  // minuto después de cualquier avance. Todo silencioso: nunca interrumpe.
  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    const silentSync = () => {
      if (useAuth.getState().role === 'student' && navigator.onLine) {
        void useSync.getState().syncNow(true);
      }
    };
    const t = setTimeout(silentSync, 6000);
    window.addEventListener('online', silentSync);

    let debounce: ReturnType<typeof setTimeout> | null = null;
    const un = useProgress.subscribe(() => {
      if (useAuth.getState().role !== 'student') return;
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(silentSync, 60_000);
    });

    return () => {
      clearTimeout(t);
      if (debounce) clearTimeout(debounce);
      window.removeEventListener('online', silentSync);
      un();
    };
  }, [authStatus]);

  // Vigilante de logros: reacciona a cualquier cambio de progreso o de perfil.
  useEffect(() => {
    const check = () => {
      const prof = useProfile.getState();
      if (!prof.seenIntro) return;
      const fresh = evaluateAchievements(buildCtx(useProgress.getState()), prof.achievements);
      if (fresh.length === 0) return;
      prof.unlock(fresh.map((a) => a.id));
      fresh.forEach((a, i) => {
        setTimeout(() => {
          playSound('fanfare');
          toast.success(`Logro desbloqueado: ${a.title}`, { description: a.description });
        }, 400 + i * 600);
      });
    };
    const un1 = useProgress.subscribe(check);
    const un2 = useProfile.subscribe(check);
    check();
    return () => {
      un1();
      un2();
    };
  }, []);

  const openMission = (mission: Mission) => {
    // La cinemática de briefing se muestra al entrar a una misión nueva;
    // al volver del Taller o retomar una misión a medias no interrumpe.
    const started = mission.lessons.some((l) => useProgress.getState().completedLessons.includes(l.id));
    setBriefingMission(mission.briefing && !started ? mission : null);
    setActiveMission(mission);
    setLessonPos(null);
    setResumePos(null);
    setTallerReturn(null);
    setView('lesson');
  };

  const navigate = (v: ViewName) => {
    setBriefingMission(null);
    if (v === 'taller') {
      // Si el estudiante salta al Taller desde una lección (por la barra
      // superior o por «Ir al taller»), guardamos su lugar para volver.
      if (view === 'lesson' && activeMission && lessonPos) {
        setTallerReturn({ mission: activeMission, pos: lessonPos });
      } else {
        setTallerReturn(null);
      }
      setTallerTab(undefined);
      setView('taller');
      return;
    }
    setActiveMission(null);
    setLessonPos(null);
    setResumePos(null);
    setTallerReturn(null);
    setView(v);
  };

  const handlePositionChange = useCallback((pos: LessonPosition) => {
    setLessonPos(pos);
  }, []);

  const openTallerFromLesson = useCallback(
    (pos: LessonPosition, tab?: TallerTab) => {
      if (!activeMission) return;
      setTallerReturn({ mission: activeMission, pos });
      setTallerTab(tab);
      setView('taller');
    },
    [activeMission]
  );

  const backToLesson = () => {
    if (!tallerReturn) {
      navigate('map');
      return;
    }
    setActiveMission(tallerReturn.mission);
    setLessonPos(tallerReturn.pos);
    setResumePos(tallerReturn.pos);
    setTallerReturn(null);
    setView('lesson');
  };

  const returnLesson = tallerReturn?.mission.lessons.find((l) => l.id === tallerReturn.pos.lessonId);
  const returnContext =
    returnLesson && tallerReturn
      ? {
          lessonTitle: returnLesson.title,
          exerciseNumber: Math.min(tallerReturn.pos.exIdx + 1, returnLesson.exercises.length),
          exerciseCount: returnLesson.exercises.length,
        }
      : undefined;

  const screenKey = view === 'lesson' && activeMission ? `lesson-${activeMission.id}` : view;

  // Cada pantalla nueva arranca arriba. El mapa es la excepción: allí el
  // foco lo gestiona WorldMap, centrando la misión en curso.
  useEffect(() => {
    if (view !== 'map') window.scrollTo(0, 0);
  }, [view, screenKey]);

  /* Diagnóstico del temblor en WebViews Android: ?nofx=1 (o el interruptor
     del panel Mentor) desactiva TODOS los efectos visuales para biseccionar
     la causa en el dispositivo real */
  const nofx = flagOn('nofx');
  const diag = flagOn('diag');
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('codice-nofx', nofx);
    return () => root.classList.remove('codice-nofx');
  }, [nofx]);

  // Login obligatorio: sin sesión no hay Códice. El fondo animado se
  // mantiene para que la pantalla de acceso respire el mismo ambiente.
  if (authStatus !== 'authenticated') {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        {!nofx && (
          <>
            <BackgroundFX />
            <Particles />
          </>
        )}
        {authStatus === 'loading' ? (
          <div className="relative z-[1] flex min-h-dvh items-center justify-center" role="status" aria-label="Restaurando sesión">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--cian)]" aria-hidden="true" />
          </div>
        ) : (
          <LoginView />
        )}
        <Toaster
          theme="dark"
          toastOptions={{
            style: { background: '#0C2230', border: '1px solid rgba(0, 217, 245, 0.38)', color: '#DCEAF0' },
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {!nofx && (
        <>
          <BackgroundFX />
          <Particles />
        </>
      )}
      {diag && <ScrollDiag />}
      <div className="relative z-[1]">
        <TopBar view={view} onNavigate={navigate} onOpenProfile={() => setProfileOpen(true)} />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={screenKey}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {view === 'map' && <WorldMap onOpenMission={openMission} />}
            {view === 'archivos' && <ArchivosView />}
            {view === 'lesson' && activeMission && (
              <LessonView
                mission={activeMission}
                initialLessonId={resumePos?.lessonId}
                initialExerciseIdx={resumePos?.exIdx}
                initialTab={resumePos?.tab}
                onPositionChange={handlePositionChange}
                onOpenTaller={openTallerFromLesson}
                onShowBriefing={activeMission.briefing ? () => setBriefingMission(activeMission) : undefined}
                onBack={() => navigate('map')}
              />
            )}
            {view === 'terminal' && <TerminalView />}
            {view === 'taller' && (
              <TallerView
                initialTab={tallerTab}
                onBackToLesson={tallerReturn ? backToLesson : undefined}
                returnContext={returnContext}
              />
            )}
            {view === 'parent' && <ParentPanel />}
          </motion.div>
        </AnimatePresence>
      </div>

      {!seenIntro && <Onboarding />}
      {profileOpen && <ProfilePanel onClose={() => setProfileOpen(false)} />}
      <AnimatePresence>
        {briefingMission && (
          <BriefingView mission={briefingMission} onClose={() => setBriefingMission(null)} />
        )}
      </AnimatePresence>

      <Toaster
        theme="dark"
        toastOptions={{
          style: { background: '#0C2230', border: '1px solid rgba(0, 217, 245, 0.38)', color: '#DCEAF0' },
        }}
      />
    </div>
  );
}
