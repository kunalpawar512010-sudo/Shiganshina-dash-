import * as THREE from 'three';
import { CharacterId, ObstacleKind, PowerupKind } from './types';
import { ProceduralTexturePack } from './textures';

export interface ArticulatedRunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  capeOrScarf: THREE.Mesh;
  odmJetLeft: THREE.Mesh;
  odmJetRight: THREE.Mesh;
  grappleLineLeft: THREE.Mesh;
  grappleLineRight: THREE.Mesh;
  bladeVortex: THREE.Group;
}

export interface AttackTitanRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  auraRing: THREE.Mesh;
}

export interface TitanEnemyRig {
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  telegraphRing: THREE.Mesh;
}

function makeMat(
  color: number,
  roughness: number,
  metalness = 0.05,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

export function createRunnerRig(character: CharacterId): ArticulatedRunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = makeMat(0xf0c7a5, 0.72, 0.0);
  const jacketMat = makeMat(0x7c5334, 0.78, 0.04); // Scout Regiment cropped brown leather jacket
  const shirtMat = makeMat(0xe8e0d2, 0.85, 0.0);
  const pantsMat = makeMat(0xddd8ce, 0.85, 0.0);
  const bootMat = makeMat(0x2e2119, 0.52, 0.08);
  const harnessMat = makeMat(0x3a281d, 0.48, 0.12);
  const steelMat = makeMat(0xb8c0c8, 0.22, 0.88);
  const capeMat = makeMat(0x1f5939, 0.82, 0.02); // Survey Corps green
  const scarfMat = makeMat(0xb92228, 0.85, 0.0); // Mikasa crimson scarf
  const cravatMat = makeMat(0xf4f4f6, 0.72, 0.0); // Levi white cravat

  const hairColor =
    character === 'eren'
      ? 0x3b281c
      : character === 'armin'
        ? 0xe3b84f
        : 0x17181d;
  const eyeColor =
    character === 'eren'
      ? 0x3f8f63
      : character === 'armin'
        ? 0x3a8ee6
        : 0x262c36;
  const hairMat = makeMat(hairColor, 0.75, 0.05);
  const eyeMat = makeMat(eyeColor, 0.25, 0.1);

  // Legs (pivoted at hip y = 0.78)
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.42, 0.22), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    leg.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 0.25), bootMat);
    boot.position.set(0, -0.58, 0.02);
    boot.castShadow = true;
    leg.add(boot);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.07, 0.24), harnessMat);
    strap.position.y = -0.22;
    leg.add(strap);

    return leg;
  };

  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (bottom at y = 0.78)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.28), shirtMat);
  torso.position.y = 1.06;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Cropped Scout Jacket
  const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.40, 0.30), jacketMat);
  jacket.position.y = 1.13;
  jacket.castShadow = true;
  bodyPivot.add(jacket);

  // Crossed leather harness + waist belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.31), harnessMat);
  belt.position.y = 0.84;
  bodyPivot.add(belt);

  // Dual ODM Hip Scabbards & Gas Canisters
  const makeScabbard = (side: number) => {
    const scabbard = new THREE.Group();
    scabbard.position.set(side * 0.33, 0.84, 0.06);
    scabbard.rotation.x = 0.35;

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.62), steelMat);
    box.castShadow = true;
    scabbard.add(box);

    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 10), steelMat);
    canister.rotation.x = Math.PI / 2;
    canister.position.set(side * 0.04, 0.08, -0.05);
    scabbard.add(canister);

    return scabbard;
  };
  bodyPivot.add(makeScabbard(-1), makeScabbard(1));

  // ODM Rear Thruster Pack + Glowing Gas Plumes
  const thrusterPack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.18), steelMat);
  thrusterPack.position.set(0, 0.92, 0.2);
  bodyPivot.add(thrusterPack);

  const jetMat = new THREE.MeshBasicMaterial({
    color: 0x7ef7ff,
    transparent: true,
    opacity: 0.85,
  });
  const odmJetLeft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.75, 10), jetMat);
  odmJetLeft.rotation.x = Math.PI / 2;
  odmJetLeft.position.set(-0.18, 0.9, 0.62);
  odmJetLeft.visible = false;

  const odmJetRight = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.75, 10), jetMat);
  odmJetRight.rotation.x = Math.PI / 2;
  odmJetRight.position.set(0.18, 0.9, 0.62);
  odmJetRight.visible = false;
  bodyPivot.add(odmJetLeft, odmJetRight);

  // Grapple anchor wires shooting forward during ODM flight
  const wireMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe });
  const grappleLineLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 18, 6), wireMat);
  grappleLineLeft.rotation.x = Math.PI / 2;
  grappleLineLeft.rotation.z = -0.22;
  grappleLineLeft.position.set(-2.2, 1.4, -8.5);
  grappleLineLeft.visible = false;

  const grappleLineRight = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 18, 6), wireMat);
  grappleLineRight.rotation.x = Math.PI / 2;
  grappleLineRight.rotation.z = 0.22;
  grappleLineRight.position.set(2.2, 1.4, -8.5);
  grappleLineRight.visible = false;
  bodyPivot.add(grappleLineLeft, grappleLineRight);

  // Signature Cape / Scarf / Cravat
  let capeOrScarf: THREE.Mesh;
  if (character === 'mikasa') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 8, 16), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.35, 0);
    bodyPivot.add(collar);

    const tailGeo = new THREE.BoxGeometry(0.16, 0.56, 0.05);
    tailGeo.translate(0, -0.28, 0);
    capeOrScarf = new THREE.Mesh(tailGeo, scarfMat);
    capeOrScarf.position.set(0.08, 1.32, 0.18);
    capeOrScarf.rotation.x = 0.35;
    capeOrScarf.castShadow = true;
    bodyPivot.add(capeOrScarf);
  } else {
    if (character === 'levi') {
      const cravat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.06), cravatMat);
      cravat.position.set(0, 1.32, -0.15);
      bodyPivot.add(cravat);
    }
    const capeGeo = new THREE.BoxGeometry(0.56, 0.68, 0.06);
    capeGeo.translate(0, -0.34, 0.04);
    capeOrScarf = new THREE.Mesh(capeGeo, capeMat);
    capeOrScarf.position.set(0, 1.32, 0.16);
    capeOrScarf.rotation.x = 0.18;
    capeOrScarf.castShadow = true;
    bodyPivot.add(capeOrScarf);
  }

  // Arms (pivoted at shoulders y = 1.28)
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 1.28, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.16), jacketMat);
    sleeve.position.y = -0.16;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.14), skinMat);
    forearm.position.y = -0.42;
    arm.add(forearm);

    return arm;
  };

  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);
  bodyPivot.add(leftArm, rightArm);

  // Head + Hair + Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.38), hairMat);
  hairCrown.position.y = 0.14;
  headGroup.add(hairCrown);

  if (character === 'levi') {
    // Levi undercut: shaved dark-gray lower undercut + crisp parted bangs
    const undercut = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.14),
      makeMat(0x3a3e46, 0.85, 0.05)
    );
    undercut.position.set(0, -0.04, 0.13);
    headGroup.add(undercut);
  } else {
    const hairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.37, character === 'mikasa' || character === 'armin' ? 0.32 : 0.24, 0.14),
      hairMat
    );
    hairBack.position.set(0, character === 'mikasa' ? -0.02 : 0.03, 0.14);
    headGroup.add(hairBack);
  }

  const eyeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), eyeMat);
  eyeLeft.position.set(-0.08, 0.0, -0.175);
  const eyeRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), eyeMat);
  eyeRight.position.set(0.08, 0.0, -0.175);
  headGroup.add(eyeLeft, eyeRight);

  bodyPivot.add(headGroup);

  // Levi Spinning Slash / Mikasa Ackerman Instinct Blade Vortex Ring
  const bladeVortex = new THREE.Group();
  bladeVortex.position.y = 1.05;
  bladeVortex.visible = false;

  const slashRingMat = new THREE.MeshBasicMaterial({
    color: 0x7ef7ff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const slashRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.25, 28), slashRingMat);
  slashRing.rotation.x = -Math.PI / 2;
  bladeVortex.add(slashRing);

  const bladeGeo = new THREE.BoxGeometry(0.12, 0.04, 1.35);
  const bladeGlowMat = makeMat(0xe2e8f0, 0.15, 0.95, 0x38e8ff, 1.1);
  for (let b = 0; b < 4; b++) {
    const angle = (b * Math.PI) / 2;
    const blade = new THREE.Mesh(bladeGeo, bladeGlowMat);
    blade.position.set(Math.cos(angle) * 1.45, 0.05, Math.sin(angle) * 1.45);
    blade.rotation.y = angle;
    bladeVortex.add(blade);
  }
  root.add(bladeVortex);

  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    capeOrScarf,
    odmJetLeft,
    odmJetRight,
    grappleLineLeft,
    grappleLineRight,
    bladeVortex,
  };
}

