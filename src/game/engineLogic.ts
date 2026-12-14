import { getCharacterConfig } from './characters';
import {
  ActivePowerupState,
  ActiveSpecialState,
  CharacterId,
  LaneIndex,
  ObstacleEntityData,
  ObstacleKind,
  PickupEntityData,
  PowerupKind,
  RunnerPhysicsState,
} from './types';

export const LANE_WIDTH = 3.2;
export const STREET_WIDTH = LANE_WIDTH * 3 + 1.6;
export const BASE_SPEED = 18.5;
export const MAX_SPEED = 37.5;
export const SPEED_RAMP_PER_SEC = 0.24;

export const JUMP_VELOCITY = 15.2;
export const GRAVITY = -40.0;
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER_TIME = 0.12;

export const POWERUP_DURATION = 5.0;
export const ODM_FLIGHT_HEIGHT = 4.35;
export const TITAN_VACUUM_RADIUS = 14.0;
export const TITAN_VACUUM_SPEED = 38.0;

export const COIN_VALUE = 25;
export const SMASH_BONUS = 50;
export const NEAR_MISS_BONUS = 50;
export const COMBO_WINDOW = 2.8;

export const OBSTACLE_SPECS: Record<
  ObstacleKind,
  { width: number; height: number; depth: number; isTitan: boolean; jumpable: boolean; flyable: boolean }
> = {
  wagon: { width: 2.1, height: 1.35, depth: 2.8, isTitan: false, jumpable: true, flyable: true },
  barricade: { width: 2.3, height: 1.05, depth: 1.1, isTitan: false, jumpable: true, flyable: true },
  archway: { width: 2.5, height: 2.6, depth: 1.4, isTitan: false, jumpable: false, flyable: true },
  titan_lurker: { width: 2.1, height: 3.55, depth: 1.8, isTitan: true, jumpable: false, flyable: true },
  titan_runner: { width: 2.1, height: 3.45, depth: 1.8, isTitan: true, jumpable: false, flyable: true },
  titan_armored: { width: 2.4, height: 3.7, depth: 2.1, isTitan: true, jumpable: false, flyable: true },
};

export function laneToX(lane: LaneIndex): number {
  return lane * LANE_WIDTH;
}

