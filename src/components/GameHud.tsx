import React from 'react';
import { Award, Flame, Pause, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import { CHARACTERS } from '../game/characters';
import { HudSnapshot } from '../game/types';
import { CoinIcon, OdmIcon, TitanIcon } from './ScoutIcons';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onActivateSpecial: () => void;
}

const SPEED_LINE_ANGLES = Array.from({ length: 24 }, (_, i) => i * 15);

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onToggleMute,
  onTogglePause,
  onRestart,
  onActivateSpecial,
}) => {
  const powerup = hud.activePowerup;
  const powerupPct = powerup
    ? Math.max(0, Math.min(100, (powerup.remaining / powerup.duration) * 100))
    : 0;
  const charCfg = CHARACTERS[hud.character];
  const specialReady = hud.specialState.charge >= 1 && hud.specialState.activeRemaining <= 0;
  const specialActive = hud.specialState.activeRemaining > 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Anime-style white speed lines around screen borders during ODM Gear boosts */}
      {hud.odmBoostActive && (
        <svg
          data-testid="odm-speed-lines"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-75"
          aria-hidden="true"
        >
          {SPEED_LINE_ANGLES.map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const innerR = 390 + (deg % 30 === 0 ? 25 : 0);
            const outerR = 720;
            const x1 = 500 + Math.cos(rad) * innerR;
            const y1 = 500 + Math.sin(rad) * innerR;
            const x2 = 500 + Math.cos(rad) * outerR;
            const y2 = 500 + Math.sin(rad) * outerR;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#ffffff"
                strokeWidth={deg % 30 === 0 ? '4.5' : '2.5'}
                strokeLinecap="round"
                opacity={deg % 45 === 0 ? '0.9' : '0.55'}
              />
            );
          })}
        </svg>
      )}

      {/* Floating "+50 NEAR MISS!" Popups */}
      {hud.nearMisses.map((nm) => (
        <div
          key={nm.id}
          data-testid="near-miss-popup"
          className="absolute -translate-x-1/2 -translate-y-1/2 font-condensed text-lg sm:text-2xl font-extrabold italic tracking-wider text-[#ffd966] hud-text-stroke whitespace-nowrap"
          style={{ left: `${nm.screenX}%`, top: `${nm.screenY}%` }}
        >
          {nm.text}
        </div>
      ))}

      {/* Main Perimeter HUD */}
      <div className="relative h-full p-4 sm:p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-4">
          {/* Top-Left Cluster: Score, Combo Multiplier + Decay Bar, Coins & Distance */}
          <div className="flex flex-col gap-2">
            <div className="px-4 py-2.5 rounded bg-[#1b1511]/92 border-2 border-[#6e563b] shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
              <div className="flex items-baseline gap-3">
                <div>
                  <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#c7ae88]">
                    Score
                  </div>
                  <div
                    data-testid="hud-score"
                    className="font-condensed text-3xl sm:text-4xl font-extrabold text-[#fff4dc] tabular-nums leading-none"
                  >
                    {hud.score.toLocaleString()}
                  </div>
                </div>
                <div className="border-l border-[#4e3d2b] pl-3">
                  <div className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#a38b6b]">
                    Best
                  </div>
                  <div className="font-condensed text-lg font-bold text-[#e6b84d] tabular-nums leading-tight">
                    {hud.bestScore.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-1.5 border-t border-[#3b2e21] flex items-center gap-3 text-sm font-condensed font-bold">
                <span className="flex items-center gap-1.5 text-[#ffd966] tabular-nums">
                  <CoinIcon className="w-4 h-4" />
                  <span data-testid="hud-coins">{hud.coins}</span>
                </span>
                <span className="text-[#d6c9b8] tabular-nums">{hud.distance} m</span>
                <span className="text-[#9cb4a3] uppercase tracking-wider text-xs">
                  {charCfg.name.split(' ')[0]} · {hud.skyPhaseLabel}
                </span>
              </div>
            </div>

            {/* Combo Multiplier & Decay Bar */}
            {hud.comboMultiplier > 1 && (
              <div
                data-testid="combo-badge"
                className="px-3 py-1.5 rounded bg-[#22170e]/92 border border-[#e6a825] shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 font-condensed text-sm font-extrabold uppercase tracking-wider text-[#ffd966]">
                    <Flame className="w-4 h-4 text-[#ff7b29]" />
                    Combo x{hud.comboMultiplier}
                  </span>
                  <span className="font-condensed text-xs font-bold text-[#f3e1bd] tabular-nums">
                    {hud.comboCount} streak
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-sm bg-[#110c08] overflow-hidden">
                  <div
                    className="h-full bg-[#ffae38] transition-[width] duration-75"
                    style={{ width: `${Math.round(hud.comboDecayRatio * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Top-Center Gaze Cue: Active Powerup Meter + Achievement Toast */}
          <div className="flex flex-col items-center gap-2">
            {powerup && (
              <div
                data-testid="active-powerup-bar"
                className={`px-4 py-2 rounded border-2 shadow-[0_4px_16px_rgba(0,0,0,0.6)] min-w-[210px] sm:min-w-[260px] ${
                  powerup.kind === 'odm'
                    ? 'bg-[#0e2026]/92 border-[#38e8ff]'
                    : 'bg-[#172816]/92 border-[#6dff8e]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {powerup.kind === 'odm' ? (
                      <OdmIcon className="w-5 h-5" />
                    ) : (
                      <TitanIcon className="w-5 h-5" />
                    )}
                    <span className="font-condensed text-sm sm:text-base font-extrabold tracking-wider uppercase text-[#f8f4ec]">
                      {powerup.kind === 'odm' ? 'ODM Gear Flight' : 'Titan Shifting'}
                    </span>
                  </div>
                  <span className="font-condensed text-base font-extrabold tabular-nums text-[#fff3cc]">
                    {powerup.remaining.toFixed(1)}s
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-sm bg-[#0a0f0d] overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${powerupPct}%`,
                      backgroundColor: powerup.kind === 'odm' ? '#38e8ff' : '#6dff8e',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Mid-Run Achievement Unlocked Toast */}
            {hud.achievementToast && (
              <div
                data-testid="achievement-toast"
                className="px-4 py-2.5 rounded bg-[#182419]/95 border-2 border-[#6dff8e] shadow-[0_8px_24px_rgba(0,0,0,0.75)] flex items-center gap-3"
              >
                <Award className="w-6 h-6 text-[#ffd966] shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#6dff8e]">
                    Achievement Unlocked
                  </div>
                  <div className="font-condensed text-base font-extrabold uppercase text-[#f8f1e5]">
                    {hud.achievementToast.title}{' '}
                    <span className="text-[#ffd966]">+{hud.achievementToast.rewardCoins} Coins</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Top-Right Utility Controls: Mute [M], Restart [R], Pause [P] */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute [M]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 rounded bg-[#1b1511]/90 border-2 border-[#6e563b] hover:border-[#d4a34a] flex items-center justify-center text-[#f3e9d8] cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart run"
              title="Restart [R]"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-10 h-10 rounded bg-[#1b1511]/90 border-2 border-[#6e563b] hover:border-[#d4a34a] flex items-center justify-center text-[#f3e9d8] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-10 h-10 rounded bg-[#1b1511]/90 border-2 border-[#6e563b] hover:border-[#d4a34a] flex items-center justify-center text-[#f3e9d8] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom-Left Special Ability Activation Slot */}
        <div className="flex items-end justify-between">
          <button
            type="button"
            tabIndex={-1}
            data-testid="special-ability-btn"
            disabled={!specialReady}
            onClick={(e) => {
              e.currentTarget.blur();
              onActivateSpecial();
            }}
            className={`pointer-events-auto px-3.5 py-2 rounded border-2 text-left transition-transform ${
              specialActive
                ? 'bg-[#1b291e]/95 border-[#6dff8e]'
                : specialReady
                  ? 'bg-[#1c1611]/95 border-[#d4a34a] hover:scale-[1.02] cursor-pointer'
                  : 'bg-[#16120e]/90 border-[#4a3a2a] opacity-80 cursor-default'
            }`}
          >
            <div className="flex items-center gap-2">
              <Zap
                className="w-4 h-4"
                style={{ color: specialReady || specialActive ? charCfg.accentColor : '#7c6a55' }}
              />
              <span className="font-condensed text-sm font-extrabold uppercase tracking-wider text-[#f8f1e5]">
                [E] {hud.specialState.name}
              </span>
              <span className="font-condensed text-xs font-bold tabular-nums text-[#ffd966]">
                {specialActive
                  ? `${hud.specialState.activeRemaining.toFixed(1)}s`
                  : specialReady
                    ? 'READY'
                    : `${Math.round(hud.specialState.charge * 100)}%`}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-sm bg-[#0b0907] overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${
                    specialActive && hud.specialState.activeDuration > 0
                      ? Math.round(
                          (hud.specialState.activeRemaining / hud.specialState.activeDuration) * 100
                        )
                      : Math.round(hud.specialState.charge * 100)
                  }%`,
                  backgroundColor: charCfg.accentColor,
                }}
              />
            </div>
          </button>

          <span className="font-condensed text-xs tracking-widest uppercase text-[#f5efe6] hud-text-stroke sm:hidden">
            Swipe Left / Right / Up
          </span>
        </div>
      </div>
    </div>
  );
};