export function createAttackTitanRig(): AttackTitanRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const muscleMat = makeMat(0xc48b6c, 0.62, 0.04);
  const tendonMat = makeMat(0x8e3b32, 0.55, 0.08);
  const maneMat = makeMat(0x1f1713, 0.78, 0.02);
  const eyeGlowMat = makeMat(0x84ff9e, 0.2, 0.1, 0x39ff6d, 1.8);

  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 1.75, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.95, 10), muscleMat);
    thigh.position.y = -0.45;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.95, 10), tendonMat);
    shin.position.y = -1.3;
    shin.castShadow = true;
    leg.add(shin);

    return leg;
  };

  const leftLeg = makeLeg(-0.42);
  const rightLeg = makeLeg(0.42);
  bodyPivot.add(leftLeg, rightLeg);

  // Broad Muscular Torso
  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.44, 0.85, 10), tendonMat);
  abdomen.position.y = 2.15;
  abdomen.castShadow = true;
  bodyPivot.add(abdomen);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.92, 0.78), muscleMat);
  chest.position.y = 2.95;
  chest.castShadow = true;
  bodyPivot.add(chest);

  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 3.3, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), muscleMat);
    arm.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.95, 8), muscleMat);
    upper.position.y = -0.5;
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.95, 8), tendonMat);
    forearm.position.y = -1.32;
    forearm.castShadow = true;
    arm.add(forearm);

    return arm;
  };

  const leftArm = makeArm(-0.92);
  const rightArm = makeArm(0.92);
  bodyPivot.add(leftArm, rightArm);

  // Titan Head with Glowing Emerald Eyes & Wild Mane
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 3.78, -0.08);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.66), muscleMat);
  skull.castShadow = true;
  headGroup.add(skull);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.56), tendonMat);
  jaw.position.set(0, -0.26, -0.06);
  headGroup.add(jaw);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.45, 0.74), maneMat);
  hair.position.set(0, 0.22, 0.08);
  headGroup.add(hair);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.04), eyeGlowMat);
  eyeL.position.set(-0.15, 0.06, -0.34);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.04), eyeGlowMat);
  eyeR.position.set(0.15, 0.06, -0.34);
  headGroup.add(eyeL, eyeR);

  bodyPivot.add(headGroup);

  // Swirling Gold-Green Steam Aura Ring at Feet
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x6dff8e,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.65, 28), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  root.add(auraRing);

  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    auraRing,
  };
}

