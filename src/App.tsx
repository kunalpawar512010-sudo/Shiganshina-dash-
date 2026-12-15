import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { GameHud } from './components/GameHud';
import { OfflineIndicator } from './components/PWAInstallButton';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { createDefaultProgress, loadProgress } from './game/progression';
import { RunnerSceneController } from './game/RunnerScene';
import { CharacterId, HudSnapshot, PersistentProgress } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  character: 'eren',
  score: 0,
  bestScore: 0,
  totalCoins: 0,
  coins: 0,
  distance: 0,
  speed: 19,
  comboCount: 0,
  comboMultiplier: 1,
  comboDecayRatio: 0,
  activePowerup: null,
  specialState: {
    name: 'Titan Transformation',
    activeRemaining: 0,
    activeDuration: 15,
    charge: 1,
  },
  smashedCount: 0,
  odmActivationsInRun: 0,
  defeatReason: '',
  muted: false,
  nearMisses: [],
  achievementToast: null,
  skyPhaseLabel: 'Daylight',
  odmBoostActive: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<RunnerSceneController | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<PersistentProgress>(() =>
    typeof window !== 'undefined' ? loadProgress() : createDefaultProgress()
  );
  const [showAchievements, setShowAchievements] = useState(false);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const controller = new RunnerSceneController(container, (snapshot, nextProgress) => {
      document.body.dataset.state = snapshot.phase;
      setHud(snapshot);
      setProgress({ ...nextProgress });
    });
    controllerRef.current = controller;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      controller.startNewRun();
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const handleSelectOrUnlockCharacter = useCallback((char: CharacterId) => {
    controllerRef.current?.selectOrUnlockCharacter(char);
  }, []);

  const handleStart = useCallback(() => {
    setShowAchievements(false);
    controllerRef.current?.startNewRun();
  }, []);

  const handleTogglePause = useCallback(() => {
    controllerRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    controllerRef.current?.toggleMute();
  }, []);

  const handleActivateSpecial = useCallback(() => {
    controllerRef.current?.activateSpecial();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    controllerRef.current?.returnToTitle();
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#181411]">
      <div
        ref={canvasMountRef}
        data-testid="runner-canvas-container"
        className="absolute inset-0 w-full h-full"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          const t = e.changedTouches[0];
          touchStartRef.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            controllerRef.current?.triggerSwipeAction(dx < 0 ? 'left' : 'right');
          } else if (dy < -24) {
            controllerRef.current?.triggerSwipeAction('jump');
          }
        }}
      />

      {hud.phase === 'title' && (
        <TitleScreen
          progress={progress}
          onSelectOrUnlockCharacter={handleSelectOrUnlockCharacter}
          onOpenAchievements={() => setShowAchievements(true)}
          onStart={handleStart}
        />
      )}

      {hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onRestart={handleStart}
          onActivateSpecial={handleActivateSpecial}
        />
      )}

      {showAchievements && hud.phase === 'title' && (
        <AchievementsModal
          progress={progress}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'gameover') && (
        <StatusModal
          hud={hud}
          onResume={handleTogglePause}
          onRestart={handleStart}
          onTitle={handleReturnToTitle}
        />
      )}

      <OfflineIndicator />
    </main>
  );
}
