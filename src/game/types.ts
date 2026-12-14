export type CharacterId = 'eren' | 'mikasa' | 'levi' | 'armin';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type LaneIndex = -1 | 0 | 1;

export type PowerupKind = 'odm' | 'titan';

export type ObstacleKind =
  | 'wagon'
  | 'barricade'
  | 'archway'
  | 'titan_lurker'
  | 'titan_runner'
  | 'titan_armored';

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  subtitle: string;
  unlockCost: number;
  speedMultiplier: number;
  jumpMultiplier: number;
  laneAgilityMultiplier: number;
  odmRechargeMultiplier: number;
  scoreMultiplier: number;
  canDoubleJump: boolean;
  passiveMagnetRadius: number;
  abilityName: string;
  abilityDescription: string;
  abilityDuration: number; // 0 for instant blast like Armin's Colossal Steam
  abilityCooldown: number;
  accentColor: string;
}

export type AchievementId =
  | 'cadet_graduate'
  | 'titan_slayer'
  | 'wealth_wall_rose'
  | 'humanitys_strongest'
  | 'wings_of_freedom';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  scope: 'single_run' | 'lifetime';
}

export interface PersistentProgress {
  totalCoins: number;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  bestScore: number;
  totalTitansSlain: number;
  totalCoinsCollected: number;
  unlockedAchievements: AchievementId[];
}

export interface ActivePowerupState {
  kind: PowerupKind;
  remaining: number;
  duration: number;
}

export interface ActiveSpecialState {
  name: string;
  activeRemaining: number;
  activeDuration: number;
  charge: number; // 0..1 ready at 1
}

export interface RunnerPhysicsState {
  character: CharacterId;
  lane: LaneIndex;
  x: number;
  y: number;
  vy: number;
  isGrounded: boolean;
  jumpsUsed: number;
  maxJumps: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  squashX: number;
  squashY: number;
  odmRemaining: number;
  titanRemaining: number;
  /** Character special ability active timers */
  specialRemaining: number;
  specialCharge: number; // 0..1
  /** Combo multiplier state */
  comboCount: number;
  comboMultiplier: number; // 1, 2, 3, 4
  comboDecayTimer: number; // 0..COMBO_WINDOW
  /** Run counters */
  distance: number;
  coins: number;
  bonusScore: number;
  smashedCount: number;
  odmActivationsInRun: number;
  runTime: number;
  speed: number;
  hitstopTimer: number;
  trauma: number;
  alive: boolean;
  defeatReason: string;
}

export interface ObstacleEntityData {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  targetLane: LaneIndex;
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  isTitan: boolean;
  flyable: boolean;
  jumpable: boolean;
  telegraphTriggered: boolean;
  telegraphTimer: number;
  nearMissChecked: boolean;
  smashed: boolean;
  smashTimer: number;
  smashVx: number;
  smashVy: number;
  smashVz: number;
}

export interface PickupEntityData {
  id: number;
  type: 'coin' | 'odm' | 'titan';
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  vacuumed: boolean;
}

export interface NearMissPopup {
  id: number;
  text: string;
  screenX: number; // 0..100 %
  screenY: number; // 0..100 %
}

export interface AchievementToast {
  id: AchievementId;
  title: string;
  rewardCoins: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  character: CharacterId;
  score: number;
  bestScore: number;
  totalCoins: number;
  coins: number;
  distance: number;
  speed: number;
  comboCount: number;
  comboMultiplier: number;
  comboDecayRatio: number;
  activePowerup: ActivePowerupState | null;
  specialState: ActiveSpecialState;
  smashedCount: number;
  odmActivationsInRun: number;
  defeatReason: string;
  muted: boolean;
  nearMisses: NearMissPopup[];
  achievementToast: AchievementToast | null;
  skyPhaseLabel: string;
  odmBoostActive: boolean;
}
