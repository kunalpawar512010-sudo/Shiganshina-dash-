import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activatePowerup,
  computeComboMultiplier,
  computeScore,
  computeSkyLightingAtDistance,
  createInitialRunnerState,
  LANE_WIDTH,
  ODM_FLIGHT_HEIGHT,
  pickRowPattern,
  POWERUP_DURATION,
  stepObstaclesAndCheckCollisions,
  stepPickups,
  stepRunnerPhysics,
  triggerCharacterSpecial,
} from './engineLogic';
import { ObstacleEntityData, PickupEntityData } from './types';

function makeObs(id: number, lane: -1 | 0 | 1, z = 0, kind: ObstacleEntityData['kind'] = 'titan_lurker'): ObstacleEntityData {
  return {
    id,
    kind,
    lane,
    targetLane: lane,
    x: lane * LANE_WIDTH,
    z,
    width: 2.1,
    height: kind === 'wagon' ? 1.35 : 3.55,
    depth: 1.8,
    isTitan: kind.startsWith('titan'),
    flyable: true,
    jumpable: kind === 'wagon',
    telegraphTriggered: false,
    telegraphTimer: 0,
    nearMissChecked: false,
    smashed: false,
    smashTimer: 0,
    smashVx: 0,
    smashVy: 0,
    smashVz: 0,
  };
}

test('runner switches lanes smoothly toward target X', () => {
  const state = createInitialRunnerState('eren');
  const events = stepRunnerPhysics(state, 0.016, {
    laneDelta: 1,
    jumpPressed: false,
    jumpHeld: false,
  });
  assert.equal(state.lane, 1);
  assert.equal(events.laneChanged, true);

  for (let i = 0; i < 40; i++) {
    stepRunnerPhysics(state, 0.016, { laneDelta: 0, jumpPressed: false, jumpHeld: false });
  }
  assert.ok(Math.abs(state.x - LANE_WIDTH) < 0.05);
});

test('Mikasa has 15% faster speed, double jump, and Ackerman Instinct dash slice', () => {
  const eren = createInitialRunnerState('eren');
  const mikasa = createInitialRunnerState('mikasa');
  assert.ok(mikasa.speed > eren.speed * 1.14);
  assert.equal(mikasa.maxJumps, 2);

  // First jump
  const j1 = stepRunnerPhysics(mikasa, 0.016, { laneDelta: 0, jumpPressed: true, jumpHeld: true });
  assert.equal(j1.jumped, true);

  // Mid-air second jump
  for (let i = 0; i < 8; i++) {
    stepRunnerPhysics(mikasa, 0.016, { laneDelta: 0, jumpPressed: false, jumpHeld: true });
  }
  const j2 = stepRunnerPhysics(mikasa, 0.016, { laneDelta: 0, jumpPressed: true, jumpHeld: true });
  assert.equal(j2.doubleJumped, true);

  // Ackerman Instinct slices Titan automatically
  const titan = makeObs(1, 0, 0, 'titan_lurker');
  const res = triggerCharacterSpecial(mikasa, [titan]);
  assert.equal(res.activated, true);
  assert.equal(mikasa.specialRemaining, 8.0);

  const col = stepObstaclesAndCheckCollisions(mikasa, [titan], 0.016);
  assert.equal(col.hitFatal, false);
  assert.equal(col.titansSlain, 1);
  assert.equal(titan.smashed, true);
});

test('Eren Titan Transformation lasts 15 seconds and smashes obstacles', () => {
  const eren = createInitialRunnerState('eren');
  const spec = triggerCharacterSpecial(eren, []);
  assert.equal(spec.activated, true);
  assert.equal(eren.titanRemaining, 15.0);

  const titan = makeObs(2, 0, 0, 'titan_armored');
  const col = stepObstaclesAndCheckCollisions(eren, [titan], 0.016);
  assert.equal(col.hitFatal, false);
  assert.equal(col.smashedCount, 1);
  assert.equal(eren.alive, true);
});

