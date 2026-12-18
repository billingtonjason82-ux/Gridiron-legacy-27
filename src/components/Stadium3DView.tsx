import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CoachRig,
  createActorGeometryPool,
  createCoachRig,
  createFieldTexture,
  createFootballGroup,
  createGoalpostGroup,
  createNameplateSprite,
  createPlayerRig,
  detectSoftwareWebGL,
  disposeObject3DHierarchy,
  PlayerRig,
} from '../three/footballAssets';
import { Coach, LiveGameState, Player, Position, Team } from '../types/game';
import { Camera, Eye, EyeOff, X } from 'lucide-react';

interface Stadium3DViewProps {
  liveGame: LiveGameState;
  homeTeam: Team;
  awayTeam: Team;
  players: Record<string, Player>;
  userPlayerId: string;
}

type CameraPreset = 'broadcast' | 'all22' | 'qb' | 'sideline';

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _rayMouse = new THREE.Vector2();

interface ActorState {
  rig: PlayerRig;
  player: Player | undefined;
  startX: number;
  startZ: number;
  facing: number;
  role: 'OL' | 'QB' | 'RB' | 'WR' | 'TE' | 'DL' | 'LB' | 'DB';
}

interface SidelineCoachActor {
  rig: CoachRig;
  coach: Coach;
  team: Team;
  baseZ: number;
  offsetX: number;
}

export type InspectedActor =
  | { kind: 'player'; player: Player; teamAbbr: string }
  | { kind: 'coach'; coach: Coach; teamAbbr: string };

function selectLineup(team: Team, players: Record<string, Player>, side: 'off' | 'def'): (Player | undefined)[] {
  const roster = team.rosterIds.map((id) => players[id]).filter((p): p is Player => Boolean(p));
  const pickPos = (pos: Position, idx = 0): Player | undefined => {
    const list = roster
      .filter((p) => p.position === pos)
      .sort((a, b) => {
        if (a.isUserCreated && !b.isUserCreated) return -1;
        if (b.isUserCreated && !a.isUserCreated) return 1;
        return b.ovr - a.ovr;
      });
    return list[idx] ?? list[0];
  };

  if (side === 'off') {
    return [
      pickPos('OL', 0),
      pickPos('OL', 1),
      pickPos('OL', 2),
      pickPos('OL', 3) ?? pickPos('OL', 0),
      pickPos('OL', 4) ?? pickPos('OL', 1),
      pickPos('QB', 0),
      pickPos('RB', 0),
      pickPos('WR', 0),
      pickPos('WR', 1),
      pickPos('TE', 0),
      pickPos('WR', 2) ?? pickPos('RB', 1),
    ];
  }

  return [
    pickPos('DL', 0),
    pickPos('DL', 1),
    pickPos('DL', 2),
    pickPos('DL', 3) ?? pickPos('DL', 0),
    pickPos('LB', 0),
    pickPos('LB', 1),
    pickPos('LB', 2),
    pickPos('CB', 0),
    pickPos('CB', 1),
    pickPos('S', 0),
    pickPos('S', 1),
  ];
}