export function clampLane(lane: number): LaneIndex {
  if (lane <= -1) return -1;
  if (lane >= 1) return 1;
  return 0;
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function computeComboMultiplier(comboCount: number): number {
  if (comboCount >= 22) return 4;
  if (comboCount >= 12) return 3;
  if (comboCount >= 5) return 2;
  return 1;
}

export function registerComboHit(state: RunnerPhysicsState, amount = 1): void {
  state.comboCount += amount;
  state.comboMultiplier = computeComboMultiplier(state.comboCount);
  state.comboDecayTimer = COMBO_WINDOW;
}

export function createInitialRunnerState(character: CharacterId = 'eren'): RunnerPhysicsState {
  const cfg = getCharacterConfig(character);
  return {
    character,
    lane: 0,
    x: 0,
    y: 0,
    vy: 0,
    isGrounded: true,
    jumpsUsed: 0,
    maxJumps: cfg.canDoubleJump ? 2 : 1,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    squashX: 1,
    squashY: 1,
    odmRemaining: 0,
    titanRemaining: 0,
    specialRemaining: 0,
    specialCharge: 1.0, // Starts ready on deployment so players can test or unleash anytime!
    comboCount: 0,
    comboMultiplier: 1,
    comboDecayTimer: 0,
    distance: 0,
    coins: 0,
    bonusScore: 0,
    smashedCount: 0,
    odmActivationsInRun: 0,
    runTime: 0,
    speed: BASE_SPEED * cfg.speedMultiplier,
    hitstopTimer: 0,
    trauma: 0,
    alive: true,
    defeatReason: '',
  };
}

export function computeScore(
  state: Pick<RunnerPhysicsState, 'character' | 'distance' | 'coins' | 'bonusScore'>
): number {
  const cfg = getCharacterConfig(state.character);
  const raw = Math.floor(state.distance * 2) + state.coins * COIN_VALUE + state.bonusScore;
  return Math.floor(raw * cfg.scoreMultiplier);
}

export function getActivePowerup(
  state: Pick<RunnerPhysicsState, 'character' | 'odmRemaining' | 'titanRemaining' | 'specialRemaining'>
): ActivePowerupState | null {
  if (state.titanRemaining > 0) {
    const titanMax = state.character === 'eren' ? Math.max(POWERUP_DURATION, getCharacterConfig('eren').abilityDuration) : POWERUP_DURATION;
    return {
      kind: 'titan',
      remaining: state.titanRemaining,
      duration: state.titanRemaining > POWERUP_DURATION ? titanMax : POWERUP_DURATION,
    };
  }
  if (state.odmRemaining > 0) {
    return {
      kind: 'odm',
      remaining: state.odmRemaining,
      duration: POWERUP_DURATION,
    };
  }
  return null;
}

export function getActiveSpecialState(state: RunnerPhysicsState): ActiveSpecialState {
  const cfg = getCharacterConfig(state.character);
  const activeRem =
    state.character === 'eren' && state.specialRemaining > 0
      ? state.titanRemaining
      : state.specialRemaining;
  return {
    name: cfg.abilityName,
    activeRemaining: activeRem,
    activeDuration: cfg.abilityDuration,
    charge: state.specialCharge,
  };
}

export function isTitanFormActive(state: Pick<RunnerPhysicsState, 'titanRemaining'>): boolean {
  return state.titanRemaining > 0;
}

export function activatePowerup(state: RunnerPhysicsState, kind: PowerupKind): void {
  const cfg = getCharacterConfig(state.character);
  if (kind === 'odm') {
    state.odmRemaining = POWERUP_DURATION;
    state.titanRemaining = 0;
    state.vy = Math.max(state.vy, 6.0);
    state.isGrounded = false;
    state.odmActivationsInRun += 1;
    // Levi's 30% faster ODM recharge also tops up his special gauge on ODM bursts
    state.specialCharge = Math.min(1, state.specialCharge + 0.25 * cfg.odmRechargeMultiplier);
  } else {
    state.titanRemaining = Math.max(state.titanRemaining, POWERUP_DURATION);
    state.odmRemaining = 0;
    state.trauma = Math.min(1, state.trauma + 0.55);
  }
}

export interface SpecialTriggerResult {
  activated: boolean;
  blastedCount: number;
  titansSlain: number;
}

export function triggerCharacterSpecial(
  state: RunnerPhysicsState,
  obstacles: ObstacleEntityData[]
): SpecialTriggerResult {
  if (!state.alive || state.specialCharge < 1 || state.specialRemaining > 0) {
    return { activated: false, blastedCount: 0, titansSlain: 0 };
  }

  const cfg = getCharacterConfig(state.character);
  state.specialCharge = 0;

  if (state.character === 'eren') {
    // Eren's 15s Titan Transformation
    state.titanRemaining = cfg.abilityDuration;
    state.specialRemaining = cfg.abilityDuration;
    state.odmRemaining = 0;
    state.trauma = Math.min(1, state.trauma + 0.65);
    return { activated: true, blastedCount: 0, titansSlain: 0 };
  }

  if (state.character === 'mikasa' || state.character === 'levi') {
    // Mikasa 8s Ackerman Instinct dash OR Levi 8s Spinning Slash blade vortex
    state.specialRemaining = cfg.abilityDuration;
    state.trauma = Math.min(1, state.trauma + 0.4);
    return { activated: true, blastedCount: 0, titansSlain: 0 };
  }

  // Armin's Colossal Steam: instantly blasts away all visible obstacles ahead!
  let blastedCount = 0;
  let titansSlain = 0;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.smashed) continue;
    if (obs.z >= -105 && obs.z <= 8) {
      obs.smashed = true;
      obs.smashTimer = 0;
      obs.smashVx = (obs.x >= state.x ? 1 : -1) * (12 + (obs.id % 6) * 2);
      obs.smashVy = 18;
      obs.smashVz = -26;
      blastedCount += 1;
      if (obs.isTitan) titansSlain += 1;
    }
  }
  if (blastedCount > 0) {
    registerComboHit(state, blastedCount);
    state.smashedCount += blastedCount;
    state.bonusScore += blastedCount * SMASH_BONUS * state.comboMultiplier;
  }
  state.hitstopTimer = 0.05;
  state.trauma = 0.85;
  return { activated: true, blastedCount, titansSlain };
}

export interface StepInput {
  laneDelta: -1 | 0 | 1;
  jumpPressed: boolean;
  jumpHeld: boolean;
}