test('Levi Spinning Slash destroys obstacles across all lanes and has 30% faster recharge', () => {
  const levi = createInitialRunnerState('levi');
  triggerCharacterSpecial(levi, []);
  assert.equal(levi.specialRemaining, 8.0);

  const obstacles = [
    makeObs(1, -1, -1.5, 'wagon'),
    makeObs(2, 0, -2.0, 'titan_lurker'),
    makeObs(3, 1, -2.5, 'archway'),
  ];
  const col = stepObstaclesAndCheckCollisions(levi, obstacles, 0.016);
  assert.equal(col.hitFatal, false);
  assert.equal(col.smashedCount, 3);
  assert.ok(obstacles.every((o) => o.smashed));
});

test('Armin has passive coin magnet, 1.5x score multiplier, and Colossal Steam blast', () => {
  const armin = createInitialRunnerState('armin');
  const pickups: PickupEntityData[] = [
    { id: 1, type: 'coin', lane: 1, x: LANE_WIDTH, y: 1.0, z: -5, collected: false, vacuumed: false },
  ];
  for (let i = 0; i < 30; i++) {
    stepPickups(armin, pickups, 1 / 60);
  }
  assert.equal(armin.coins, 1);

  const obstacles = [makeObs(1, -1, -20, 'titan_lurker'), makeObs(2, 1, -45, 'wagon')];
  const blast = triggerCharacterSpecial(armin, obstacles);
  assert.equal(blast.activated, true);
  assert.equal(blast.blastedCount, 2);
  assert.equal(blast.titansSlain, 1);

  const erenEquivalent = createInitialRunnerState('eren');
  erenEquivalent.distance = 100;
  erenEquivalent.coins = 4;
  armin.distance = 100;
  armin.coins = 4;
  armin.bonusScore = 0;
  assert.equal(computeScore(armin), Math.floor(computeScore(erenEquivalent) * 1.5));
});

test('combo multiplier scales x2, x3, x4 and decays after timeout', () => {
  assert.equal(computeComboMultiplier(0), 1);
  assert.equal(computeComboMultiplier(5), 2);
  assert.equal(computeComboMultiplier(12), 3);
  assert.equal(computeComboMultiplier(22), 4);

  const state = createInitialRunnerState('eren');
  const pickups: PickupEntityData[] = Array.from({ length: 6 }, (_, i) => ({
    id: i + 1,
    type: 'coin',
    lane: 0,
    x: 0,
    y: 1.0,
    z: 0,
    collected: false,
    vacuumed: false,
  }));
  stepPickups(state, pickups, 0.016);
  assert.equal(state.comboMultiplier, 2);

  // Advance past 2.8s decay window
  for (let i = 0; i < 65; i++) {
    stepRunnerPhysics(state, 0.05, { laneDelta: 0, jumpPressed: false, jumpHeld: false });
  }
  assert.equal(state.comboMultiplier, 1);
  assert.equal(state.comboCount, 0);
});

test('near miss awards +50 bonus when passing closely beside an obstacle', () => {
  const state = createInitialRunnerState('eren');
  state.lane = 1;
  state.x = LANE_WIDTH; // 3.2m right lane

  const obs = makeObs(9, 0, 1.0, 'wagon'); // center lane x = 0, just passed z = 0
  const col = stepObstaclesAndCheckCollisions(state, [obs], 0.016);
  assert.equal(col.hitFatal, false);
  assert.equal(col.nearMissPositions.length, 1);
  assert.equal(state.bonusScore, 50);
});

test('sky lighting transitions from Daylight to Sunset to Night with distance', () => {
  assert.equal(computeSkyLightingAtDistance(50).phaseLabel, 'Daylight');
  assert.equal(computeSkyLightingAtDistance(650).phaseLabel, 'Sunset');
  assert.equal(computeSkyLightingAtDistance(1150).phaseLabel, 'Night');
});

test('ODM Gear powerup grants 5 seconds of flight above street obstacles', () => {
  const state = createInitialRunnerState('eren');
  activatePowerup(state, 'odm');
  assert.equal(state.odmRemaining, POWERUP_DURATION);
  assert.equal(state.odmActivationsInRun, 1);
  assert.ok(ODM_FLIGHT_HEIGHT > 3.7);
});

test('pattern generator always leaves at least one open lane', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 40; i++) {
    const row = pickRowPattern(i * 1.5, rng);
    const blocked = new Set(row.obstacles.map((o) => o.lane));
    assert.ok(blocked.size <= 2);
  }
});
