import { getCharacterConfig } from './characters';
import { AchievementDef, AchievementId, CharacterId, PersistentProgress } from './types';

export const PROGRESS_STORAGE_KEY = 'shiganshina_dash_progress_v2';
const LEGACY_BEST_KEY = 'shiganshina_dash_best_v1';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'cadet_graduate',
    title: 'Cadet Graduate',
    description: 'Run 500m in a single run',
    target: 500,
    rewardCoins: 50,
    scope: 'single_run',
  },
  {
    id: 'titan_slayer',
    title: 'Titan Slayer',
    description: 'Slice or smash 25 Titans total',
    target: 25,
    rewardCoins: 100,
    scope: 'lifetime',
  },
  {
    id: 'wealth_wall_rose',
    title: 'Wealth of Wall Rose',
    description: 'Collect 500 total coins',
    target: 500,
    rewardCoins: 100,
    scope: 'lifetime',
  },
  {
    id: 'humanitys_strongest',
    title: "Humanity's Strongest",
    description: 'Reach 3,000m in a single run',
    target: 3000,
    rewardCoins: 250,
    scope: 'single_run',
  },
  {
    id: 'wings_of_freedom',
    title: 'Wings of Freedom',
    description: 'Activate ODM Gear 10 times in a single run',
    target: 10,
    rewardCoins: 75,
    scope: 'single_run',
  },
];

export function createDefaultProgress(): PersistentProgress {
  return {
    totalCoins: 0,
    unlockedCharacters: ['eren'],
    selectedCharacter: 'eren',
    bestScore: 0,
    totalTitansSlain: 0,
    totalCoinsCollected: 0,
    unlockedAchievements: [],
  };
}

export function loadProgress(storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null): PersistentProgress {
  const base = createDefaultProgress();
  if (!storage) return base;

  try {
    const legacyBest = storage.getItem(LEGACY_BEST_KEY);
    if (legacyBest) {
      base.bestScore = Math.max(0, parseInt(legacyBest, 10) || 0);
    }

    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return base;

    const parsed = JSON.parse(raw) as Partial<PersistentProgress>;
    const unlockedChars = Array.isArray(parsed.unlockedCharacters)
      ? parsed.unlockedCharacters.filter((c): c is CharacterId =>
          c === 'eren' || c === 'mikasa' || c === 'levi' || c === 'armin'
        )
      : ['eren' as CharacterId];
    if (!unlockedChars.includes('eren')) unlockedChars.unshift('eren');

    const selected: CharacterId =
      parsed.selectedCharacter && unlockedChars.includes(parsed.selectedCharacter)
        ? parsed.selectedCharacter
        : 'eren';

    const unlockedAch = Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements.filter((id): id is AchievementId =>
          ACHIEVEMENTS.some((a) => a.id === id)
        )
      : [];

    return {
      totalCoins: Math.max(0, Math.floor(Number(parsed.totalCoins) || 0)),
      unlockedCharacters: Array.from(new Set(unlockedChars)),
      selectedCharacter: selected,
      bestScore: Math.max(base.bestScore, Math.floor(Number(parsed.bestScore) || 0)),
      totalTitansSlain: Math.max(0, Math.floor(Number(parsed.totalTitansSlain) || 0)),
      totalCoinsCollected: Math.max(0, Math.floor(Number(parsed.totalCoinsCollected) || 0)),
      unlockedAchievements: Array.from(new Set(unlockedAch)),
    };
  } catch {
    return base;
  }
}

export function saveProgress(
  progress: PersistentProgress,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage) return;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota failures
  }
}

export function unlockCharacter(
  progress: PersistentProgress,
  characterId: CharacterId
): { progress: PersistentProgress; unlocked: boolean } {
  if (progress.unlockedCharacters.includes(characterId)) {
    return {
      progress: { ...progress, selectedCharacter: characterId },
      unlocked: true,
    };
  }

  const cfg = getCharacterConfig(characterId);
  if (progress.totalCoins < cfg.unlockCost) {
    return { progress, unlocked: false };
  }

  const next: PersistentProgress = {
    ...progress,
    totalCoins: progress.totalCoins - cfg.unlockCost,
    unlockedCharacters: [...progress.unlockedCharacters, characterId],
    selectedCharacter: characterId,
  };
  return { progress: next, unlocked: true };
}

export interface RunProgressMetrics {
  runDistance: number;
  odmActivationsInRun: number;
  totalTitansSlain: number;
  totalCoinsCollected: number;
}

export function evaluateNewAchievements(
  progress: PersistentProgress,
  metrics: RunProgressMetrics
): { progress: PersistentProgress; newlyUnlocked: AchievementDef[] } {
  const already = new Set(progress.unlockedAchievements);
  const newlyUnlocked: AchievementDef[] = [];
  let bonusCoins = 0;

  for (const ach of ACHIEVEMENTS) {
    if (already.has(ach.id)) continue;

    let currentVal = 0;
    if (ach.id === 'cadet_graduate' || ach.id === 'humanitys_strongest') {
      currentVal = metrics.runDistance;
    } else if (ach.id === 'titan_slayer') {
      currentVal = metrics.totalTitansSlain;
    } else if (ach.id === 'wealth_wall_rose') {
      currentVal = metrics.totalCoinsCollected;
    } else if (ach.id === 'wings_of_freedom') {
      currentVal = metrics.odmActivationsInRun;
    }

    if (currentVal >= ach.target) {
      already.add(ach.id);
      newlyUnlocked.push(ach);
      bonusCoins += ach.rewardCoins;
    }
  }

  if (newlyUnlocked.length === 0) {
    return { progress, newlyUnlocked };
  }

  return {
    progress: {
      ...progress,
      totalCoins: progress.totalCoins + bonusCoins,
      unlockedAchievements: Array.from(already),
    },
    newlyUnlocked,
  };
}

export function getAchievementProgressValue(
  ach: AchievementDef,
  progress: PersistentProgress,
  runDistance = 0,
  odmActivationsInRun = 0
): number {
  if (progress.unlockedAchievements.includes(ach.id)) {
    return ach.target;
  }
  switch (ach.id) {
    case 'cadet_graduate':
    case 'humanitys_strongest':
      return Math.min(ach.target, Math.floor(runDistance));
    case 'titan_slayer':
      return Math.min(ach.target, progress.totalTitansSlain);
    case 'wealth_wall_rose':
      return Math.min(ach.target, progress.totalCoinsCollected);
    case 'wings_of_freedom':
      return Math.min(ach.target, odmActivationsInRun);
  }
}
