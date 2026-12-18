import * as THREE from 'three';
import { PlayerAppearance } from '../types/game';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = true;
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

/**
 * Shared geometry pool for stadium actors so 44+ player rigs & 6 coach rigs
 * reuse vertex buffers instead of allocating ~900 redundant BufferGeometries.
 */
export interface ActorGeometryPool {
  shadowCircle: THREE.CircleGeometry;
  highlightRing: THREE.RingGeometry;
  legCapsule: THREE.CapsuleGeometry;
  cleatBox: THREE.BoxGeometry;
  chestBox: THREE.BoxGeometry;
  padsBox: THREE.BoxGeometry;
  stripeBox: THREE.BoxGeometry;
  armCapsule: THREE.CapsuleGeometry;
  gloveSphere: THREE.SphereGeometry;
  neckCyl: THREE.CylinderGeometry;
  helmetShell: THREE.SphereGeometry;
  helmetStripe: THREE.BoxGeometry;
  cageBar: THREE.CylinderGeometry;
  visorSphere: THREE.SphereGeometry;
  craniumSphere: THREE.SphereGeometry;
  eyeSphere: THREE.SphereGeometry;
  beardSphere: THREE.SphereGeometry;
  coachLegCapsule: THREE.CapsuleGeometry;
  coachJacketBox: THREE.BoxGeometry;
  coachCollarBox: THREE.BoxGeometry;
  coachSleeveCapsule: THREE.CapsuleGeometry;
  coachBoardBox: THREE.BoxGeometry;
  coachCapDome: THREE.SphereGeometry;
  coachCapBrim: THREE.BoxGeometry;
  coachCupCyl: THREE.CylinderGeometry;
  coachMicCyl: THREE.CylinderGeometry;
  dispose: () => void;
}

export function createActorGeometryPool(): ActorGeometryPool {
  const pool: ActorGeometryPool = {
    shadowCircle: new THREE.CircleGeometry(0.42, 14),
    highlightRing: new THREE.RingGeometry(0.55, 0.78, 24),
    legCapsule: new THREE.CapsuleGeometry(0.11, 0.5, 4, 8),
    cleatBox: new THREE.BoxGeometry(0.28, 0.12, 0.16),
    chestBox: new THREE.BoxGeometry(0.36, 0.56, 0.54),
    padsBox: new THREE.BoxGeometry(0.4, 0.18, 0.72),
    stripeBox: new THREE.BoxGeometry(0.41, 0.05, 0.1),
    armCapsule: new THREE.CapsuleGeometry(0.085, 0.42, 4, 8),
    gloveSphere: new THREE.SphereGeometry(0.095, 8, 6),
    neckCyl: new THREE.CylinderGeometry(0.1, 0.12, 0.16, 8),
    helmetShell: new THREE.SphereGeometry(0.24, 14, 12),
    helmetStripe: new THREE.BoxGeometry(0.44, 0.04, 0.06),
    cageBar: new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6),
    visorSphere: new THREE.SphereGeometry(0.245, 12, 8, -0.6, 1.2, 1.0, 0.55),
    craniumSphere: new THREE.SphereGeometry(0.21, 14, 12),
    eyeSphere: new THREE.SphereGeometry(0.022, 6, 6),
    beardSphere: new THREE.SphereGeometry(0.214, 10, 8, -1.1, 2.2, 1.7, 0.9),
    coachLegCapsule: new THREE.CapsuleGeometry(0.1, 0.58, 4, 8),
    coachJacketBox: new THREE.BoxGeometry(0.34, 0.62, 0.48),
    coachCollarBox: new THREE.BoxGeometry(0.36, 0.08, 0.5),
    coachSleeveCapsule: new THREE.CapsuleGeometry(0.08, 0.42, 4, 8),
    coachBoardBox: new THREE.BoxGeometry(0.28, 0.03, 0.36),
    coachCapDome: new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    coachCapBrim: new THREE.BoxGeometry(0.22, 0.03, 0.28),
    coachCupCyl: new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8),
    coachMicCyl: new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6),
    dispose: () => {
      (Object.keys(pool) as (keyof ActorGeometryPool)[]).forEach((k) => {
        if (k === 'dispose') return;
        pool[k].dispose();
      });
    },
  };
  return pool;
}

