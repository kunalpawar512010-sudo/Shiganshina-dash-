import React from 'react';
import { Award, Lock } from 'lucide-react';
import { CHARACTER_ORDER, CHARACTERS } from '../game/characters';
import { ACHIEVEMENTS } from '../game/progression';
import { CharacterId, PersistentProgress } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import { CoinIcon, WingedCrestLogo } from './ScoutIcons';

interface TitleScreenProps {
  progress: PersistentProgress;
  onSelectOrUnlockCharacter: (char: CharacterId) => void;
  onOpenAchievements: () => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  progress,
  onSelectOrUnlockCharacter,
  onOpenAchievements,
  onStart,
}) => {
  const unlockedSet = new Set(progress.unlockedCharacters);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
      {/* Upper-left negative space lockup + Character Shop */}
      <div className="max-w-xl pointer-events-auto">
        <div className="flex items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            <WingedCrestLogo className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]" />
            <h1 className="font-display text-2xl sm:text-4xl font-black tracking-wider text-[#f8f1e5] uppercase leading-none hud-text-stroke">
              Shiganshina
              <span className="block text-[#e7b54c] mt-0.5">Dash</span>
            </h1>
          </div>

          <div
            data-testid="wallet-coins"
            className="px-3 py-1.5 rounded bg-[#16110d]/95 border-2 border-[#7c613f] flex items-center gap-2 shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
          >
            <CoinIcon className="w-5 h-5" />
            <div>
              <div className="text-[9px] font-bold uppercase tracking-widest text-[#bda582] leading-none">
                Coins
              </div>
              <div className="font-condensed text-lg font-extrabold text-[#ffd966] tabular-nums leading-tight">
                {progress.totalCoins.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* 4-Character Select & Unlock Shop */}
        <div
          className="mt-4 grid grid-cols-2 gap-2.5"
          role="radiogroup"
          aria-label="Character Select and Unlock Shop"
        >
          {CHARACTER_ORDER.map((id) => {
            const cfg = CHARACTERS[id];
            const isUnlocked = unlockedSet.has(id);
            const isSelected = progress.selectedCharacter === id;
            const canAfford = progress.totalCoins >= cfg.unlockCost;

            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={
                  isUnlocked
                    ? `${cfg.name} ${cfg.subtitle}`
                    : `Unlock ${cfg.name} for ${cfg.unlockCost} coins`
                }
                disabled={!isUnlocked && !canAfford}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectOrUnlockCharacter(id);
                }}
                className={`text-left px-3 py-2.5 rounded border-2 transition-transform flex flex-col justify-between shadow-[0_6px_18px_rgba(0,0,0,0.65)] ${
                  isSelected
                    ? 'bg-[#1f2f22]/95 cursor-pointer scale-[1.01]'
                    : isUnlocked
                      ? 'bg-[#17120e]/95 border-[#5c4938] hover:border-[#b98b48] cursor-pointer'
                      : canAfford
                        ? 'bg-[#221a12]/95 border-[#d49b35] hover:bg-[#2c2116] cursor-pointer'
                        : 'bg-[#14100d]/90 border-[#3b3025] opacity-75 cursor-not-allowed'
                }`}
                style={isSelected ? { borderColor: cfg.accentColor } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-condensed text-sm sm:text-base font-extrabold tracking-wide uppercase text-[#f8f1e5] leading-tight">
                    {cfg.name}
                  </span>

                  {isUnlocked ? (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: isSelected ? cfg.accentColor : '#5c4938',
                      }}
                    />
                  ) : (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2a2016] border border-[#80633b] font-condensed text-xs font-bold text-[#ffd966] tabular-nums shrink-0">
                      <Lock className="w-3 h-3" />
                      {cfg.unlockCost}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-[#cbbba6] mt-1 leading-snug">{cfg.subtitle}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider mt-1" style={{ color: cfg.accentColor }}>
                  [E] {cfg.abilityName}
                </p>
              </button>
            );
          })}
        </div>

        {/* Primary CTA + Achievements Button */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3 rounded bg-[#d49b35] hover:bg-[#e5ad45] active:translate-y-0.5 text-[#17110b] font-condensed text-lg sm:text-xl font-extrabold tracking-wider uppercase border-2 border-[#f7d88b] shadow-[0_6px_20px_rgba(0,0,0,0.6)] cursor-pointer transition-colors"
          >
            Deploy Now
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAchievements();
            }}
            className="px-4 py-3 rounded bg-[#18130f]/95 hover:bg-[#241c16] text-[#f5efe6] font-condensed text-base font-bold tracking-wider uppercase border-2 border-[#6e563b] hover:border-[#d4a34a] flex items-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.55)] cursor-pointer"
          >
            <Award className="w-4 h-4 text-[#ffd966]" />
            Achievements
            <span className="px-1.5 py-0.5 rounded bg-[#2a2118] text-xs text-[#ffd966] tabular-nums">
              {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
            </span>
          </button>

          <PWAInstallButton />

          {progress.bestScore > 0 && (
            <div className="px-3 py-1.5 rounded bg-[#18130f]/92 border border-[#5a4734]">
              <div className="text-[9px] uppercase tracking-widest text-[#c2a985]">Best Run</div>
              <div className="font-condensed text-lg font-bold text-[#ffd966] tabular-nums leading-tight">
                {progress.bestScore.toLocaleString()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single flat borderless control hint line in bottom safe margin */}
      <div className="flex justify-center pb-1">
        <p className="font-condensed text-[11px] sm:text-base tracking-wider sm:tracking-widest uppercase text-[#f5efe6] hud-text-stroke whitespace-nowrap">
          ← → Move · ↑ Jump · E Special · P Pause · R Restart
        </p>
      </div>
    </div>
  );
};