export interface StepEvents {
  jumped: boolean;
  doubleJumped: boolean;
  landed: boolean;
  laneChanged: boolean;
}

export function stepRunnerPhysics(
  state: RunnerPhysicsState,
  dt: number,
  input: StepInput
): StepEvents {
  const events: StepEvents = {
    jumped: false,
    doubleJumped: false,
    landed: false,
    laneChanged: false,
  };

  if (!state.alive) return events;

  const cfg = getCharacterConfig(state.character);

  // Decay trauma in real time
  state.trauma = Math.max(0, state.trauma - dt * 1.9);

  // Hitstop freezes simulation kinematics briefly
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return events;
  }

  state.runTime += dt;
  const baseRamp = Math.min(MAX_SPEED, BASE_SPEED + state.runTime * SPEED_RAMP_PER_SEC);
  const instinctBoost = state.character === 'mikasa' && state.specialRemaining > 0 ? 1.38 : 1.0;
  state.speed = baseRamp * cfg.speedMultiplier * instinctBoost;
  state.distance += state.speed * dt;

  // Powerup timers
  if (state.odmRemaining > 0) {
    state.odmRemaining = Math.max(0, state.odmRemaining - dt);
  }
  if (state.titanRemaining > 0) {
    state.titanRemaining = Math.max(0, state.titanRemaining - dt);
  }
  if (state.specialRemaining > 0) {
    state.specialRemaining = Math.max(0, state.specialRemaining - dt);
  } else if (state.specialCharge < 1) {
    // Recharge special gauge smoothly over time (Levi recharges 30% faster)
    const rate = (1 / cfg.abilityCooldown) * cfg.odmRechargeMultiplier;
    state.specialCharge = Math.min(1, state.specialCharge + rate * dt);
  }

  // Combo decay timer
  if (state.comboCount > 0) {
    state.comboDecayTimer = Math.max(0, state.comboDecayTimer - dt);
    if (state.comboDecayTimer === 0) {
      state.comboCount = 0;
      state.comboMultiplier = 1;
    }
  }

  // Lane switching
  if (input.laneDelta !== 0) {
    const nextLane = clampLane(state.lane + input.laneDelta);
    if (nextLane !== state.lane) {
      state.lane = nextLane;
      events.laneChanged = true;
    }
  }

  const targetX = laneToX(state.lane);
  state.x = expDamp(state.x, targetX, 15.5 * cfg.laneAgilityMultiplier, dt);

  // Recover squash-and-stretch exponentially
  state.squashX = expDamp(state.squashX, 1, 14, dt);
  state.squashY = expDamp(state.squashY, 1, 14, dt);

  // Jump buffering & coyote time
  if (input.jumpPressed) {
    state.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.isGrounded) {
    state.coyoteTimer = COYOTE_TIME;
    state.jumpsUsed = 0;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  const isOdmFlying = state.odmRemaining > 0;

  if (isOdmFlying) {
    state.y = expDamp(state.y, ODM_FLIGHT_HEIGHT, 8.5, dt);
    state.vy = 0;
    state.isGrounded = false;
    state.jumpBufferTimer = 0;
  } else {
    if (state.jumpBufferTimer > 0) {
      if (state.coyoteTimer > 0) {
        state.vy = JUMP_VELOCITY * cfg.jumpMultiplier;
        state.isGrounded = false;
        state.jumpsUsed = 1;
        state.coyoteTimer = 0;
        state.jumpBufferTimer = 0;
        state.squashX = 0.84;
        state.squashY = 1.2;
        events.jumped = true;
      } else if (state.jumpsUsed < state.maxJumps) {
        // Mikasa Double Jump!
        state.vy = JUMP_VELOCITY * 0.94 * cfg.jumpMultiplier;
        state.jumpsUsed += 1;
        state.jumpBufferTimer = 0;
        state.squashX = 0.82;
        state.squashY = 1.22;
        events.doubleJumped = true;
      }
    }

    if (!input.jumpHeld && state.vy > 4.5) {
      state.vy *= 0.48;
    }

    state.vy += GRAVITY * dt;
    state.y += state.vy * dt;

    if (state.y <= 0) {
      if (!state.isGrounded && state.vy < -5) {
        state.squashX = 1.22;
        state.squashY = 0.78;
        events.landed = true;
      }
      state.y = 0;
      state.vy = 0;
      state.isGrounded = true;
      state.jumpsUsed = 0;
    }
  }

  return events;
}