export function disposeObject3DHierarchy(
  root: THREE.Object3D,
  sharedGeometries?: Set<THREE.BufferGeometry>
) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.geometry && (!sharedGeometries || !sharedGeometries.has(m.geometry))) {
        m.geometry.dispose();
      }
      const disposeMat = (mat: THREE.Material | undefined) => {
        if (!mat) return;
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        mat.dispose();
      };
      if (Array.isArray(m.material)) m.material.forEach(disposeMat);
      else disposeMat(m.material);
    }
    if ((obj as THREE.Sprite).isSprite) {
      const sp = obj as THREE.Sprite;
      sp.material.map?.dispose();
      sp.material.dispose();
    }
  });
}

export function createFieldTexture(
  homeColor: string,
  homeAbbr: string,
  awayColor: string,
  awayAbbr: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const W = canvas.width;
  const H = canvas.height;
  const ydPx = W / 120;

  // Alternating mowed grass stripes every 5 yards
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#166534' : '#15803d';
    ctx.fillRect(i * 5 * ydPx, 0, 5 * ydPx + 1, H);
  }

  // Deterministic lightweight turf blade texture pass (800 ticks instead of 4500 random calls)
  ctx.fillStyle = 'rgba(255,255,255,0.028)';
  for (let i = 0; i < 800; i++) {
    const gx = ((i * 7919) % 2047);
    const gy = ((i * 4253) % 1023);
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Left Endzone (Home)
  ctx.fillStyle = homeColor;
  ctx.fillRect(0, 0, 10 * ydPx, H);
  ctx.save();
  ctx.translate(5 * ydPx, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '800 96px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(homeAbbr, 0, 0);
  ctx.restore();

  // Right Endzone (Away)
  ctx.fillStyle = awayColor;
  ctx.fillRect(110 * ydPx, 0, 10 * ydPx, H);
  ctx.save();
  ctx.translate(115 * ydPx, H / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '800 96px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(awayAbbr, 0, 0);
  ctx.restore();

  // White Sidelines & Endlines
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Yard lines every 5 yards
  for (let yd = 10; yd <= 110; yd += 5) {
    const x = yd * ydPx;
    ctx.lineWidth = yd === 10 || yd === 110 || yd === 60 ? 6 : 3.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // Hash marks every 1 yard
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let yd = 11; yd < 110; yd++) {
    if (yd % 5 === 0) continue;
    const x = yd * ydPx;
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 26);
    ctx.moveTo(x, H - 26);
    ctx.lineTo(x, H - 12);
    ctx.moveTo(x, H * 0.37);
    ctx.lineTo(x, H * 0.37 + 16);
    ctx.moveTo(x, H * 0.63 - 16);
    ctx.lineTo(x, H * 0.63);
  }
  ctx.stroke();

  // Yard Numbers every 10 yards
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.font = '700 44px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let yd = 20; yd <= 100; yd += 10) {
    const num = yd <= 60 ? yd - 10 : 110 - yd;
    const x = yd * ydPx;
    ctx.fillText(String(num), x, H * 0.14);
    ctx.fillText(String(num), x, H * 0.86);
  }

  // Midfield Crest
  ctx.save();
  ctx.translate(60 * ydPx, H / 2);
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fillStyle = homeColor;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 48px "Barlow Condensed", sans-serif';
  ctx.fillText(homeAbbr, 0, 2);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createJerseyNumberTexture(
  num: number,
  jerseyHex: string,
  trimHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = jerseyHex;
  ctx.fillRect(0, 0, 192, 192);

  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 192; y += 6) {
    ctx.fillRect(0, y, 192, 2);
  }

  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 192, 14);

  ctx.font = '800 98px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = trimHex;
  ctx.strokeText(String(num), 96, 102);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(num), 96, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createNameplateSprite(
  label: string,
  accentHex = '#10b981'
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(6, 6, 308, 60, 12);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 20), 160, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.2, 0.95, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function createFootballGroup(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI;
    const r = Math.sin(t) * 0.22 * scale;
    const y = -Math.cos(t) * 0.36 * scale;
    pts.push(new THREE.Vector2(r, y));
  }
  const ballGeo = new THREE.LatheGeometry(pts, 16);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0x7c3a14,
    roughness: 0.42,
    metalness: 0.06,
  });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.rotation.z = Math.PI / 2;
  ballMesh.castShadow = true;
  group.add(ballMesh);

  const laceGeo = new THREE.BoxGeometry(0.18 * scale, 0.04 * scale, 0.05 * scale);
  const laceMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const lace = new THREE.Mesh(laceGeo, laceMat);
  lace.position.y = 0.205 * scale;
  group.add(lace);

  const ringGeo = new THREE.TorusGeometry(0.135 * scale, 0.012 * scale, 8, 16);
  const ring1 = new THREE.Mesh(ringGeo, laceMat);
  ring1.rotation.y = Math.PI / 2;
  ring1.position.x = -0.22 * scale;
  const ring2 = ring1.clone();
  ring2.position.x = 0.22 * scale;
  group.add(ring1, ring2);

  return group;
}