export function createTitanEnemyRig(variant: 'lurker' | 'runner' | 'armored'): TitanEnemyRig {
  const root = new THREE.Group();
  const torso = new THREE.Group();
  root.add(torso);

  const isArmored = variant === 'armored';
  const isRunner = variant === 'runner';

  const fleshMat = makeMat(
    isArmored ? 0x9c453c : isRunner ? 0xd9a88f : 0xe4b89e,
    0.7,
    0.02
  );
  const armorMat = makeMat(0xdfd5c5, 0.35, 0.15);
  const hairMat = makeMat(isRunner ? 0x452216 : 0x2a1f1a, 0.8, 0.02);
  const eyeMat = makeMat(
    isArmored ? 0xffa62b : isRunner ? 0xff4938 : 0x1a1210,
    0.25,
    0.1,
    isArmored ? 0xff7b00 : isRunner ? 0xff2200 : 0x000000,
    isArmored || isRunner ? 1.4 : 0
  );

  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 1.45, 0);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isArmored ? 0.28 : 0.2, isArmored ? 0.24 : 0.16, 1.45, 8),
      isArmored ? armorMat : fleshMat
    );
    mesh.position.y = -0.725;
    mesh.castShadow = true;
    leg.add(mesh);
    return leg;
  };

  const leftLeg = makeLeg(-0.36);
  const rightLeg = makeLeg(0.36);
  root.add(leftLeg, rightLeg);

  const chest = new THREE.Mesh(
    new THREE.BoxGeometry(isArmored ? 1.35 : 0.98, 1.15, isArmored ? 0.8 : 0.56),
    fleshMat
  );
  chest.position.y = 2.02;
  chest.castShadow = true;
  torso.add(chest);

  if (isArmored) {
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 0.88), armorMat);
    chestPlate.position.y = 2.18;
    chestPlate.castShadow = true;
    torso.add(chestPlate);

    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.68), armorMat);
    shoulderL.position.set(-0.78, 2.55, 0);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.78;
    torso.add(shoulderL, shoulderR);
  }

  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 2.45, 0);
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(isArmored ? 0.22 : 0.14, isArmored ? 0.18 : 0.12, 1.35, 8),
      isArmored ? armorMat : fleshMat
    );
    limb.position.y = -0.62;
    limb.castShadow = true;
    arm.add(limb);
    return arm;
  };

  const leftArm = makeArm(isArmored ? -0.82 : -0.64);
  const rightArm = makeArm(isArmored ? 0.82 : 0.64);
  // Reach menacingly toward the approaching player (+Z)
  leftArm.rotation.x = 0.9;
  rightArm.rotation.x = 0.9;
  torso.add(leftArm, rightArm);

  // Oversized grotesque Titan head facing +Z (toward oncoming player)
  const head = new THREE.Group();
  head.position.set(0, 2.98, 0.06);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.68), fleshMat);
  cranium.castShadow = true;
  head.add(cranium);

  if (isArmored) {
    const browPlate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.72), armorMat);
    browPlate.position.y = 0.22;
    head.add(browPlate);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.7), hairMat);
    hair.position.set(0, 0.28, -0.04);
    head.add(hair);
  }

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.04), eyeMat);
  eyeL.position.set(-0.16, 0.08, 0.35);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.04), eyeMat);
  eyeR.position.set(0.16, 0.08, 0.35);
  const grin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.04), makeMat(0xf4efe6, 0.4));
  grin.position.set(0, -0.17, 0.35);
  head.add(eyeL, eyeR, grin);
  torso.add(head);

  // Ground telegraph ring (pulsed during Abnormal Runner's lane-switch windup)
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: 0xff4c29,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.38, 24), telegraphMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.04;
  root.add(telegraphRing);

  return {
    root,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    telegraphRing,
  };
}