export function stepPickups(
  state: RunnerPhysicsState,
  pickups: PickupEntityData[],
  dt: number
): { collectedCoins: number; collectedPowerups: PowerupKind[] } {
  let collectedCoins = 0;
  const collectedPowerups: PowerupKind[] = [];
  const cfg = getCharacterConfig(state.character);
  const isTitan = state.titanRemaining > 0;
  const magnetRadius = isTitan ? TITAN_VACUUM_RADIUS : cfg.passiveMagnetRadius;

  const playerCenterY = state.y + (isTitan ? 1.8 : 1.0);
  const playerRadiusX = isTitan ? 1.8 : 1.05;
  const playerRadiusZ = isTitan ? 1.8 : 1.15;
  const playerRadiusY = isTitan ? 2.6 : 1.4;

  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (p.collected) continue;

    if (magnetRadius > 0 && p.type === 'coin') {
      const dx = state.x - p.x;
      const dy = playerCenterY - p.y;
      const dz = 0 - p.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq <= magnetRadius * magnetRadius) {
        p.vacuumed = true;
      }
      if (p.vacuumed && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const pullSpeed = isTitan ? TITAN_VACUUM_SPEED : 26.0;
        const step = Math.min(dist, pullSpeed * dt);
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
        p.z += (dz / dist) * step;
      }
    }

    const dx = Math.abs(state.x - p.x);
    const dy = Math.abs(playerCenterY - p.y);
    const dz = Math.abs(p.z);

    if (dx < playerRadiusX && dy < playerRadiusY && dz < playerRadiusZ) {
      p.collected = true;
      if (p.type === 'coin') {
        state.coins += 1;
        registerComboHit(state, 1);
        // Add extra combo multiplier bonus beyond base coin value
        if (state.comboMultiplier > 1) {
          state.bonusScore += COIN_VALUE * (state.comboMultiplier - 1);
        }
        state.specialCharge = Math.min(1, state.specialCharge + 0.03 * cfg.odmRechargeMultiplier);
        collectedCoins += 1;
      } else {
        activatePowerup(state, p.type);
        collectedPowerups.push(p.type);
      }
    }
  }

  return { collectedCoins, collectedPowerups };
}

export interface ObstacleCollisionOutcome {
  hitFatal: boolean;
  smashedCount: number;
  titansSlain: number;
  telegraphsStarted: number;
  nearMissPositions: Array<{ x: number; y: number }>;
}

