import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          void install();
        }}
        className="px-4 py-3 rounded bg-[#18130f]/95 hover:bg-[#241c16] text-[#f5efe6] font-condensed text-base font-bold tracking-wider uppercase border-2 border-[#6e563b] hover:border-[#d4a34a] flex items-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.55)] cursor-pointer"
      >
        <Download className="w-4 h-4 text-[#ffd966]" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            setShowIOSGuide(true);
          }}
          className="px-4 py-3 rounded bg-[#18130f]/95 hover:bg-[#241c16] text-[#f5efe6] font-condensed text-base font-bold tracking-wider uppercase border-2 border-[#6e563b] hover:border-[#d4a34a] flex items-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.55)] cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#ffd966]" />
          Install App
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0a08]/85 p-4">
            <div className="w-full max-w-sm rounded border-2 border-[#7c613f] bg-[#18130f] p-6 shadow-[0_12px_32px_rgba(0,0,0,0.8)]">
              <h3 className="font-display text-lg font-bold uppercase tracking-wider text-[#f8f1e5]">
                Install on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-[#d4c5b0] leading-relaxed">
                1. Tap the <strong className="text-[#ffd966]">Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and tap <strong className="text-[#ffd966]">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded bg-[#d49b35] hover:bg-[#e5ad45] py-2 font-condensed text-base font-extrabold uppercase tracking-wider text-[#17110b] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded border border-[#a87b32] bg-[#1a140f] px-3 py-1.5 text-xs font-semibold text-[#ffd966] shadow-[0_4px_14px_rgba(0,0,0,0.7)]"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Playing from cache</span>
    </div>
  );
};