export function createObstacleGroup(kind: ObstacleKind): THREE.Group {
  const group = new THREE.Group();
  const woodMat = makeMat(0x6d472b, 0.82, 0.02);
  const darkWoodMat = makeMat(0x472d1c, 0.85, 0.04);
  const ironMat = makeMat(0x3a3e42, 0.35, 0.82);
  const stoneMat = makeMat(0x7c746b, 0.88, 0.0);
  const canvasMat = makeMat(0xd4c7ad, 0.9, 0.0);

  if (kind === 'wagon') {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 2.55), woodMat);
    bed.position.y = 0.55;
    bed.castShadow = true;
    bed.receiveShadow = true;
    group.add(bed);

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 2.5), darkWoodMat);
    sideL.position.set(-0.82, 0.92, 0);
    sideL.castShadow = true;
    const sideR = sideL.clone();
    sideR.position.x = 0.82;
    group.add(sideL, sideR);

    const cargo = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 2.2, 10, 1, false, 0, Math.PI), canvasMat);
    cargo.rotation.z = Math.PI / 2;
    cargo.rotation.y = Math.PI / 2;
    cargo.position.set(0, 0.72, 0);
    cargo.castShadow = true;
    group.add(cargo);

    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelOffsets: [number, number][] = [
      [-0.95, -0.82],
      [0.95, -0.82],
      [-0.95, 0.82],
      [0.95, 0.82],
    ];
    for (const [wx, wz] of wheelOffsets) {
      const wheel = new THREE.Mesh(wheelGeo, ironMat);
      wheel.position.set(wx, 0.45, wz);
      wheel.castShadow = true;
      group.add(wheel);
    }
  } else if (kind === 'barricade') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.72), stoneMat);
    base.position.y = 0.325;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, 0.24), woodMat);
    beam.position.set(0, 0.82, 0);
    beam.castShadow = true;
    group.add(beam);

    for (const sx of [-0.72, 0, 0.72]) {
      const stake = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 6), darkWoodMat);
      stake.position.set(sx, 0.86, 0.18);
      stake.rotation.x = 0.45;
      stake.castShadow = true;
      group.add(stake);
    }
  } else {
    // Tall timber scaffolding archway (dodge or ODM fly over)
    const postGeo = new THREE.BoxGeometry(0.28, 2.6, 0.28);
    const postL = new THREE.Mesh(postGeo, darkWoodMat);
    postL.position.set(-1.05, 1.3, 0);
    postL.castShadow = true;
    const postR = new THREE.Mesh(postGeo, darkWoodMat);
    postR.position.set(1.05, 1.3, 0);
    postR.castShadow = true;
    group.add(postL, postR);

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.34, 0.38), woodMat);
    crossbar.position.y = 2.42;
    crossbar.castShadow = true;
    group.add(crossbar);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 0.22), stoneMat);
    midRail.position.y = 1.45;
    midRail.castShadow = true;
    group.add(midRail);

    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.12), makeMat(0x8e2420, 0.65));
    signBoard.position.set(0, 2.02, 0);
    group.add(signBoard);
  }

  return group;
}

