import React from 'react';
import { HudSnapshot } from '../game/types';
import { CoinIcon, WingedCrestLogo } from './ScoutIcons';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  hud,
  onResume,
  onRestart,
  onTitle,
}) => {
  const isPaused = hud.phase === 'paused';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0e0b09]/74">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="w-full max-w-md rounded-md bg-[#1d1712] border-2 border-[#c9973e] shadow-[0_18px_48px_rgba(0,0,0,0.85)] p-6 text-center"
      >
        <div className="flex justify-center mb-2">
          <WingedCrestLogo className="w-11 h-11" />
        </div>

        <h2
          id="modal-title"
          className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-[#f8f1e5]"
        >
          {isPaused ? 'Expedition Paused' : 'Fallen In Action'}
        </h2>

        {!isPaused && hud.defeatReason && (
          <p className="mt-1 text-sm font-medium text-[#e08b79]">{hud.defeatReason}</p>
        )}

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded bg-[#14100d] border border-[#4c3c2b] py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#b39b7a]">
              Score
            </div>
            <div className="font-condensed text-2xl font-extrabold text-[#fff4dc] tabular-nums mt-0.5">
              {hud.score.toLocaleString()}
            </div>
          </div>

          <div className="rounded bg-[#14100d] border border-[#4c3c2b] py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#b39b7a]">
              Run Coins
            </div>
            <div className="font-condensed text-2xl font-extrabold text-[#ffd966] tabular-nums mt-0.5 flex items-center justify-center gap-1">
              <CoinIcon className="w-4 h-4" />
              {hud.coins}
            </div>
          </div>

          <div className="rounded bg-[#14100d] border border-[#4c3c2b] py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#b39b7a]">
              Distance
            </div>
            <div className="font-condensed text-2xl font-extrabold text-[#b8d4c1] tabular-nums mt-0.5">
              {hud.distance}m
            </div>
          </div>
        </div>

        <div className="mt-2.5 text-xs font-condensed tracking-wider uppercase text-[#c7ae88]">
          Best: <span className="text-[#ffd966] font-bold tabular-nums">{hud.bestScore.toLocaleString()}</span>
          <span className="ml-3">
            · Total Bank: <span className="text-[#ffd966] font-bold tabular-nums">{hud.totalCoins.toLocaleString()}</span>
          </span>
          {hud.smashedCount > 0 && (
            <span className="ml-3">
              · Smashed: <span className="text-[#6dff8e] font-bold tabular-nums">{hud.smashedCount}</span>
            </span>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {isPaused && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="w-full py-3 rounded bg-[#2c6e49] hover:bg-[#358558] text-[#f5f8f5] font-condensed text-lg font-extrabold tracking-wider uppercase border border-[#72c997] cursor-pointer"
            >
              Resume Run
            </button>
          )}

          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-full py-3 rounded bg-[#d49b35] hover:bg-[#e5ad45] text-[#17110b] font-condensed text-lg font-extrabold tracking-wider uppercase border border-[#f7d88b] cursor-pointer"
          >
            Restart
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="w-full py-2.5 rounded bg-[#272019] hover:bg-[#342a21] text-[#dfd1bc] font-condensed text-base font-bold tracking-wider uppercase border border-[#5c4938] cursor-pointer"
          >
            Shop &amp; Runners
          </button>
        </div>
      </div>
    </div>
  );
};
