import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultProgress,
  evaluateNewAchievements,
  loadProgress,
  saveProgress,
  unlockCharacter,
} from './progression';

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
  };
}

test('default progress has Eren unlocked and 0 coins', () => {
  const p = createDefaultProgress();
  assert.deepEqual(p.unlockedCharacters, ['eren']);
  assert.equal(p.selectedCharacter, 'eren');
  assert.equal(p.totalCoins, 0);
});

test('character unlock shop deducts exact coin cost and persists to storage', () => {
  const storage = makeMemoryStorage();
  let p = createDefaultProgress();
  p.totalCoins = 220;

  const failLevi = unlockCharacter(p, 'levi'); // costs 300
  assert.equal(failLevi.unlocked, false);
  assert.equal(failLevi.progress.totalCoins, 220);

  const buyMikasa = unlockCharacter(p, 'mikasa'); // costs 150
  assert.equal(buyMikasa.unlocked, true);
  assert.equal(buyMikasa.progress.totalCoins, 70);
  assert.ok(buyMikasa.progress.unlockedCharacters.includes('mikasa'));
  assert.equal(buyMikasa.progress.selectedCharacter, 'mikasa');

  saveProgress(buyMikasa.progress, storage);
  const reloaded = loadProgress(storage);
  assert.equal(reloaded.totalCoins, 70);
  assert.equal(reloaded.selectedCharacter, 'mikasa');
  assert.ok(reloaded.unlockedCharacters.includes('mikasa'));
});

test('all 5 achievements unlock at exact thresholds and award coin bonuses once', () => {
  let p = createDefaultProgress();

  const res = evaluateNewAchievements(p, {
    runDistance: 3000,
    odmActivationsInRun: 10,
    totalTitansSlain: 25,
    totalCoinsCollected: 500,
  });

  assert.equal(res.newlyUnlocked.length, 5);
  // 50 + 100 + 100 + 250 + 75 = 575 bonus coins
  assert.equal(res.progress.totalCoins, 575);

  // Re-evaluating should not double-award
  const second = evaluateNewAchievements(res.progress, {
    runDistance: 3500,
    odmActivationsInRun: 12,
    totalTitansSlain: 30,
    totalCoinsCollected: 600,
  });
  assert.equal(second.newlyUnlocked.length, 0);
  assert.equal(second.progress.totalCoins, 575);
});