export function createGoalpostGroup(): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.28,
    metalness: 0.65,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 10), postMat);
  base.position.set(0, 1.4, 0);
  base.castShadow = true;
  group.add(base);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), postMat);
  neck.rotation.z = Math.PI / 2;
  neck.position.set(0.75, 2.8, 0);
  group.add(neck);

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.8, 10), postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(1.5, 2.8, 0);
  crossbar.castShadow = true;
  group.add(crossbar);

  const upGeo = new THREE.CylinderGeometry(0.09, 0.09, 7.2, 8);
  const leftUp = new THREE.Mesh(upGeo, postMat);
  leftUp.position.set(1.5, 6.4, -2.35);
  leftUp.castShadow = true;

  const rightUp = new THREE.Mesh(upGeo, postMat);
  rightUp.position.set(1.5, 6.4, 2.35);
  rightUp.castShadow = true;

  group.add(leftUp, rightUp);
  return group;
}

export interface PlayerRig {
  root: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  highlightRing?: THREE.Mesh;
}

export interface CreatePlayerRigOptions {
  jerseyColor: string;
  trimColor: string;
  pantsColor?: string;
  jerseyNumber?: number;
  appearance?: PlayerAppearance;
  showHelmet?: boolean;
  scale?: number;
  isUserHighlight?: boolean;
  pool?: ActorGeometryPool;
}

