import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  computeScore,
  computeSkyLightingAtDistance,
  createInitialRunnerState,
  expDamp,
  getActivePowerup,
  getActiveSpecialState,
  laneToX,
  OBSTACLE_SPECS,
  ODM_FLIGHT_HEIGHT,
  pickRowPattern,
  stepObstaclesAndCheckCollisions,
  stepPickups,
  stepRunnerPhysics,
  triggerCharacterSpecial,
} from './engineLogic';
import {
  ArticulatedRunnerRig,
  AttackTitanRig,
  createAttackTitanRig,
  createObstacleGroup,
  createPickupGroup,
  createRunnerRig,
  createStreetChunkGroup,
  createTitanEnemyRig,
  createWallMariaVista,
  TitanEnemyRig,
} from './models';
import {
  evaluateNewAchievements,
  loadProgress,
  saveProgress,
  unlockCharacter,
} from './progression';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  AchievementToast,
  CharacterId,
  GamePhase,
  HudSnapshot,
  LaneIndex,
  NearMissPopup,
  ObstacleEntityData,
  ObstacleKind,
  PersistentProgress,
  PickupEntityData,
  PowerupKind,
  RunnerPhysicsState,
} from './types';

const CHUNK_LENGTH = 24;
const CHUNK_COUNT = 6;
const PARTICLE_POOL_SIZE = 160;

// Module-scope scratch math objects to prevent GC inside the frame loop
const _mat4 = new THREE.Matrix4();
const _vec3Pos = new THREE.Vector3();
const _vec3Scale = new THREE.Vector3();
const _vec3Proj = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _color = new THREE.Color();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

interface ActiveObstacle {
  data: ObstacleEntityData;
  mesh: THREE.Group;
  titanRig?: TitanEnemyRig;
  shadow: THREE.Mesh;
}

interface ActivePickup {
  data: PickupEntityData;
  mesh: THREE.Group;
  shadow: THREE.Mesh;
}

interface ActiveNearMiss {
  id: number;
  text: string;
  screenX: number;
  screenY: number;
  timer: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RunnerSceneController {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot, progress: PersistentProgress) => void;
  private sound = new SoundEngine(false);

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;

  private hemiLight: THREE.HemisphereLight;
  private sunKeyLight: THREE.DirectionalLight;
  private skyFog: THREE.FogExp2;
  private skyBgColor = new THREE.Color(0x8cc2e8);

  private streetChunks: THREE.Group[] = [];
  private wallVista: THREE.Group;

  private rigs: Record<CharacterId, ArticulatedRunnerRig>;
  private attackTitanRig: AttackTitanRig;
  private runnerShadow: THREE.Mesh;
  private lightningFlashLight: THREE.PointLight;

  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private obstacles: ActiveObstacle[] = [];
  private pickups: ActivePickup[] = [];
  private nearMisses: ActiveNearMiss[] = [];
  private nextEntityId = 1;
  private nextSpawnZ = -34;
  private rowCounter = 0;

  private phase: GamePhase = 'title';
  private progress: PersistentProgress;
  private runnerState: RunnerPhysicsState;
  private runCoinsBanked = 0;

  private achievementToast: AchievementToast | null = null;
  private achievementToastTimer = 0;

  private pendingLaneDelta: -1 | 0 | 1 = 0;
  private jumpJustPressed = false;
  private jumpHeld = false;
  private heldKeys = new Set<string>();

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private hudSyncTimer = 0;
  private titleTourTime = 0;
  private defeatBeatTimer = 0;
  private lightningFlashIntensity = 0;
  private titanStepTimer = 0;
  private wasTitanActive = false;
  private wasOdmActive = false;
  private skyPhaseLabel = 'Daylight';