export function stepObstaclesAndCheckCollisions(
  state: RunnerPhysicsState,
  obstacles: ObstacleEntityData[],
  dt: number
): ObstacleCollisionOutcome {
  let hitFatal = false;
  let smashedCount = 0;
  let titansSlain = 0;
  let telegraphsStarted = 0;
  const nearMissPositions: Array<{ x: number; y: number }> = [];

  const isTitan = state.titanRemaining > 0;
  const isAckermanDash = state.character === 'mikasa' && state.specialRemaining > 0;
  const isSpinningSlash = state.character === 'levi' && state.specialRemaining > 0;
  const isInvincibleBreaker = isTitan || isAckermanDash || isSpinningSlash;

  const playerHalfWidth = isTitan ? 1.05 : 0.42;
  const playerHalfDepth = isTitan ? 1.05 : 0.45;
  const playerBottom = state.y;
  const playerTop = state.y + (isTitan ? 4.4 : 1.75);

  const smashObstacle = (obs: ObstacleEntityData) => {
    obs.smashed = true;
    obs.smashTimer = 0;
    obs.smashVx = (obs.x >= state.x ? 1 : -1) * (10 + (obs.id % 5) * 2);
    obs.smashVy = 15;
    obs.smashVz = -22;
    registerComboHit(state, 1);
    state.smashedCount += 1;
    state.bonusScore += SMASH_BONUS * state.comboMultiplier;
    state.hitstopTimer = 0.035;
    state.trauma = Math.min(1, state.trauma + 0.35);
    smashedCount += 1;
    if (obs.isTitan) titansSlain += 1;
  };

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];

    if (obs.smashed) {
      obs.smashTimer += dt;
      obs.x += obs.smashVx * dt;
      obs.smashVy -= 28 * dt;
      obs.z += obs.smashVz * dt;
      continue;
    }

    if (obs.kind === 'titan_runner' && !obs.telegraphTriggered && obs.z > -38 && obs.z < -20) {
      obs.telegraphTriggered = true;
      obs.telegraphTimer = 0.65;
      telegraphsStarted += 1;
    }

    if (obs.telegraphTimer > 0) {
      obs.telegraphTimer = Math.max(0, obs.telegraphTimer - dt);
      if (obs.telegraphTimer === 0) {
        obs.lane = obs.targetLane;
      }
    }

    const desiredX = laneToX(obs.lane);
    obs.x = expDamp(obs.x, desiredX, 9.5, dt);

    // Levi's Spinning Slash sweeps ALL 3 lanes around him!
    if (isSpinningSlash && obs.z > -5.5 && obs.z < 2.2) {
      smashObstacle(obs);
      continue;
    }

    // Check Near Miss as obstacle passes z = 0 without colliding
    if (!obs.nearMissChecked && obs.z > 0.85) {
      obs.nearMissChecked = true;
      if (!isInvincibleBreaker && state.odmRemaining <= 0) {
        const latDist = Math.abs(state.x - obs.x);
        const vertClear = state.y - obs.height;
        const closeHorizontal = latDist > playerHalfWidth + obs.width * 0.45 && latDist < 3.6;
        const closeJumpOver = latDist < playerHalfWidth + obs.width * 0.45 && vertClear >= -0.15 && vertClear < 1.35;
        if (closeHorizontal || closeJumpOver) {
          state.bonusScore += NEAR_MISS_BONUS;
          registerComboHit(state, 1);
          nearMissPositions.push({ x: state.x, y: state.y + 1.8 });
        }
      }
    }

    const obsHalfW = obs.width * 0.45;
    const obsHalfD = obs.depth * 0.45;
    const overlapX = Math.abs(state.x - obs.x) < playerHalfWidth + obsHalfW;
    const overlapZ = Math.abs(obs.z) < playerHalfDepth + obsHalfD;

    if (!overlapX || !overlapZ) continue;

    const obsTop = obs.height;
    const overlapY = playerBottom < obsTop - 0.12 && playerTop > 0.05;

    if (!overlapY) continue;

    if (isInvincibleBreaker) {
      smashObstacle(obs);
    } else {
      state.alive = false;
      state.hitstopTimer = 0.06;
      state.trauma = 0.9;
      state.defeatReason = obs.isTitan
        ? obs.kind === 'titan_armored'
          ? 'Crushed by an Armored Titan'
          : obs.kind === 'titan_runner'
            ? 'Intercepted by an Abnormal Titan'
            : 'Caught by a Titan'
        : obs.kind === 'wagon'
          ? 'Crashed into a Supply Wagon'
          : obs.kind === 'archway'
            ? 'Struck Timber Scaffolding'
            : 'Tripped on Street Barricade';
      hitFatal = true;
      break;
    }
  }

  return { hitFatal, smashedCount, titansSlain, telegraphsStarted, nearMissPositions };
}

export interface SkyLightingState {
  phaseLabel: 'Daylight' | 'Sunset' | 'Night';
  skyHex: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  fogDensity: number;
  windowEmissive: number;
}

function lerpHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