export function createPlayerRig(opts: CreatePlayerRigOptions): PlayerRig {
  const {
    jerseyColor,
    trimColor,
    pantsColor = '#e2e8f0',
    jerseyNumber = 12,
    appearance,
    showHelmet = true,
    scale = 1,
    isUserHighlight = false,
    pool,
  } = opts;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const buildScaleX =
    appearance?.build === 'Powerhouse' ? 1.18 : appearance?.build === 'Lean' ? 0.9 : 1.02;

  const jerseyMat = new THREE.MeshStandardMaterial({
    color: jerseyColor,
    roughness: 0.65,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.35,
    metalness: 0.35,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.55,
    metalness: 0.05,
  });
  const cleatMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.15,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: appearance?.skinTone ?? '#c68b59',
    roughness: 0.7,
    metalness: 0.02,
  });

  // Ground contact shadow ring
  const shadowGeo = pool ? pool.shadowCircle : new THREE.CircleGeometry(0.42, 14);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  let highlightRing: THREE.Mesh | undefined;
  if (isUserHighlight) {
    const ringGeo = pool ? pool.highlightRing : new THREE.RingGeometry(0.55, 0.78, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    highlightRing = new THREE.Mesh(ringGeo, ringMat);
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.position.y = 0.04;
    root.add(highlightRing);
  }

  const legGeo = pool ? pool.legCapsule : new THREE.CapsuleGeometry(0.11, 0.5, 4, 8);
  const cleatGeo = pool ? pool.cleatBox : new THREE.BoxGeometry(0.28, 0.12, 0.16);

  const makeLeg = (zOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.85, zOffset);

    const thigh = new THREE.Mesh(legGeo, pantsMat);
    thigh.position.y = -0.36;
    thigh.castShadow = true;
    pivot.add(thigh);

    const cleat = new THREE.Mesh(cleatGeo, cleatMat);
    cleat.position.set(0.05, -0.78, 0);
    cleat.castShadow = true;
    pivot.add(cleat);

    return pivot;
  };

  const leftLegPivot = makeLeg(-0.14);
  const rightLegPivot = makeLeg(0.14);
  root.add(leftLegPivot, rightLegPivot);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.85, 0);

  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * buildScaleX, 0.2 * buildScaleX, 0.22, 10),
    pantsMat
  );
  waist.position.y = 0.1;
  torsoGroup.add(waist);

  const chestTex = createJerseyNumberTexture(jerseyNumber, jerseyColor, trimColor);
  const chestMat = new THREE.MeshStandardMaterial({
    map: chestTex,
    roughness: 0.62,
    metalness: 0.06,
  });

  const chest = new THREE.Mesh(
    pool ? pool.chestBox : new THREE.BoxGeometry(0.36, 0.56, 0.54),
    [chestMat, chestMat, jerseyMat, jerseyMat, jerseyMat, jerseyMat]
  );
  chest.scale.z = buildScaleX;
  chest.position.y = 0.44;
  chest.castShadow = true;
  torsoGroup.add(chest);

  const pads = new THREE.Mesh(
    pool ? pool.padsBox : new THREE.BoxGeometry(0.4, 0.18, 0.72),
    jerseyMat
  );
  pads.scale.z = buildScaleX;
  pads.position.y = 0.68;
  pads.castShadow = true;
  torsoGroup.add(pads);

  const stripeGeo = pool ? pool.stripeBox : new THREE.BoxGeometry(0.41, 0.05, 0.1);
  const stripeL = new THREE.Mesh(stripeGeo, trimMat);
  stripeL.position.set(0, 0.7, -0.3 * buildScaleX);
  const stripeR = new THREE.Mesh(stripeGeo, trimMat);
  stripeR.position.set(0, 0.7, 0.3 * buildScaleX);
  torsoGroup.add(stripeL, stripeR);

  const armGeo = pool ? pool.armCapsule : new THREE.CapsuleGeometry(0.085, 0.42, 4, 8);
  const gloveGeo = pool ? pool.gloveSphere : new THREE.SphereGeometry(0.095, 8, 6);

  const makeArm = (zOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.64, zOffset * buildScaleX);

    const upper = new THREE.Mesh(armGeo, skinMat);
    upper.position.y = -0.26;
    upper.castShadow = true;
    pivot.add(upper);

    const glove = new THREE.Mesh(gloveGeo, trimMat);
    glove.position.y = -0.52;
    pivot.add(glove);

    return pivot;
  };

  const leftArmPivot = makeArm(-0.4);
  const rightArmPivot = makeArm(0.4);
  torsoGroup.add(leftArmPivot, rightArmPivot);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.88, 0);

  const neck = new THREE.Mesh(
    pool ? pool.neckCyl : new THREE.CylinderGeometry(0.1, 0.12, 0.16, 8),
    skinMat
  );
  neck.position.y = -0.04;
  headGroup.add(neck);

  if (showHelmet) {
    const helmetColor =
      appearance?.helmetStyle === 'Carbon Chrome'
        ? '#334155'
        : appearance?.helmetStyle === 'Classic Gloss'
          ? jerseyColor
          : '#1e293b';
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: helmetColor,
      roughness: appearance?.helmetStyle === 'Modern Matte' ? 0.48 : 0.14,
      metalness: appearance?.helmetStyle === 'Carbon Chrome' ? 0.75 : 0.25,
      clearcoat: appearance?.helmetStyle === 'Modern Matte' ? 0.15 : 0.9,
    });

    const shell = new THREE.Mesh(
      pool ? pool.helmetShell : new THREE.SphereGeometry(0.24, 14, 12),
      helmetMat
    );
    shell.position.y = 0.16;
    shell.castShadow = true;
    headGroup.add(shell);

    const hStripe = new THREE.Mesh(
      pool ? pool.helmetStripe : new THREE.BoxGeometry(0.44, 0.04, 0.06),
      trimMat
    );
    hStripe.position.set(0, 0.38, 0);
    headGroup.add(hStripe);

    const cageMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.25 });
    const barGeo = pool ? pool.cageBar : new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6);
    const bar1 = new THREE.Mesh(barGeo, cageMat);
    bar1.rotation.x = Math.PI / 2;
    bar1.position.set(0.22, 0.12, 0);
    const bar2 = new THREE.Mesh(barGeo, cageMat);
    bar2.rotation.x = Math.PI / 2;
    bar2.position.set(0.22, 0.05, 0);
    headGroup.add(bar1, bar2);

    if (appearance?.visor && appearance.visor !== 'None') {
      const visorHex =
        appearance.visor === 'Gold Tint'
          ? 0xf59e0b
          : appearance.visor === 'Smoke'
            ? 0x0f172a
            : 0x94a3b8;
      const visorMat = new THREE.MeshPhysicalMaterial({
        color: visorHex,
        roughness: 0.1,
        metalness: 0.4,
        transparent: true,
        opacity: appearance.visor === 'Clear' ? 0.45 : 0.85,
      });
      const visor = new THREE.Mesh(
        pool ? pool.visorSphere : new THREE.SphereGeometry(0.245, 12, 8, -0.6, 1.2, 1.0, 0.55),
        visorMat
      );
      visor.position.y = 0.16;
      headGroup.add(visor);
    }
  } else {
    const cranium = new THREE.Mesh(
      pool ? pool.craniumSphere : new THREE.SphereGeometry(0.21, 14, 12),
      skinMat
    );
    cranium.position.y = 0.16;
    cranium.castShadow = true;
    headGroup.add(cranium);

    const hairMat = new THREE.MeshStandardMaterial({
      color: appearance?.hairColor ?? '#18181b',
      roughness: 0.85,
    });
    if (appearance?.hairStyle !== 'Clean Shaven') {
      const hairHeight = appearance?.hairStyle === 'Flow' ? 0.24 : appearance?.hairStyle === 'Locs' ? 0.26 : 0.14;
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.218, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      hair.position.y = 0.16 + (hairHeight - 0.14) * 0.15;
      headGroup.add(hair);
    }

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
    const eyeGeo = pool ? pool.eyeSphere : new THREE.SphereGeometry(0.022, 6, 6);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.19, 0.18, -0.07);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.19, 0.18, 0.07);
    headGroup.add(eyeL, eyeR);

    if (appearance?.facialHair && appearance.facialHair !== 'None') {
      const beard = new THREE.Mesh(
        pool ? pool.beardSphere : new THREE.SphereGeometry(0.214, 10, 8, -1.1, 2.2, 1.7, 0.9),
        hairMat
      );
      beard.position.y = 0.13;
      headGroup.add(beard);
    }
  }

  torsoGroup.add(headGroup);
  root.add(torsoGroup);

  return {
    root,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    torsoGroup,
    headGroup,
    highlightRing,
  };
}