export function createPickupGroup(type: 'coin' | PowerupKind): THREE.Group {
  const group = new THREE.Group();

  if (type === 'coin') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      roughness: 0.22,
      metalness: 0.92,
      emissive: 0x6b4500,
      emissiveIntensity: 0.35,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.065, 10, 20), goldMat);
    group.add(rim);

    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20), goldMat);
    face.rotation.x = Math.PI / 2;
    group.add(face);

    const crest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.17, 0),
      makeMat(0xfff4c2, 0.18, 0.95, 0xffc83d, 0.5)
    );
    crest.scale.z = 0.45;
    group.add(crest);
  } else if (type === 'odm') {
    // ODM Gear Powerup: Twin metallic gas canisters + glowing cyan wing aura
    const steelMat = makeMat(0xcbd5e1, 0.2, 0.92);
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.07, 10, 24),
      makeMat(0x38e8ff, 0.2, 0.2, 0x00d8ff, 1.8)
    );
    group.add(glowRing);

    const tankL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.76, 12), steelMat);
    tankL.position.set(-0.19, 0, 0);
    tankL.rotation.z = 0.15;
    const tankR = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.76, 12), steelMat);
    tankR.position.set(0.19, 0, 0);
    tankR.rotation.z = -0.15;

    const trigger = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.22),
      makeMat(0x1e293b, 0.35, 0.75)
    );
    trigger.position.y = -0.25;
    group.add(tankL, tankR, trigger);
  } else {
    // Titan Shifting Powerup: Emerald-gold lightning crystal + twin orbiting rings
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      makeMat(0x6dff8e, 0.15, 0.3, 0x22ff5e, 1.9)
    );
    crystal.scale.set(0.85, 1.35, 0.85);
    group.add(crystal);

    const halo1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.065, 10, 24),
      makeMat(0xffc947, 0.2, 0.85, 0xffaa00, 1.4)
    );
    halo1.rotation.x = Math.PI / 4;
    const halo2 = halo1.clone();
    halo2.rotation.x = -Math.PI / 4;
    halo2.rotation.y = Math.PI / 3;
    group.add(halo1, halo2);
  }

  return group;
}