export const Stadium3DView: React.FC<Stadium3DViewProps> = ({
  liveGame,
  homeTeam,
  awayTeam,
  players,
  userPlayerId,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('broadcast');
  const [hudOpen, setHudOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [inspected, setInspected] = useState<InspectedActor | null>(null);

  const presetRef = useRef<CameraPreset>('broadcast');
  const userOrbitingRef = useRef(false);
  const liveRef = useRef<LiveGameState>(liveGame);
  const playAnimRef = useRef<{
    playId: string;
    progress: number;
    duration: number;
    possTeamId: string;
    losX: number;
    firstDownX: number;
    dir: 1 | -1;
    playType: string;
    yards: number;
    isScore: boolean;
    isTurnover: boolean;
    targetWrIdx: number;
  }>({
    playId: '',
    progress: 1,
    duration: 1.6,
    possTeamId: homeTeam.id,
    losX: -25,
    firstDownX: -15,
    dir: 1,
    playType: 'KICKOFF',
    yards: 0,
    isScore: false,
    isTurnover: false,
    targetWrIdx: 0,
  });

  const homeOffPlayers = useMemo(() => selectLineup(homeTeam, players, 'off'), [homeTeam, players]);
  const homeDefPlayers = useMemo(() => selectLineup(homeTeam, players, 'def'), [homeTeam, players]);
  const awayOffPlayers = useMemo(() => selectLineup(awayTeam, players, 'off'), [awayTeam, players]);
  const awayDefPlayers = useMemo(() => selectLineup(awayTeam, players, 'def'), [awayTeam, players]);

  useEffect(() => {
    presetRef.current = cameraPreset;
    userOrbitingRef.current = false;
  }, [cameraPreset]);

  useEffect(() => {
    liveRef.current = liveGame;
    const latest = liveGame.plays[0];
    if (!latest) return;
    if (playAnimRef.current.playId === latest.id) return;

    // For TD & TURNOVER, latest.possessionTeamId & latest.yardLine hold the pre-flip offense & snap spot
    const snapPossId =
      latest.type === 'TD' || latest.isTurnover ? latest.possessionTeamId : liveGame.possessionTeamId;
    const isHomeOff = snapPossId === homeTeam.id;
    const dir: 1 | -1 = isHomeOff ? 1 : -1;
    const worldX = (yard: number) => (isHomeOff ? yard - 50 : 50 - yard);
    const startLos =
      latest.type === 'TD' || latest.isTurnover
        ? worldX(latest.yardLine)
        : latest.type === 'PASS' || latest.type === 'RUSH'
          ? Math.max(-50, Math.min(50, worldX(liveGame.yardLine) - dir * latest.yardsGained))
          : worldX(liveGame.yardLine);
    const fdX = Math.max(-50, Math.min(50, worldX(liveGame.yardLine) + dir * liveGame.yardsToGo));

    playAnimRef.current = {
      playId: latest.id,
      progress: 0,
      duration: latest.type === 'KICKOFF' ? 1.2 : 1.75,
      possTeamId: snapPossId,
      losX: startLos,
      firstDownX: fdX,
      dir,
      playType: latest.type,
      yards: latest.yardsGained,
      isScore: latest.isScore,
      isTurnover: latest.isTurnover,
      targetWrIdx: Math.random() > 0.5 ? 0 : 1,
    };
  }, [liveGame, homeTeam.id]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1222);
    scene.fog = new THREE.FogExp2(0x0b1222, 0.0052);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 360);
    camera.position.set(-22, 26, 44);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x064e3b, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.85);
    keyLight.position.set(-28, 52, 34);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -68;
      keyLight.shadow.camera.right = 68;
      keyLight.shadow.camera.top = 42;
      keyLight.shadow.camera.bottom = -42;
      keyLight.shadow.camera.near = 5;
      keyLight.shadow.camera.far = 140;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbfdbfe, 0.85);
    rimLight.position.set(38, 36, -38);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 10;
    controls.maxDistance = 115;
    controls.target.set(-10, 0.5, 0);
    controls.addEventListener('start', () => {
      userOrbitingRef.current = true;
    });

    const pool = createActorGeometryPool();
    const sharedGeomSet = new Set<THREE.BufferGeometry>();
    (Object.keys(pool) as (keyof typeof pool)[]).forEach((k) => {
      if (k !== 'dispose') sharedGeomSet.add(pool[k]);
    });
    const proxyBoxGeo = new THREE.BoxGeometry(1.1, 2.3, 1.1);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    sharedGeomSet.add(proxyBoxGeo);

    const apronGeo = new THREE.PlaneGeometry(240, 170);
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x0f291e,
      roughness: 0.92,
      metalness: 0.02,
    });
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.03;
    apron.receiveShadow = true;
    scene.add(apron);

    const fieldTex = createFieldTexture(
      homeTeam.primaryColor,
      homeTeam.abbr,
      awayTeam.primaryColor,
      awayTeam.abbr,
      renderer.capabilities.getMaxAnisotropy()
    );
    const fieldGeo = new THREE.PlaneGeometry(120, 53.3);
    const fieldMat = new THREE.MeshStandardMaterial({
      map: fieldTex,
      roughness: 0.82,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
    fieldMesh.rotation.x = -Math.PI / 2;
    fieldMesh.receiveShadow = true;
    scene.add(fieldMesh);

    // Painted Coach Boxes along North (Home) & South (Away) Sidelines
    const boxGeo = new THREE.PlaneGeometry(54, 4.2);
    const homeBoxMat = new THREE.MeshBasicMaterial({ color: homeTeam.primaryColor, transparent: true, opacity: 0.45 });
    const awayBoxMat = new THREE.MeshBasicMaterial({ color: awayTeam.primaryColor, transparent: true, opacity: 0.45 });
    const homeBox = new THREE.Mesh(boxGeo, homeBoxMat);
    homeBox.rotation.x = -Math.PI / 2;
    homeBox.position.set(0, 0.01, -29.5);
    const awayBox = new THREE.Mesh(boxGeo, awayBoxMat);
    awayBox.rotation.x = -Math.PI / 2;
    awayBox.position.set(0, 0.01, 29.5);
    scene.add(homeBox, awayBox);

    const leftPost = createGoalpostGroup();
    leftPost.position.set(-60.8, 0, 0);
    const rightPost = createGoalpostGroup();
    rightPost.position.set(60.8, 0, 0);
    rightPost.rotation.y = Math.PI;
    scene.add(leftPost, rightPost);

    const lineGeo = new THREE.BoxGeometry(0.28, 0.04, 53.3);
    const losMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    const fdMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 });
    const losBeam = new THREE.Mesh(lineGeo, losMat);
    losBeam.position.set(0, 0.04, 0);
    const fdBeam = new THREE.Mesh(lineGeo, fdMat);
    fdBeam.position.set(10, 0.04, 0);
    scene.add(losBeam, fdBeam);

    // Grandstand & Instanced Crowd
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.15 });
    const standGeo = new THREE.BoxGeometry(132, 12, 16);
    const northStand = new THREE.Mesh(standGeo, standMat);
    northStand.position.set(0, 5.5, -45);
    northStand.rotation.x = 0.22;
    const southStand = new THREE.Mesh(standGeo, standMat);
    southStand.position.set(0, 5.5, 45);
    southStand.rotation.x = -0.22;

    const endStandGeo = new THREE.BoxGeometry(16, 10, 72);
    const westStand = new THREE.Mesh(endStandGeo, standMat);
    westStand.position.set(-78, 4.5, 0);
    westStand.rotation.z = -0.22;
    const eastStand = new THREE.Mesh(endStandGeo, standMat);
    eastStand.position.set(78, 4.5, 0);
    eastStand.rotation.z = 0.22;
    scene.add(northStand, southStand, westStand, eastStand);

    const crowdGeo = new THREE.BoxGeometry(0.9, 1.1, 0.9);
    const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
    const crowdCount = 180;
    const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
    const homeCol = new THREE.Color(homeTeam.primaryColor);
    const secCol = new THREE.Color(homeTeam.secondaryColor);
    const neutralCol = new THREE.Color(0x94a3b8);
    for (let i = 0; i < crowdCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2) % 4;
      const x = -58 + ((i * 7) % 116);
      const z = side * (37 + row * 3.1);
      const y = 1.8 + row * 1.45;
      _dummyObj.position.set(x, y, z);
      _dummyObj.scale.setScalar(0.85 + ((i % 5) * 0.06));
      _dummyObj.updateMatrix();
      crowdMesh.setMatrixAt(i, _dummyObj.matrix);
      crowdMesh.setColorAt(i, i % 3 === 0 ? homeCol : i % 5 === 0 ? secCol : neutralCol);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    crowdMesh.computeBoundingSphere();
    scene.add(crowdMesh);

    // Floodlight Towers
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const poleGeo = new THREE.CylinderGeometry(0.45, 0.7, 30, 8);
    const rackGeo = new THREE.BoxGeometry(6, 2.5, 1.2);
    [
      [-68, -37],
      [68, -37],
      [-68, 37],
      [68, 37],
    ].forEach(([tx, tz]) => {
      const pole = new THREE.Mesh(poleGeo, towerMat);
      pole.position.set(tx, 15, tz);
      const rack = new THREE.Mesh(rackGeo, lampMat);
      rack.position.set(tx, 30, tz);
      rack.lookAt(0, 0, 0);
      scene.add(pole, rack);
    });

    const rolesOff: ActorState['role'][] = ['OL', 'OL', 'OL', 'OL', 'OL', 'QB', 'RB', 'WR', 'WR', 'TE', 'WR'];
    const rolesDef: ActorState['role'][] = ['DL', 'DL', 'DL', 'DL', 'LB', 'LB', 'LB', 'DB', 'DB', 'DB', 'DB'];

    const attachActorClickProxy = (root: THREE.Group, data: InspectedActor, bucket: THREE.Object3D[]) => {
      const proxy = new THREE.Mesh(proxyBoxGeo, proxyMat);
      proxy.position.y = 1.15;
      proxy.layers.set(1);
      proxy.userData.actor = data;
      root.add(proxy);
      bucket.push(proxy);
    };

    const buildUnitGroup = (
      team: Team,
      lineup: (Player | undefined)[],
      side: 'off' | 'def',
      isHome: boolean
    ) => {
      const group = new THREE.Group();
      const actors: ActorState[] = [];
      const clickables: THREE.Object3D[] = [];
      const roles = side === 'off' ? rolesOff : rolesDef;

      for (let i = 0; i < 11; i++) {
        const p = lineup[i];
        const isUser = p?.id === userPlayerId;
        const rig = createPlayerRig({
          jerseyColor: team.primaryColor,
          trimColor: team.secondaryColor,
          pantsColor: isHome ? '#f1f5f9' : '#e2e8f0',
          jerseyNumber: p?.jerseyNumber ?? 10 + i * 3,
          appearance: p?.appearance,
          scale: 1.05,
          isUserHighlight: isUser,
          pool,
        });
        if (isUser && p) {
          const plate = createNameplateSprite(`#${p.jerseyNumber} ${p.name}`, '#10b981');
          plate.position.set(0, 2.65, 0);
          rig.root.add(plate);
        }
        if (p) {
          attachActorClickProxy(rig.root, { kind: 'player', player: p, teamAbbr: team.abbr }, clickables);
        }
        group.add(rig.root);
        actors.push({
          rig,
          player: p,
          startX: 0,
          startZ: 0,
          facing: side === 'off' ? (isHome ? 0 : Math.PI) : isHome ? Math.PI : 0,
          role: roles[i],
        });
      }
      scene.add(group);
      return { group, actors, clickables };
    };

    // Build real 11-man Offense & Defense units for BOTH teams (using shared geometry pool, toggling visibility per possession!)
    const homeOffUnit = buildUnitGroup(homeTeam, homeOffPlayers, 'off', true);
    const homeDefUnit = buildUnitGroup(homeTeam, homeDefPlayers, 'def', true);
    const awayOffUnit = buildUnitGroup(awayTeam, awayOffPlayers, 'off', false);
    const awayDefUnit = buildUnitGroup(awayTeam, awayDefPlayers, 'def', false);

    // Real-Time Coaches on North (Home) and South (Away) Sidelines (HC, OC, DC)
    const sidelineCoaches: SidelineCoachActor[] = [];
    const coachClickables: THREE.Object3D[] = [];
    const spawnSidelineStaff = (team: Team, baseZ: number) => {
      team.coaches.slice(0, 3).forEach((coach, idx) => {
        const rig = createCoachRig({
          jacketColor: team.primaryColor,
          trimColor: team.secondaryColor,
          scale: 1.1,
          isHeadCoach: coach.role === 'HC',
          pool,
        });
        const offsetX = (idx - 1) * 5.5;
        rig.root.position.set(offsetX, 0, baseZ);
        rig.root.rotation.y = baseZ < 0 ? -Math.PI / 2 : Math.PI / 2;

        if (coach.role === 'HC') {
          const plate = createNameplateSprite(
            `${team.abbr} HC: ${coach.name.split(' ')[1] ?? coach.name}`,
            team.secondaryColor
          );
          plate.position.set(0, 2.5, 0);
          rig.root.add(plate);
        }
        attachActorClickProxy(rig.root, { kind: 'coach', coach, teamAbbr: team.abbr }, coachClickables);
        scene.add(rig.root);
        sidelineCoaches.push({ rig, coach, team, baseZ, offsetX });
      });
    };

    spawnSidelineStaff(homeTeam, -28.8);
    spawnSidelineStaff(awayTeam, 28.8);

    // 3D Football
    const football = createFootballGroup(1.35);
    football.position.set(0, 1.4, 0);
    scene.add(football);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster for interactive clicking & hovering on visible 3D Players & Coaches
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let lastMoveTime = 0;
    let downX = 0;
    let downY = 0;

    const getVisibleClickables = () => {
      const anim = playAnimRef.current;
      const isHomePoss =
        anim.progress < 1
          ? anim.possTeamId === homeTeam.id
          : liveRef.current.possessionTeamId === homeTeam.id;
      return isHomePoss
        ? [...homeOffUnit.clickables, ...awayDefUnit.clickables, ...coachClickables]
        : [...awayOffUnit.clickables, ...homeDefUnit.clickables, ...coachClickables];
    };

    const updateMouse = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      // Ignore orbit drag releases (> 8px movement) — works for both mouse & touch tap
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) return;
      updateMouse(e);
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(getVisibleClickables(), false);
      if (hits.length > 0 && hits[0].object.userData.actor) {
        setInspected(hits[0].object.userData.actor as InspectedActor);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (now - lastMoveTime < 70) return;
      lastMoveTime = now;
      updateMouse(e);
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(getVisibleClickables(), false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const positionFormation = (
      offActors: ActorState[],
      defActors: ActorState[],
      losX: number,
      dir: 1 | -1
    ) => {
      const olOffsetsZ = [-4, -2, 0, 2, 4];
      offActors.forEach((a, i) => {
        if (i < 5) {
          a.startX = losX - dir * 1.1;
          a.startZ = olOffsetsZ[i];
        } else if (i === 5) {
          a.startX = losX - dir * 4.5;
          a.startZ = 0;
        } else if (i === 6) {
          a.startX = losX - dir * 7.0;
          a.startZ = 1.6;
        } else if (i === 7) {
          a.startX = losX - dir * 1.3;
          a.startZ = -17;
        } else if (i === 8) {
          a.startX = losX - dir * 1.3;
          a.startZ = 17;
        } else if (i === 9) {
          a.startX = losX - dir * 1.5;
          a.startZ = 6.5;
        } else {
          a.startX = losX - dir * 2.2;
          a.startZ = -11;
        }
        a.facing = dir === 1 ? 0 : Math.PI;
      });

      const dlZ = [-3.5, -1.2, 1.2, 3.5];
      const lbZ = [-4.5, 0, 4.5];
      defActors.forEach((a, i) => {
        if (i < 4) {
          a.startX = losX + dir * 1.3;
          a.startZ = dlZ[i];
        } else if (i < 7) {
          a.startX = losX + dir * 4.8;
          a.startZ = lbZ[i - 4];
        } else if (i === 7) {
          a.startX = losX + dir * 5.2;
          a.startZ = -17;
        } else if (i === 8) {
          a.startX = losX + dir * 5.2;
          a.startZ = 17;
        } else if (i === 9) {
          a.startX = losX + dir * 13;
          a.startZ = -8;
        } else {
          a.startX = losX + dir * 13;
          a.startZ = 8;
        }
        a.facing = dir === 1 ? Math.PI : 0;
      });
    };

    const clock = new THREE.Clock();
    let frameId = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      if (typeof document !== 'undefined' && document.hidden) {
        frameId = window.setTimeout(tick, 250);
        return;
      }

      const dt = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const anim = playAnimRef.current;
      const live = liveRef.current;

      if (anim.progress < 1) {
        anim.progress = Math.min(1, anim.progress + dt / anim.duration);
      }

      const t = anim.progress;
      const isHomePoss =
        t < 1 ? anim.possTeamId === homeTeam.id : live.possessionTeamId === homeTeam.id;

      // Toggle visibility so active offensive unit & opposing defensive unit play on the field
      homeOffUnit.group.visible = isHomePoss;
      awayDefUnit.group.visible = isHomePoss;
      awayOffUnit.group.visible = !isHomePoss;
      homeDefUnit.group.visible = !isHomePoss;

      const offActors = isHomePoss ? homeOffUnit.actors : awayOffUnit.actors;
      const defActors = isHomePoss ? awayDefUnit.actors : homeDefUnit.actors;

      positionFormation(offActors, defActors, anim.losX, anim.dir);

      losBeam.position.x = THREE.MathUtils.damp(losBeam.position.x, anim.losX, 7, dt);
      fdBeam.position.x = THREE.MathUtils.damp(fdBeam.position.x, anim.firstDownX, 7, dt);

      const qb = offActors[5];
      const rb = offActors[6];
      const wrTarget = anim.targetWrIdx === 0 ? offActors[7] : offActors[8];
      const wrDecoy = anim.targetWrIdx === 0 ? offActors[8] : offActors[7];

      const strideFreq = t < 1 ? 14 : 2;
      const strideAmp = t < 1 ? 0.68 : 0.05;

      offActors.forEach((a, idx) => {
        let px = a.startX;
        let pz = a.startZ;
        if (anim.playType === 'PASS' || anim.playType === 'TD' || anim.playType === 'TURNOVER') {
          if (idx < 5) px = a.startX - anim.dir * Math.sin(t * Math.PI) * 1.2;
          else if (idx === 5) px = a.startX - anim.dir * Math.min(1, t * 2.5) * 3.8;
          else if (a === wrTarget) {
            const dist = Math.max(4, Math.abs(anim.yards));
            px = THREE.MathUtils.lerp(a.startX, Math.max(-56, Math.min(56, a.startX + anim.dir * dist)), t);
            pz = THREE.MathUtils.lerp(a.startZ, a.startZ * 0.45, t);
          } else if (a === wrDecoy || idx === 9) {
            px = a.startX + anim.dir * t * 14;
          } else if (idx === 6) {
            px = a.startX + anim.dir * t * 5;
            pz = a.startZ + t * 3;
          }
        } else if (anim.playType === 'RUSH') {
          const dist = Math.max(2, anim.yards);
          if (idx < 5) px = a.startX + anim.dir * Math.min(3, t * 3);
          else if (idx === 6) {
            px = THREE.MathUtils.lerp(a.startX, Math.max(-56, Math.min(56, anim.losX + anim.dir * dist)), t);
            pz = THREE.MathUtils.lerp(a.startZ, 2.2, Math.min(1, t * 2));
          } else if (idx === 5) px = a.startX - anim.dir * Math.min(1.5, t * 2);
          else px = a.startX + anim.dir * t * 7;
        } else if (anim.playType === 'FG' || anim.playType === 'PUNT' || anim.playType === 'KICKOFF') {
          px = a.startX + anim.dir * t * 8;
        }

        a.rig.root.position.set(px, 0, pz);
        a.rig.root.rotation.y = a.facing;
        const phase = elapsed * strideFreq + idx;
        a.rig.leftLegPivot.rotation.z = Math.sin(phase) * strideAmp;
        a.rig.rightLegPivot.rotation.z = -Math.sin(phase) * strideAmp;
        a.rig.leftArmPivot.rotation.z =
          anim.isScore && t > 0.82 && (a === wrTarget || a === rb)
            ? 2.7
            : -Math.sin(phase) * strideAmp * 0.8;
        a.rig.rightArmPivot.rotation.z =
          anim.isScore && t > 0.82 && (a === wrTarget || a === rb)
            ? 2.7
            : Math.sin(phase) * strideAmp * 0.8;
      });

      defActors.forEach((a, idx) => {
        let px = a.startX;
        let pz = a.startZ;
        if (idx < 4) px = a.startX - anim.dir * Math.sin(t * Math.PI) * 2.2;
        else if (idx < 7) {
          const pursueX = anim.playType === 'RUSH' ? rb.rig.root.position.x : qb.rig.root.position.x + anim.dir * 4;
          px = THREE.MathUtils.lerp(a.startX, pursueX, t * 0.65);
          pz = THREE.MathUtils.lerp(a.startZ, rb.rig.root.position.z, t * 0.45);
        } else if (idx === 7) {
          px = THREE.MathUtils.lerp(a.startX, offActors[7].rig.root.position.x + anim.dir * 1.4, t * 0.9);
          pz = THREE.MathUtils.lerp(a.startZ, offActors[7].rig.root.position.z, t * 0.85);
        } else if (idx === 8) {
          px = THREE.MathUtils.lerp(a.startX, offActors[8].rig.root.position.x + anim.dir * 1.4, t * 0.9);
          pz = THREE.MathUtils.lerp(a.startZ, offActors[8].rig.root.position.z, t * 0.85);
        } else {
          px = a.startX + anim.dir * t * 6;
        }

        a.rig.root.position.set(px, 0, pz);
        a.rig.root.rotation.y = a.facing;
        const phase = elapsed * strideFreq + idx + 1.1;
        a.rig.leftLegPivot.rotation.z = Math.sin(phase) * strideAmp;
        a.rig.rightLegPivot.rotation.z = -Math.sin(phase) * strideAmp;
        a.rig.leftArmPivot.rotation.z = -Math.sin(phase) * strideAmp * 0.7;
        a.rig.rightArmPivot.rotation.z = Math.sin(phase) * strideAmp * 0.7;
      });

      // Animate Sideline Coaches in real time
      sidelineCoaches.forEach((sc, idx) => {
        const paceTargetX = THREE.MathUtils.clamp(anim.losX * 0.65 + sc.offsetX, -42, 42);
        const paceSway = Math.sin(elapsed * 1.4 + idx * 1.7) * 1.1;
        sc.rig.root.position.x = THREE.MathUtils.damp(sc.rig.root.position.x, paceTargetX + paceSway, 2.5, dt);
        sc.rig.headGroup.rotation.y = Math.sin(elapsed * 1.8 + idx) * 0.25;

        const celebrate = anim.isScore || anim.isTurnover;
        sc.rig.leftArmPivot.rotation.z = celebrate
          ? 2.2 + Math.sin(elapsed * 10) * 0.35
          : -0.25 + Math.sin(elapsed * 3.2 + idx) * 0.2;
        sc.rig.rightArmPivot.rotation.z = celebrate
          ? 2.1 + Math.cos(elapsed * 10) * 0.35
          : 0.45 + Math.cos(elapsed * 2.6 + idx) * 0.12;
      });

      // Football physics
      if (anim.playType === 'PASS' || anim.playType === 'TD' || anim.playType === 'TURNOVER') {
        if (t < 0.35) {
          football.position.set(qb.rig.root.position.x + anim.dir * 0.4, 1.45, qb.rig.root.position.z);
        } else if (t < 0.88) {
          const airT = (t - 0.35) / 0.53;
          const sx = qb.rig.root.position.x;
          const sz = qb.rig.root.position.z;
          const ex = wrTarget.rig.root.position.x;
          const ez = wrTarget.rig.root.position.z;
          const bx = THREE.MathUtils.lerp(sx, ex, airT);
          const bz = THREE.MathUtils.lerp(sz, ez, airT);
          const arcY = 1.6 + Math.sin(airT * Math.PI) * Math.min(11, 3.2 + Math.abs(ex - sx) * 0.18);
          football.position.set(bx, arcY, bz);
          football.rotation.x += dt * 18;
        } else {
          football.position.set(wrTarget.rig.root.position.x, 1.35, wrTarget.rig.root.position.z);
        }
      } else if (anim.playType === 'FG' || anim.playType === 'PUNT' || anim.playType === 'KICKOFF') {
        const sx = anim.losX - anim.dir * 6;
        const ex = anim.dir === 1 ? 62 : -62;
        const bx = THREE.MathUtils.lerp(sx, ex, t);
        const arcY = 0.5 + Math.sin(t * Math.PI) * 14;
        football.position.set(bx, arcY, 0);
        football.rotation.z += dt * 14;
      } else {
        football.position.set(rb.rig.root.position.x + anim.dir * 0.3, 1.25, rb.rig.root.position.z);
      }

      if (!userOrbitingRef.current) {
        const focusX = THREE.MathUtils.clamp(football.position.x * 0.65 + anim.losX * 0.35, -45, 45);
        const preset = presetRef.current;
        if (preset === 'broadcast') {
          _targetCamPos.set(focusX - anim.dir * 6, 26, 44);
          _targetLookAt.set(focusX, 0.5, 0);
        } else if (preset === 'all22') {
          _targetCamPos.set(focusX, 46, 22);
          _targetLookAt.set(focusX, 0, 0);
        } else if (preset === 'qb') {
          _targetCamPos.set(anim.losX - anim.dir * 18, 9.5, 0);
          _targetLookAt.set(anim.losX + anim.dir * 18, 1.5, 0);
        } else {
          _targetCamPos.set(anim.losX * 0.65 - 7, 5.2, -34);
          _targetLookAt.set(anim.losX * 0.8, 1.5, -6);
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 4.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 5, dt);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObs?.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      resizeObs?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      envTex.dispose();
      disposeObject3DHierarchy(scene, sharedGeomSet);
      pool.dispose();
      proxyBoxGeo.dispose();
      proxyMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [homeTeam, awayTeam, homeOffPlayers, homeDefPlayers, awayOffPlayers, awayDefPlayers, userPlayerId]);

  const inspectedBoxStats =
    inspected?.kind === 'player' ? liveGame.boxScore[inspected.player.id] : undefined;

  return (
    <div className="relative w-full h-[320px] sm:h-[400px] lg:h-[450px] rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950">
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/90 text-slate-200 text-sm">
          Restoring 3D Stadium Context...
        </div>
      )}

      {/* Top-Left Static Spec Label */}
      <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-slate-700/80 text-xs font-mono-data text-slate-200 pointer-events-none">
        22 Live Starters · 6 Sideline Coaches · Click Any Actor to Inspect
      </div>

      {/* Interactive Raycasted Player / Coach Inspector Overlay */}
      {inspected && (
        <div className="absolute top-12 left-3 z-20 max-w-xs rounded-xl bg-slate-950/95 border border-emerald-500/60 p-3.5 text-slate-100 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              {inspected.kind === 'player' ? (
                <>
                  <div className="text-xs text-emerald-400 font-mono-data">
                    {inspected.teamAbbr} · #{inspected.player.jerseyNumber} {inspected.player.position} · {inspected.player.ovr} OVR
                  </div>
                  <div className="text-sm font-bold mt-0.5">{inspected.player.name}</div>
                  <div className="text-[11px] text-slate-300 font-mono-data mt-1">
                    {inspectedBoxStats
                      ? [
                          inspectedBoxStats.passYards ? `${inspectedBoxStats.passYards} PYD` : null,
                          inspectedBoxStats.rushYards ? `${inspectedBoxStats.rushYards} RYD` : null,
                          inspectedBoxStats.recYards ? `${inspectedBoxStats.recYards} REC` : null,
                          inspectedBoxStats.tackles ? `${inspectedBoxStats.tackles} TKL` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'On Field'
                      : `Morale ${inspected.player.morale}% · Age ${inspected.player.age}`}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs text-amber-400 font-mono-data">
                    {inspected.teamAbbr} {inspected.coach.role} · {inspected.coach.rating} Rating
                  </div>
                  <div className="text-sm font-bold mt-0.5">{inspected.coach.name}</div>
                  <div className="text-[11px] text-slate-300 mt-1">
                    {inspected.coach.specialty} · {inspected.coach.trust}% Trust
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInspected(null)}
              aria-label="Close actor details"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Camera Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 max-w-[94%]">
        <button
          type="button"
          onClick={() => setHudOpen((v) => !v)}
          className="px-3 py-1 rounded-md bg-slate-950/90 border border-slate-700 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          {hudOpen ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          {hudOpen ? 'Hide Cameras' : 'Cameras'}
        </button>

        {hudOpen && (
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/90 border border-slate-700/90 overflow-x-auto max-w-full">
            <Camera className="w-3.5 h-3.5 text-emerald-400 ml-2 mr-1 shrink-0" />
            {(
              [
                ['broadcast', 'Broadcast'],
                ['all22', 'All-22'],
                ['qb', 'QB Pocket'],
                ['sideline', 'Coach Sideline'],
              ] as [CameraPreset, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  userOrbitingRef.current = false;
                  setCameraPreset(id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  cameraPreset === id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
