import React from 'react';
import { Award, CheckCircle2, Lock, X } from 'lucide-react';
import { ACHIEVEMENTS, getAchievementProgressValue } from '../game/progression';
import { PersistentProgress } from '../game/types';
import { CoinIcon } from './ScoutIcons';

interface AchievementsModalProps {
  progress: PersistentProgress;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  progress,
  onClose,
}) => {
  const unlockedSet = new Set(progress.unlockedAchievements);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0a08]/80">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="achievements-heading"
        className="w-full max-w-lg rounded-md bg-[#1a1410] border-2 border-[#c9973e] shadow-[0_20px_50px_rgba(0,0,0,0.88)] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-[#3d3023] pb-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-6 h-6 text-[#ffd966]" />
            <h2
              id="achievements-heading"
              className="font-display text-xl sm:text-2xl font-black uppercase tracking-wider text-[#f8f1e5]"
            >
              Scout Commendations
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close achievements"
            onClick={onClose}
            className="w-8 h-8 rounded bg-[#272019] hover:bg-[#362b21] border border-[#5c4938] flex items-center justify-center text-[#dfd1bc] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 max-h-[62vh] overflow-y-auto pr-1">
          {ACHIEVEMENTS.map((ach) => {
            const done = unlockedSet.has(ach.id);
            const current = getAchievementProgressValue(ach, progress);
            const pct = Math.min(100, Math.round((current / ach.target) * 100));

            return (
              <div
                key={ach.id}
                className={`p-3 rounded border ${
                  done
                    ? 'bg-[#1c2b1e] border-[#6dff8e]/70'
                    : 'bg-[#14100d] border-[#423528]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-[#6dff8e] shrink-0 mt-0.5" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#8c7862] shrink-0 mt-1" />
                    )}
                    <div>
                      <div className="font-condensed text-base font-extrabold uppercase tracking-wide text-[#f8f1e5]">
                        {ach.title}
                      </div>
                      <p className="text-xs text-[#c7b69f]">{ach.description}</p>
                    </div>
                  </div>

                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#251e16] border border-[#6e563b] font-condensed text-xs font-bold text-[#ffd966] tabular-nums">
                    <CoinIcon className="w-3.5 h-3.5" />+{ach.rewardCoins}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2.5">
                  <div className="flex-1 h-1.5 rounded-full bg-[#0c0907] overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: done ? '#6dff8e' : '#d49b35',
                      }}
                    />
                  </div>
                  <span className="font-condensed text-xs font-bold text-[#cbbba6] tabular-nums">
                    {current.toLocaleString()} / {ach.target.toLocaleString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded bg-[#d49b35] hover:bg-[#e5ad45] text-[#17110b] font-condensed text-base font-extrabold uppercase tracking-wider border border-[#f7d88b] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