export function createStreetChunkGroup(
  chunkLength: number,
  textures: ProceduralTexturePack
): THREE.Group {
  const chunk = new THREE.Group();

  // Cobblestone road deck (11.2m wide)
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.cobbleMap,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.04,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(11.4, chunkLength), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  chunk.add(road);

  // Raised stone sidewalks (offset +0.04 on Y so zero Z-fighting)
  const curbMat = makeMat(0x887e74, 0.85, 0.02);
  const curbL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, chunkLength), curbMat);
  curbL.position.set(-7.0, 0.11, 0);
  curbL.receiveShadow = true;
  const curbR = curbL.clone();
  curbR.position.x = 7.0;
  chunk.add(curbL, curbR);

  // Outer ground beyond sidewalks so world never floats in void
  const outerGroundMat = makeMat(0x3a332b, 0.95, 0.0);
  const outerL = new THREE.Mesh(new THREE.PlaneGeometry(36, chunkLength), outerGroundMat);
  outerL.rotation.x = -Math.PI / 2;
  outerL.position.set(-26, -0.02, 0);
  const outerR = outerL.clone();
  outerR.position.x = 26;
  chunk.add(outerL, outerR);

  // Timber-frame Shiganshina townhomes along both sides
  const facadeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.facadeMap,
    roughness: 0.78,
    metalness: 0.02,
  });
  const roofMat = makeMat(0x8a3a2b, 0.76, 0.04); // Terracotta shingle roof

  const housesPerSide = 2;
  const houseSpan = chunkLength / housesPerSide;
  for (let i = 0; i < housesPerSide; i++) {
    const zPos = -chunkLength * 0.5 + houseSpan * (i + 0.5);
    const height = 7.8 + ((i % 2) * 1.4);

    for (const side of [-1, 1]) {
      const house = new THREE.Group();
      house.position.set(side * 10.6, 0, zPos);

      const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, height, houseSpan - 0.6), facadeMat);
      body.position.y = height / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      house.add(body);

      // Pitched slate/terracotta roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.8, 4), roofMat);
      roof.position.y = height + 1.4;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.0, 1.0, 1.45);
      house.add(roof);

      // Streetlamp post on sidewalk
      const lampPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8),
        makeMat(0x28292b, 0.4, 0.75)
      );
      lampPost.position.set(side * -3.5, 1.8, 0);
      house.add(lampPost);

      const lantern = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.36, 0.28),
        makeMat(0xffd27d, 0.2, 0.1, 0xffaa33, 1.1)
      );
      lantern.position.set(side * -3.5, 3.7, 0);
      house.add(lantern);

      chunk.add(house);
    }
  }

  return chunk;
}

export function createWallMariaVista(textures: ProceduralTexturePack): THREE.Group {
  const vista = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.wallStoneMap,
    bumpMap: textures.wallStoneBump,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.02,
  });

  // Towering 50m Wall Maria across the horizon vista
  const mainWall = new THREE.Mesh(new THREE.BoxGeometry(220, 48, 12), wallMat);
  mainWall.position.set(0, 24, 0);
  vista.add(mainWall);

  // Top parapet battlements for strong silhouette against the amber sky
  const merlonGeo = new THREE.BoxGeometry(6, 3.5, 12.6);
  for (let mx = -96; mx <= 96; mx += 12) {
    const merlon = new THREE.Mesh(merlonGeo, wallMat);
    merlon.position.set(mx, 49.5, 0);
    vista.add(merlon);
  }

  // District Gate Archway silhouette in the center
  const gateTowerL = new THREE.Mesh(new THREE.BoxGeometry(10, 56, 14), wallMat);
  gateTowerL.position.set(-10, 28, 1);
  const gateTowerR = gateTowerL.clone();
  gateTowerR.position.x = 10;
  vista.add(gateTowerL, gateTowerR);

  // Dark arched gate recess
  const gateRecess = new THREE.Mesh(
    new THREE.BoxGeometry(10, 18, 13),
    makeMat(0x1b1512, 0.95, 0.0)
  );
  gateRecess.position.set(0, 9, 0.8);
  vista.add(gateRecess);

  return vista;
}