export function computeSkyLightingAtDistance(distance: number): SkyLightingState {
  // Smooth cycle across 1500m: 0..450m Daylight -> 450..950m Orange Sunset -> 950..1450m+ Moonlit Night
  const cycle = distance % 1500;

  const day = {
    skyHex: 0x8cc2e8,
    sunHex: 0xfff3d6,
    sunIntensity: 2.25,
    hemiSkyHex: 0xb7dcfa,
    hemiGroundHex: 0x705742,
    hemiIntensity: 0.95,
    fogDensity: 0.0075,
    windowEmissive: 0.15,
  };

  const sunset = {
    skyHex: 0xdc8b52,
    sunHex: 0xffc77a,
    sunIntensity: 2.0,
    hemiSkyHex: 0xe89c6b,
    hemiGroundHex: 0x5c3e2c,
    hemiIntensity: 0.82,
    fogDensity: 0.009,
    windowEmissive: 0.75,
  };

  const night = {
    skyHex: 0x17213d,
    sunHex: 0x9bbdff,
    sunIntensity: 1.35,
    hemiSkyHex: 0x455f99,
    hemiGroundHex: 0x201c24,
    hemiIntensity: 0.65,
    fogDensity: 0.0105,
    windowEmissive: 1.4,
  };

  const blend = (a: typeof day, b: typeof day, t: number, phaseLabel: 'Daylight' | 'Sunset' | 'Night'): SkyLightingState => ({
    phaseLabel,
    skyHex: lerpHex(a.skyHex, b.skyHex, t),
    sunHex: lerpHex(a.sunHex, b.sunHex, t),
    sunIntensity: a.sunIntensity + (b.sunIntensity - a.sunIntensity) * t,
    hemiSkyHex: lerpHex(a.hemiSkyHex, b.hemiSkyHex, t),
    hemiGroundHex: lerpHex(a.hemiGroundHex, b.hemiGroundHex, t),
    hemiIntensity: a.hemiIntensity + (b.hemiIntensity - a.hemiIntensity) * t,
    fogDensity: a.fogDensity + (b.fogDensity - a.fogDensity) * t,
    windowEmissive: a.windowEmissive + (b.windowEmissive - a.windowEmissive) * t,
  });

  if (cycle < 350) {
    return blend(day, day, 0, 'Daylight');
  }
  if (cycle < 550) {
    const t = (cycle - 350) / 200;
    return blend(day, sunset, t, t < 0.5 ? 'Daylight' : 'Sunset');
  }
  if (cycle < 850) {
    return blend(sunset, sunset, 0, 'Sunset');
  }
  if (cycle < 1050) {
    const t = (cycle - 850) / 200;
    return blend(sunset, night, t, t < 0.5 ? 'Sunset' : 'Night');
  }
  if (cycle < 1350) {
    return blend(night, night, 0, 'Night');
  }
  const t = (cycle - 1350) / 150;
  return blend(night, day, t, t < 0.5 ? 'Night' : 'Daylight');
}

export function pickRowPattern(
  elapsedSec: number,
  rng: () => number
): {
  obstacles: Array<{ lane: LaneIndex; targetLane: LaneIndex; kind: ObstacleKind }>;
  coinLanes: LaneIndex[];
  elevatedCoins: boolean;
  powerup: { lane: LaneIndex; type: PowerupKind } | null;
} {
  const lanes: LaneIndex[] = [-1, 0, 1];
  const openLane = lanes[Math.floor(rng() * 3)];

  const difficulty = Math.min(1, elapsedSec / 55);
  const titanUnlock = elapsedSec > 6;
  const runnerUnlock = elapsedSec > 13;
  const armoredUnlock = elapsedSec > 22;

  const chooseHazardKind = (): ObstacleKind => {
    const r = rng();
    if (armoredUnlock && r > 0.78) return 'titan_armored';
    if (runnerUnlock && r > 0.62) return 'titan_runner';
    if (titanUnlock && r > 0.48) return 'titan_lurker';
    if (r > 0.32) return 'archway';
    if (r > 0.16) return 'wagon';
    return 'barricade';
  };

  const obstacles: Array<{ lane: LaneIndex; targetLane: LaneIndex; kind: ObstacleKind }> = [];

  const blockTwo = rng() < 0.35 + difficulty * 0.45;
  for (const lane of lanes) {
    if (lane === openLane) continue;
    if (!blockTwo && rng() < 0.45) continue;

    const kind = chooseHazardKind();
    let targetLane = lane;
    if (kind === 'titan_runner') {
      const candidates = lanes.filter((l) => l !== lane);
      targetLane = candidates[Math.floor(rng() * candidates.length)];
    }
    obstacles.push({ lane, targetLane, kind });
  }

  if (obstacles.length === 0) {
    const fallbackLane = lanes.find((l) => l !== openLane) ?? 1;
    obstacles.push({ lane: fallbackLane, targetLane: fallbackLane, kind: chooseHazardKind() });
  }

  const coinLanes: LaneIndex[] = [openLane];
  const elevatedCoins = rng() < 0.35;

  let powerup: { lane: LaneIndex; type: PowerupKind } | null = null;
  if (rng() < 0.2) {
    const type: PowerupKind = rng() < 0.55 ? 'odm' : 'titan';
    powerup = { lane: openLane, type };
  }

  return { obstacles, coinLanes, elevatedCoins, powerup };
}