export interface CoachRig {
  root: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
}

export function createCoachRig(opts: {
  jacketColor: string;
  trimColor: string;
  scale?: number;
  isHeadCoach?: boolean;
  pool?: ActorGeometryPool;
}): CoachRig {
  const { jacketColor, trimColor, scale = 1.05, isHeadCoach = true, pool } = opts;
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: jacketColor,
    roughness: 0.55,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.35,
    metalness: 0.35,
  });
  const slackMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a982,
    roughness: 0.7,
  });
  const headsetMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.35,
    metalness: 0.5,
  });

  // Ground shadow
  const shadow = new THREE.Mesh(
    pool ? pool.shadowCircle : new THREE.CircleGeometry(0.4, 14),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Slacks (legs)
  const legGeo = pool ? pool.coachLegCapsule : new THREE.CapsuleGeometry(0.1, 0.58, 4, 8);
  [-0.12, 0.12].forEach((zOff) => {
    const leg = new THREE.Mesh(legGeo, slackMat);
    leg.position.set(0, 0.42, zOff);
    leg.castShadow = true;
    root.add(leg);
  });

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.85;

  const jacket = new THREE.Mesh(
    pool ? pool.coachJacketBox : new THREE.BoxGeometry(0.34, 0.62, 0.48),
    jacketMat
  );
  jacket.position.y = 0.34;
  jacket.castShadow = true;
  torsoGroup.add(jacket);

  // Trim collar stripe
  const collar = new THREE.Mesh(
    pool ? pool.coachCollarBox : new THREE.BoxGeometry(0.36, 0.08, 0.5),
    trimMat
  );
  collar.position.y = 0.64;
  torsoGroup.add(collar);

  const sleeveGeo = pool ? pool.coachSleeveCapsule : new THREE.CapsuleGeometry(0.08, 0.42, 4, 8);
  const makeArm = (zOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.6, zOff);
    const sleeve = new THREE.Mesh(sleeveGeo, jacketMat);
    sleeve.position.y = -0.25;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    return pivot;
  };

  const leftArmPivot = makeArm(-0.32);
  const rightArmPivot = makeArm(0.32);

  // Playsheet / Clipboard in right hand for Head Coach
  if (isHeadCoach) {
    const board = new THREE.Mesh(
      pool ? pool.coachBoardBox : new THREE.BoxGeometry(0.28, 0.03, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    board.position.set(0.16, -0.46, 0);
    rightArmPivot.add(board);
  }
  torsoGroup.add(leftArmPivot, rightArmPivot);

  // Head + Team Cap + Broadcast Headset
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.78;

  const head = new THREE.Mesh(
    pool ? pool.craniumSphere : new THREE.SphereGeometry(0.2, 14, 12),
    skinMat
  );
  head.position.y = 0.14;
  head.castShadow = true;
  headGroup.add(head);

  const capDome = new THREE.Mesh(
    pool ? pool.coachCapDome : new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    jacketMat
  );
  capDome.position.y = 0.16;
  const capBrim = new THREE.Mesh(
    pool ? pool.coachCapBrim : new THREE.BoxGeometry(0.22, 0.03, 0.28),
    trimMat
  );
  capBrim.position.set(0.18, 0.19, 0);
  headGroup.add(capDome, capBrim);

  // Headset earcups + boom mic
  const cupGeo = pool ? pool.coachCupCyl : new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8);
  const cupL = new THREE.Mesh(cupGeo, headsetMat);
  cupL.rotation.x = Math.PI / 2;
  cupL.position.set(0, 0.14, -0.21);
  const cupR = new THREE.Mesh(cupGeo, headsetMat);
  cupR.rotation.x = Math.PI / 2;
  cupR.position.set(0, 0.14, 0.21);
  const mic = new THREE.Mesh(
    pool ? pool.coachMicCyl : new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6),
    headsetMat
  );
  mic.rotation.z = Math.PI / 2.2;
  mic.position.set(0.12, 0.08, 0.16);
  headGroup.add(cupL, cupR, mic);

  torsoGroup.add(headGroup);
  root.add(torsoGroup);

  return {
    root,
    leftArmPivot,
    rightArmPivot,
    torsoGroup,
    headGroup,
  };
}