  private camPos = new THREE.Vector3(4.5, 4.2, 8.2);
  private camTarget = new THREE.Vector3(0, 1.4, -12);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot, progress: PersistentProgress) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.progress = loadProgress();
    this.runnerState = createInitialRunnerState(this.progress.selectedCharacter);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.skyBgColor;
    this.skyFog = new THREE.FogExp2(0x8cc2e8, 0.0075);
    this.scene.fog = this.skyFog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 220);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    this.hemiLight = new THREE.HemisphereLight(0xb7dcfa, 0x705742, 0.95);
    this.scene.add(this.hemiLight);

    this.sunKeyLight = new THREE.DirectionalLight(0xfff3d6, 2.25);
    this.sunKeyLight.position.set(22, 34, 18);
    this.sunKeyLight.castShadow = !this.isSoftwareGl;
    this.sunKeyLight.shadow.mapSize.set(1024, 1024);
    this.sunKeyLight.shadow.camera.near = 2;
    this.sunKeyLight.shadow.camera.far = 90;
    const d = 24;
    this.sunKeyLight.shadow.camera.left = -d;
    this.sunKeyLight.shadow.camera.right = d;
    this.sunKeyLight.shadow.camera.top = d;
    this.sunKeyLight.shadow.camera.bottom = -d;
    this.sunKeyLight.shadow.bias = -0.0005;
    this.sunKeyLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunKeyLight);

    const rimLight = new THREE.DirectionalLight(0x92b4d8, 0.72);
    rimLight.position.set(-18, 12, -28);
    this.scene.add(rimLight);

    this.lightningFlashLight = new THREE.PointLight(0x88ff66, 0, 40, 1.4);
    this.lightningFlashLight.position.set(0, 6, 0);
    this.scene.add(this.lightningFlashLight);

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAnisotropy);

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunk = createStreetChunkGroup(CHUNK_LENGTH, this.textures);
      chunk.position.z = 12 - i * CHUNK_LENGTH;
      this.scene.add(chunk);
      this.streetChunks.push(chunk);
    }

    this.wallVista = createWallMariaVista(this.textures);
    this.wallVista.position.set(0, 0, -125);
    this.scene.add(this.wallVista);

    this.rigs = {
      eren: createRunnerRig('eren'),
      mikasa: createRunnerRig('mikasa'),
      levi: createRunnerRig('levi'),
      armin: createRunnerRig('armin'),
    };
    this.attackTitanRig = createAttackTitanRig();
    this.attackTitanRig.root.visible = false;
    this.scene.add(
      this.rigs.eren.root,
      this.rigs.mikasa.root,
      this.rigs.levi.root,
      this.rigs.armin.root,
      this.attackTitanRig.root
    );
    this.syncCharacterVisibility();

    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadowMap,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.runnerShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), shadowMat);
    this.runnerShadow.rotation.x = -Math.PI / 2;
    this.runnerShadow.position.y = 0.02;
    this.scene.add(this.runnerShadow);

    const partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      _vec3Pos.set(0, -50, 0);
      _vec3Scale.set(0, 0, 0);
      _mat4.compose(_vec3Pos, _quat, _vec3Scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setRGB(1, 1, 1));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applySkyLighting(0);
    this.bindEvents();
    this.emitHud();
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
    this.jumpHeld = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.heldKeys.clear();
      this.jumpHeld = false;
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.sound.unlock();

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'title') {
      // Allow Enter/Space only if not inside an open dialog
      if ((e.code === 'Enter' || e.code === 'Space') && !document.querySelector('[role="dialog"]')) {
        e.preventDefault();
        this.startNewRun();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') {
        e.preventDefault();
        this.startNewRun();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      this.togglePause();
      return;
    }

    if (e.code === 'KeyR') {
      e.preventDefault();
      this.startNewRun();
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      this.activateSpecial();
      return;
    }

    if (this.heldKeys.has(e.code)) return;
    this.heldKeys.add(e.code);

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.pendingLaneDelta = -1;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.pendingLaneDelta = 1;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      e.preventDefault();
      this.jumpJustPressed = true;
      this.jumpHeld = true;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      this.jumpHeld = false;
    }
  };

  public selectOrUnlockCharacter(char: CharacterId): void {
    this.sound.unlock();
    const res = unlockCharacter(this.progress, char);
    if (res.unlocked) {
      this.progress = res.progress;
      saveProgress(this.progress);
      this.runnerState.character = char;
      this.syncCharacterVisibility();
      this.sound.playCoin(2);
      this.emitHud();
    }
  }

  public previewCharacter(char: CharacterId): void {
    if (this.progress.unlockedCharacters.includes(char)) {
      this.progress = { ...this.progress, selectedCharacter: char };
      saveProgress(this.progress);
      this.runnerState.character = char;
      this.syncCharacterVisibility();
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.sound.setMuted(!this.sound.isMuted());
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.heldKeys.clear();
      this.jumpHeld = false;
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTimeMs = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.clearDynamicEntities();
    this.runnerState = createInitialRunnerState(this.progress.selectedCharacter);
    this.phase = 'title';
    this.wasTitanActive = false;
    this.wasOdmActive = false;
    this.applySkyLighting(0);
    this.syncCharacterVisibility();
    this.emitHud();
  }

  public startNewRun(): void {
    this.sound.unlock();
    this.clearDynamicEntities();
    this.runnerState = createInitialRunnerState(this.progress.selectedCharacter);
    this.runCoinsBanked = 0;
    this.phase = 'playing';
    this.defeatBeatTimer = 0;
    this.nextSpawnZ = -40;
    this.rowCounter = 0;
    this.wasTitanActive = false;
    this.wasOdmActive = false;
    this.pendingLaneDelta = 0;
    this.jumpJustPressed = false;
    this.jumpHeld = false;
    this.heldKeys.clear();
    this.nearMisses = [];

    this.applySkyLighting(0);
    this.spawnInitialWelcomeCoins();
    this.syncCharacterVisibility();
    this.emitHud();
  }

  public activateSpecial(): void {
    if (this.phase !== 'playing' || !this.runnerState.alive) return;
    const obsList = this.obstacles.map((o) => o.data);
    const res = triggerCharacterSpecial(this.runnerState, obsList);
    if (!res.activated) return;

    if (this.runnerState.character === 'eren') {
      this.sound.playTitanTransform();
    } else if (this.runnerState.character === 'mikasa' || this.runnerState.character === 'levi') {
      this.sound.playSwordSlash();
    } else {
      // Armin Colossal Steam shockwave
      this.sound.playColossalSteam();
      this.lightningFlashLight.color.setHex(0xffa938);
      this.lightningFlashIntensity = 18;
      this.spawnParticles(45, this.runnerState.x, 1.8, -10, 1.0, 0.7, 0.25, 16, 0.42, 0.85);
    }

    if (res.titansSlain > 0) {
      this.progress = {
        ...this.progress,
        totalTitansSlain: this.progress.totalTitansSlain + res.titansSlain,
      };
      this.checkAndAwardAchievements();
    }
    this.emitHud();
  }

  public triggerSwipeAction(action: 'left' | 'right' | 'jump'): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (action === 'left') this.pendingLaneDelta = -1;
    else if (action === 'right') this.pendingLaneDelta = 1;
    else {
      this.jumpJustPressed = true;
      this.jumpHeld = true;
      window.setTimeout(() => {
        this.jumpHeld = false;
      }, 180);
    }
  }

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) {
      this.scene.remove(o.mesh);
      this.scene.remove(o.shadow);
    }
    this.obstacles = [];

    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
      this.scene.remove(p.shadow);
    }
    this.pickups = [];
    this.nearMisses = [];
  }

  private spawnInitialWelcomeCoins(): void {
    for (let i = 0; i < 6; i++) {
      this.createPickup('coin', 0, 1.0, -18 - i * 3.2);
    }
    this.nextSpawnZ = -42;
  }

  private createPickup(type: 'coin' | PowerupKind, lane: LaneIndex, y: number, z: number): void {
    const x = laneToX(lane);
    const mesh = createPickupGroup(type);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(type === 'coin' ? 0.85 : 1.35, type === 'coin' ? 0.85 : 1.35),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadowMap,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.02, z);
    this.scene.add(shadow);

    this.pickups.push({
      data: {
        id: this.nextEntityId++,
        type,
        lane,
        x,
        y,
        z,
        collected: false,
        vacuumed: false,
      },
      mesh,
      shadow,
    });
  }

  private createObstacle(kind: ObstacleKind, lane: LaneIndex, targetLane: LaneIndex, z: number): void {
    const spec = OBSTACLE_SPECS[kind];
    const x = laneToX(lane);

    let mesh: THREE.Group;
    let titanRig: TitanEnemyRig | undefined;

    if (spec.isTitan) {
      const variant =
        kind === 'titan_armored' ? 'armored' : kind === 'titan_runner' ? 'runner' : 'lurker';
      titanRig = createTitanEnemyRig(variant);
      mesh = titanRig.root;
    } else {
      mesh = createObstacleGroup(kind);
    }

    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    const shadowScale = spec.width * 1.1;
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(shadowScale, spec.depth * 1.15),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadowMap,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.02, z);
    this.scene.add(shadow);

    this.obstacles.push({
      data: {
        id: this.nextEntityId++,
        kind,
        lane,
        targetLane,
        x,
        z,
        width: spec.width,
        height: spec.height,
        depth: spec.depth,
        isTitan: spec.isTitan,
        flyable: spec.flyable,
        jumpable: spec.jumpable,
        telegraphTriggered: false,
        telegraphTimer: 0,
        nearMissChecked: false,
        smashed: false,
        smashTimer: 0,
        smashVx: 0,
        smashVy: 0,
        smashVz: 0,
      },
      mesh,
      titanRig,
      shadow,
    });
  }

  private spawnNextPattern(): void {
    this.rowCounter += 1;
    const row = pickRowPattern(this.runnerState.runTime, Math.random);

    let forcedPowerup: PowerupKind | null = null;
    if (this.rowCounter === 2) forcedPowerup = 'odm';
    else if (this.rowCounter === 4) forcedPowerup = 'titan';

    for (const obs of row.obstacles) {
      this.createObstacle(obs.kind, obs.lane, obs.targetLane, this.nextSpawnZ);
    }

    const coinLane = row.coinLanes[0] ?? 0;
    const coinY = row.elevatedCoins ? ODM_FLIGHT_HEIGHT : 1.0;
    for (let c = 0; c < 4; c++) {
      const zOff = this.nextSpawnZ + 6 + c * 2.8;
      this.createPickup(
        'coin',
        coinLane,
        c === 1 || c === 2 ? (row.elevatedCoins ? coinY : 1.0) : 1.0,
        zOff
      );
    }

    const pType = forcedPowerup ?? row.powerup?.type ?? null;
    if (pType) {
      this.createPickup(pType, coinLane, 1.35, this.nextSpawnZ - 8.5);
    }

    const spacing = Math.max(19, 27 - this.runnerState.runTime * 0.1);
    this.nextSpawnZ -= spacing;
  }

  private spawnParticles(
    count: number,
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    speed = 6,
    size = 0.22,
    maxLife = 0.45
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;

      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.5;
      slot.y = y + (Math.random() - 0.5) * 0.5;
      slot.z = z + (Math.random() - 0.5) * 0.5;
      slot.vx = (Math.random() - 0.5) * speed * 1.6;
      slot.vy = Math.random() * speed + 1.2;
      slot.vz = (Math.random() - 0.5) * speed * 1.4;
      slot.life = maxLife * (0.75 + Math.random() * 0.4);
      slot.maxLife = maxLife;
      slot.size = size * (0.75 + Math.random() * 0.5);
      slot.r = r;
      slot.g = g;
      slot.b = b;
    }
  }

  private updateParticles(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _vec3Pos.set(0, -50, 0);
        _vec3Scale.set(0, 0, 0);
        _mat4.compose(_vec3Pos, _quat, _vec3Scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }

      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = Math.max(0, p.life / p.maxLife);
      _vec3Pos.set(p.x, p.y, p.z);
      _vec3Scale.setScalar(p.size * t);
      _mat4.compose(_vec3Pos, _quat, _vec3Scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setRGB(p.r, p.g, p.b));
    }
    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private applySkyLighting(distance: number): void {
    const sky = computeSkyLightingAtDistance(distance);
    this.skyPhaseLabel = sky.phaseLabel;
    this.skyBgColor.setHex(sky.skyHex);
    this.skyFog.color.setHex(sky.skyHex);
    this.skyFog.density = sky.fogDensity;

    this.sunKeyLight.color.setHex(sky.sunHex);
    this.sunKeyLight.intensity = sky.sunIntensity;

    this.hemiLight.color.setHex(sky.hemiSkyHex);
    this.hemiLight.groundColor.setHex(sky.hemiGroundHex);
    this.hemiLight.intensity = sky.hemiIntensity;
  }

  private syncCharacterVisibility(): void {
    const isTitan = this.runnerState.titanRemaining > 0;
    const activeChar = this.progress.selectedCharacter;
    (Object.keys(this.rigs) as CharacterId[]).forEach((id) => {
      this.rigs[id].root.visible = !isTitan && id === activeChar;
    });
    this.attackTitanRig.root.visible = isTitan;
  }

  private checkAndAwardAchievements(): void {
    const res = evaluateNewAchievements(this.progress, {
      runDistance: this.runnerState.distance,
      odmActivationsInRun: this.runnerState.odmActivationsInRun,
      totalTitansSlain: this.progress.totalTitansSlain,
      totalCoinsCollected: this.progress.totalCoinsCollected,
    });
    if (res.newlyUnlocked.length > 0) {
      this.progress = res.progress;
      saveProgress(this.progress);
      const latest = res.newlyUnlocked[res.newlyUnlocked.length - 1];
      this.achievementToast = {
        id: latest.id,
        title: latest.title,
        rewardCoins: latest.rewardCoins,
      };
      this.achievementToastTimer = 3.8;
      this.sound.playAchievement();
    }
  }

  private animateRunnerRig(dt: number, elapsed: number): void {
    this.syncCharacterVisibility();
    const isTitan = this.runnerState.titanRemaining > 0;
    const isOdm = this.runnerState.odmRemaining > 0;

    if (isTitan && !this.wasTitanActive) {
      this.lightningFlashLight.color.setHex(0x88ff66);
      this.lightningFlashIntensity = 14;
      this.spawnParticles(28, this.runnerState.x, 1.5, 0, 0.45, 1.0, 0.55, 11, 0.34, 0.65);
    }
    if (isOdm && !this.wasOdmActive) {
      this.spawnParticles(18, this.runnerState.x, 1.2, 0.3, 0.5, 0.95, 1.0, 8, 0.25, 0.5);
    }
    this.wasTitanActive = isTitan;
    this.wasOdmActive = isOdm;

    if (this.lightningFlashIntensity > 0) {
      this.lightningFlashIntensity = Math.max(0, this.lightningFlashIntensity - dt * 26);
    }
    this.lightningFlashLight.intensity = this.lightningFlashIntensity;
    this.lightningFlashLight.position.set(this.runnerState.x, 5, 0);

    if (this.phase === 'playing' && this.runnerState.alive) {
      if (isOdm && Math.random() < 0.55) {
        this.spawnParticles(2, this.runnerState.x, this.runnerState.y + 0.9, 0.55, 0.72, 0.96, 1.0, 3.2, 0.2, 0.35);
      } else if (isTitan) {
        this.titanStepTimer += dt;
        if (this.titanStepTimer >= 0.36) {
          this.titanStepTimer = 0;
          this.sound.playTitanFootstep();
        }
        if (Math.random() < 0.35) {
          this.spawnParticles(2, this.runnerState.x, 0.3, 0.4, 0.55, 1.0, 0.6, 4.5, 0.26, 0.45);
        }
      }
    }

    const stridePhase =
      this.phase === 'title' ? elapsed * 8.5 : this.runnerState.distance * 0.62;

    const targetX = this.runnerState.x;
    const laneTilt = THREE.MathUtils.clamp(
      (laneToX(this.runnerState.lane) - targetX) * 0.14,
      -0.35,
      0.35
    );

    if (isTitan) {
      const rig = this.attackTitanRig;
      rig.root.position.set(targetX, this.runnerState.y, 0);
      rig.root.scale.set(
        this.runnerState.squashX,
        this.runnerState.squashY,
        this.runnerState.squashX
      );
      rig.bodyPivot.rotation.z = laneTilt * 0.6;
      rig.bodyPivot.position.y = Math.abs(Math.sin(stridePhase * 0.65)) * 0.16;

      const swing = Math.sin(stridePhase * 0.65) * 0.75;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.85 + 0.35;
      rig.rightArm.rotation.x = swing * 0.85 + 0.35;
      rig.auraRing.rotation.z = elapsed * 2.8;
      rig.auraRing.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.08);
      this.runnerShadow.scale.setScalar(2.15);
    } else {
      const rig = this.rigs[this.progress.selectedCharacter];
      rig.root.position.set(targetX, this.runnerState.y, 0);
      rig.root.scale.set(
        this.runnerState.squashX,
        this.runnerState.squashY,
        this.runnerState.squashX
      );
      rig.bodyPivot.rotation.z = laneTilt;

      const isLeviVortex = this.runnerState.character === 'levi' && this.runnerState.specialRemaining > 0;
      const isMikasaDash = this.runnerState.character === 'mikasa' && this.runnerState.specialRemaining > 0;
      rig.bladeVortex.visible = isLeviVortex || isMikasaDash;
      if (rig.bladeVortex.visible) {
        rig.bladeVortex.rotation.y = elapsed * (isLeviVortex ? 22 : 12);
      }

      if (isOdm) {
        rig.bodyPivot.rotation.x = expDamp(rig.bodyPivot.rotation.x, -0.58, 12, dt);
        rig.leftLeg.rotation.x = 0.28;
        rig.rightLeg.rotation.x = 0.45;
        rig.leftArm.rotation.x = -0.9;
        rig.rightArm.rotation.x = -0.9;
        rig.odmJetLeft.visible = true;
        rig.odmJetRight.visible = true;
        rig.grappleLineLeft.visible = true;
        rig.grappleLineRight.visible = true;
        const flicker = 0.8 + Math.sin(elapsed * 45) * 0.25;
        rig.odmJetLeft.scale.set(1, flicker, 1);
        rig.odmJetRight.scale.set(1, flicker, 1);
      } else {
        rig.bodyPivot.rotation.x = expDamp(rig.bodyPivot.rotation.x, 0.12, 12, dt);
        rig.odmJetLeft.visible = false;
        rig.odmJetRight.visible = false;
        rig.grappleLineLeft.visible = false;
        rig.grappleLineRight.visible = false;

        if (!this.runnerState.isGrounded) {
          rig.leftLeg.rotation.x = -0.55;
          rig.rightLeg.rotation.x = 0.45;
          rig.leftArm.rotation.x = -0.75;
          rig.rightArm.rotation.x = 0.55;
        } else {
          const swing = Math.sin(stridePhase) * 0.85;
          rig.leftLeg.rotation.x = swing;
          rig.rightLeg.rotation.x = -swing;
          rig.leftArm.rotation.x = -swing * 0.85;
          rig.rightArm.rotation.x = swing * 0.85;
          rig.bodyPivot.position.y = Math.abs(Math.sin(stridePhase)) * 0.08;
        }
      }

      rig.capeOrScarf.rotation.x = (isOdm ? 0.95 : 0.42) + Math.sin(elapsed * 14) * 0.14;
      const shadowFade = Math.max(0.25, 1 - this.runnerState.y * 0.14);
      this.runnerShadow.scale.setScalar(shadowFade);
    }

    this.runnerShadow.position.set(targetX, 0.02, 0);
  }

  private stepSimulation(dt: number, elapsed: number): void {
    const scrollSpeed =
      this.phase === 'title' ? 11.0 : this.runnerState.alive ? this.runnerState.speed : 0;

    // Achievement toast countdown
    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer = Math.max(0, this.achievementToastTimer - dt);
      if (this.achievementToastTimer === 0) {
        this.achievementToast = null;
        this.emitHud();
      }
    }

    // Near miss popup float & expire
    for (let i = this.nearMisses.length - 1; i >= 0; i--) {
      const nm = this.nearMisses[i];
      nm.timer -= dt;
      nm.screenY -= dt * 10;
      if (nm.timer <= 0) {
        this.nearMisses.splice(i, 1);
      }
    }

    // Rhythmic synth-orchestral beat synced to player velocity
    this.sound.updateBeat(dt, this.phase === 'playing' && this.runnerState.alive, this.runnerState.speed);

    if (this.phase === 'playing' && this.runnerState.alive) {
      const ev = stepRunnerPhysics(this.runnerState, dt, {
        laneDelta: this.pendingLaneDelta,
        jumpPressed: this.jumpJustPressed,
        jumpHeld: this.jumpHeld,
      });
      this.pendingLaneDelta = 0;
      this.jumpJustPressed = false;

      if (ev.laneChanged) this.sound.playLaneZip();
      if (ev.jumped || ev.doubleJumped) {
        this.sound.playJump(ev.doubleJumped);
        this.spawnParticles(
          ev.doubleJumped ? 10 : 5,
          this.runnerState.x,
          this.runnerState.y + 0.15,
          0,
          ev.doubleJumped ? 1.0 : 0.85,
          ev.doubleJumped ? 0.45 : 0.78,
          ev.doubleJumped ? 0.45 : 0.65,
          4.5,
          0.16,
          0.35
        );
      }
      if (ev.landed) {
        this.sound.playLand();
        this.spawnParticles(6, this.runnerState.x, 0.1, 0, 0.75, 0.68, 0.58, 4.5, 0.18, 0.35);
      }
    }

    const simActive =
      this.phase === 'title' ||
      (this.phase === 'playing' && this.runnerState.hitstopTimer <= 0 && this.runnerState.alive);

    if (simActive) {
      for (const chunk of this.streetChunks) {
        chunk.position.z += scrollSpeed * dt;
        if (chunk.position.z > CHUNK_LENGTH * 1.1) {
          chunk.position.z -= CHUNK_LENGTH * CHUNK_COUNT;
        }
      }
    }

    if (this.phase === 'playing') {
      this.applySkyLighting(this.runnerState.distance);

      if (this.runnerState.alive && this.runnerState.hitstopTimer <= 0) {
        for (const obs of this.obstacles) {
          obs.data.z += scrollSpeed * dt;
        }
        for (const p of this.pickups) {
          p.data.z += scrollSpeed * dt;
        }
        this.nextSpawnZ += scrollSpeed * dt;

        while (this.nextSpawnZ > -105) {
          this.spawnNextPattern();
        }

        const pickupDataList = this.pickups.map((p) => p.data);
        const pRes = stepPickups(this.runnerState, pickupDataList, dt);
        if (pRes.collectedCoins > 0) {
          this.sound.playCoin(this.runnerState.comboMultiplier);
          this.spawnParticles(
            6,
            this.runnerState.x,
            this.runnerState.y + 1.0,
            0,
            1.0,
            0.84,
            0.25,
            5.5,
            0.16,
            0.38
          );
          this.progress = {
            ...this.progress,
            totalCoins: this.progress.totalCoins + pRes.collectedCoins,
            totalCoinsCollected: this.progress.totalCoinsCollected + pRes.collectedCoins,
          };
          this.runCoinsBanked += pRes.collectedCoins;
          this.checkAndAwardAchievements();
          this.emitHud();
        }
        for (const kind of pRes.collectedPowerups) {
          if (kind === 'odm') this.sound.playOdmActivate();
          else this.sound.playTitanTransform();
          this.checkAndAwardAchievements();
          this.emitHud();
        }

        const obsDataList = this.obstacles.map((o) => o.data);
        const col = stepObstaclesAndCheckCollisions(this.runnerState, obsDataList, dt);
        if (col.telegraphsStarted > 0) {
          this.sound.playTelegraph();
        }
        if (col.smashedCount > 0) {
          if (this.runnerState.character === 'mikasa' || this.runnerState.character === 'levi') {
            this.sound.playSwordSlash();
          } else {
            this.sound.playSmash();
          }
          this.spawnParticles(
            16,
            this.runnerState.x,
            1.4,
            -0.5,
            0.95,
            0.65,
            0.35,
            11,
            0.28,
            0.55
          );
          if (col.titansSlain > 0) {
            this.progress = {
              ...this.progress,
              totalTitansSlain: this.progress.totalTitansSlain + col.titansSlain,
            };
            this.checkAndAwardAchievements();
          }
          this.emitHud();
        }

        if (col.nearMissPositions.length > 0) {
          this.sound.playNearMiss();
          for (const pos of col.nearMissPositions) {
            _vec3Proj.set(pos.x, pos.y, 0).project(this.camera);
            if (_vec3Proj.z >= -1 && _vec3Proj.z <= 1) {
              const sx = THREE.MathUtils.clamp((_vec3Proj.x * 0.5 + 0.5) * 100, 15, 85);
              const sy = THREE.MathUtils.clamp((-_vec3Proj.y * 0.5 + 0.5) * 100, 18, 76);
              this.nearMisses.push({
                id: this.nextEntityId++,
                text: '+50 NEAR MISS!',
                screenX: sx,
                screenY: sy,
                timer: 1.05,
              });
            }
          }
          this.emitHud();
        }

        if (col.hitFatal) {
          this.sound.playDefeat();
          this.defeatBeatTimer = 0.52;
          this.spawnParticles(
            22,
            this.runnerState.x,
            this.runnerState.y + 1.0,
            0,
            1.0,
            0.32,
            0.2,
            10,
            0.25,
            0.6
          );
          this.emitHud();
        }
      }

      // Sync visual meshes
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const p = this.pickups[i];
        if (p.data.collected || p.data.z > 14) {
          this.scene.remove(p.mesh);
          this.scene.remove(p.shadow);
          this.pickups.splice(i, 1);
          continue;
        }
        const bob = Math.sin(elapsed * 4.2 + p.data.id) * 0.16;
        p.mesh.position.set(p.data.x, p.data.y + bob, p.data.z);
        p.mesh.rotation.y = elapsed * (p.data.type === 'coin' ? 3.2 : 2.2);
        p.shadow.position.set(p.data.x, 0.02, p.data.z);
      }

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        if (obs.data.z > 16 || (obs.data.smashed && obs.data.smashTimer > 1.2)) {
          this.scene.remove(obs.mesh);
          this.scene.remove(obs.shadow);
          this.obstacles.splice(i, 1);
          continue;
        }
        const smashY = obs.data.smashed
          ? Math.max(0, obs.data.smashTimer * 12 - 14 * obs.data.smashTimer * obs.data.smashTimer)
          : 0;
        obs.mesh.position.set(obs.data.x, smashY, obs.data.z);
        if (obs.data.smashed) {
          obs.mesh.rotation.x += dt * 9;
          obs.mesh.rotation.z += dt * 7;
          obs.shadow.visible = false;
        } else {
          obs.shadow.position.set(obs.data.x, 0.02, obs.data.z);
        }

        if (obs.titanRig && !obs.data.smashed) {
          const tPhase = elapsed * (obs.data.kind === 'titan_runner' ? 8.5 : 4.2) + obs.data.id;
          obs.titanRig.leftLeg.rotation.x = Math.sin(tPhase) * 0.48;
          obs.titanRig.rightLeg.rotation.x = -Math.sin(tPhase) * 0.48;
          obs.titanRig.torso.rotation.z = Math.sin(tPhase * 0.5) * 0.06;

          const ringMat = obs.titanRig.telegraphRing.material as THREE.MeshBasicMaterial;
          if (obs.data.telegraphTimer > 0) {
            ringMat.opacity = 0.55 + Math.sin(elapsed * 28) * 0.35;
            obs.titanRig.telegraphRing.scale.setScalar(1.1 + Math.sin(elapsed * 20) * 0.15);
          } else {
            ringMat.opacity = 0;
          }
        }
      }

      if (!this.runnerState.alive) {
        this.runnerState.trauma = Math.max(0, this.runnerState.trauma - dt * 1.4);
        this.defeatBeatTimer -= dt;
        if (this.defeatBeatTimer <= 0) {
          this.phase = 'gameover';
          const finalScore = computeScore(this.runnerState);
          this.progress = {
            ...this.progress,
            bestScore: Math.max(this.progress.bestScore, finalScore),
          };
          this.checkAndAwardAchievements();
          saveProgress(this.progress);
          this.emitHud();
        }
      }

      this.hudSyncTimer += dt;
      if (this.hudSyncTimer >= 0.1) {
        this.hudSyncTimer = 0;
        this.checkAndAwardAchievements();
        this.emitHud();
      }
    }

    this.animateRunnerRig(dt, elapsed);
    this.updateParticles(dt);
    this.updateCamera(dt, elapsed);
  }

  private updateCamera(dt: number, elapsed: number): void {
    if (this.phase === 'title') {
      this.titleTourTime += dt;
      const desiredX = 3.2 + Math.sin(this.titleTourTime * 0.45) * 1.1;
      const desiredY = 2.9 + Math.cos(this.titleTourTime * 0.35) * 0.35;
      const desiredZ = 6.2;

      this.camPos.x = expDamp(this.camPos.x, desiredX, 4, dt);
      this.camPos.y = expDamp(this.camPos.y, desiredY, 4, dt);
      this.camPos.z = expDamp(this.camPos.z, desiredZ, 4, dt);

      this.camTarget.x = expDamp(this.camTarget.x, -0.9, 4, dt);
      this.camTarget.y = expDamp(this.camTarget.y, 2.3, 4, dt);
      this.camTarget.z = expDamp(this.camTarget.z, -14, 4, dt);
    } else {
      const isTitan = this.runnerState.titanRemaining > 0;
      const isOdm = this.runnerState.odmRemaining > 0;

      const targetCamX = this.runnerState.x * 0.65;
      const targetCamY = isTitan ? 7.2 : isOdm ? 7.6 : 4.2 + this.runnerState.y * 0.45;
      const targetCamZ = isTitan ? 10.6 : isOdm ? 8.8 : 7.4;

      this.camPos.x = expDamp(this.camPos.x, targetCamX, 8.5, dt);
      this.camPos.y = expDamp(this.camPos.y, targetCamY, 7.5, dt);
      this.camPos.z = expDamp(this.camPos.z, targetCamZ, 7.5, dt);

      this.camTarget.x = expDamp(this.camTarget.x, this.runnerState.x * 0.8, 10, dt);
      this.camTarget.y = expDamp(
        this.camTarget.y,
        isTitan ? 2.8 : 1.55 + this.runnerState.y * 0.65,
        10,
        dt
      );
      this.camTarget.z = expDamp(this.camTarget.z, -11, 10, dt);

      const desiredFov = isOdm
        ? 69
        : isTitan
          ? 64
          : 58 + Math.max(0, this.runnerState.speed - 18.5) * 0.25;
      if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
        this.camera.fov = expDamp(this.camera.fov, desiredFov, 6, dt);
        this.camera.updateProjectionMatrix();
      }
    }

    const shake = this.runnerState.trauma * this.runnerState.trauma;
    const shakeX = shake * Math.sin(elapsed * 53) * 0.55;
    const shakeY = shake * Math.cos(elapsed * 47) * 0.45;

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.lookAt(this.camTarget);
  }

  private emitHud(): void {
    const score = computeScore(this.runnerState);
    if (score > this.progress.bestScore && this.phase === 'playing') {
      this.progress.bestScore = score;
    }

    const odmBoostActive =
      this.runnerState.odmRemaining > 0 ||
      (this.runnerState.character === 'mikasa' && this.runnerState.specialRemaining > 0);

    const snapshot: HudSnapshot = {
      phase: this.phase,
      character: this.progress.selectedCharacter,
      score,
      bestScore: this.progress.bestScore,
      totalCoins: this.progress.totalCoins,
      coins: this.runnerState.coins,
      distance: Math.floor(this.runnerState.distance),
      speed: Math.round(this.runnerState.speed),
      comboCount: this.runnerState.comboCount,
      comboMultiplier: this.runnerState.comboMultiplier,
      comboDecayRatio: Math.max(0, Math.min(1, this.runnerState.comboDecayTimer / 2.8)),
      activePowerup: getActivePowerup(this.runnerState),
      specialState: getActiveSpecialState(this.runnerState),
      smashedCount: this.runnerState.smashedCount,
      odmActivationsInRun: this.runnerState.odmActivationsInRun,
      defeatReason: this.runnerState.defeatReason,
      muted: this.sound.isMuted(),
      nearMisses: this.nearMisses.map((nm) => ({
        id: nm.id,
        text: nm.text,
        screenX: nm.screenX,
        screenY: nm.screenY,
      })),
      achievementToast: this.achievementToast,
      skyPhaseLabel: this.skyPhaseLabel,
      odmBoostActive,
    };

    this.onHudUpdate(snapshot, this.progress);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const elapsed = now / 1000;

    if (this.phase !== 'paused') {
      this.stepSimulation(dt, elapsed);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.clearDynamicEntities();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
