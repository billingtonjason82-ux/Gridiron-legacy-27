import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createFootballGroup,
  createPlayerRig,
  detectSoftwareWebGL,
  disposeObject3DHierarchy,
  PlayerRig,
} from '../three/footballAssets';
import { PlayerAppearance } from '../types/game';

interface Player3DViewerProps {
  appearance: PlayerAppearance;
  jerseyNumber: number;
  primaryColor?: string;
  secondaryColor?: string;
  showHelmet?: boolean;
  heightClass?: string;
}

export const Player3DViewer: React.FC<Player3DViewerProps> = ({
  appearance,
  jerseyNumber,
  primaryColor = '#065F46',
  secondaryColor = '#D97706',
  showHelmet = true,
  heightClass = 'h-56',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rimRingMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const activeRigRef = useRef<PlayerRig | null>(null);

  // Initialize WebGLRenderer, studio lights, PMREM RoomEnvironment, and pedestal ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(200, container.clientWidth);
    const height = Math.max(180, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.045);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(1.85, 1.55, 2.7);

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

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x064e3b, 0.7);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1e0, 2.0);
    key.position.set(3, 5, 4);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(512, 512);
      key.shadow.bias = -0.0005;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-3, 3, -3);
    scene.add(rim);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 5.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.target.set(0, 1.05, 0);

    const pedestalGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.14, 32);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.85,
      metalness: 0.05,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.07;
    pedestal.receiveShadow = true;

    const rimRingGeo = new THREE.TorusGeometry(1.18, 0.035, 12, 48);
    const rimRingMat = new THREE.MeshStandardMaterial({
      color: secondaryColor,
      roughness: 0.25,
      metalness: 0.7,
    });
    rimRingMatRef.current = rimRingMat;
    const rimRing = new THREE.Mesh(rimRingGeo, rimRingMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.01;
    scene.add(pedestal, rimRing);

    if (!isSoftwareGl) renderer.compile(scene, camera);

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
      const t = clock.getElapsedTime();
      const rig = activeRigRef.current;
      if (rig) {
        rig.torsoGroup.position.y = 0.85 + Math.sin(t * 2.4) * 0.018;
        rig.leftArmPivot.rotation.z = -0.15 + Math.sin(t * 2.4) * 0.06;
        rig.rightArmPivot.rotation.z = 0.35 + Math.cos(t * 2.4) * 0.05;
        rig.headGroup.rotation.y = Math.sin(t * 1.1) * 0.14;
        rig.root.rotation.y = -Math.PI / 2 + Math.sin(t * 0.45) * 0.35;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObs?.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObs?.disconnect();
      controls.dispose();
      envTex.dispose();
      if (activeRigRef.current) {
        disposeObject3DHierarchy(activeRigRef.current.root);
        activeRigRef.current = null;
      }
      disposeObject3DHierarchy(scene);
      sceneRef.current = null;
      rimRingMatRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Swap only the player rig cleanly on appearance / jersey / team changes (zero WebGL context churn)
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (rimRingMatRef.current) {
      rimRingMatRef.current.color.set(secondaryColor);
    }

    if (activeRigRef.current) {
      scene.remove(activeRigRef.current.root);
      disposeObject3DHierarchy(activeRigRef.current.root);
      activeRigRef.current = null;
    }

    const rig = createPlayerRig({
      jerseyColor: primaryColor,
      trimColor: secondaryColor,
      jerseyNumber,
      appearance,
      showHelmet,
      scale: 1,
    });
    rig.root.rotation.y = -Math.PI / 2;

    const ball = createFootballGroup(0.62);
    ball.position.set(0.14, -0.5, 0.04);
    ball.rotation.set(0.2, 0.4, 0.2);
    rig.rightArmPivot.add(ball);

    scene.add(rig.root);
    activeRigRef.current = rig;
  }, [appearance, jerseyNumber, primaryColor, secondaryColor, showHelmet]);

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950`}>
      <div ref={mountRef} className="w-full h-full" />
      <span className="absolute bottom-2 right-2.5 text-[10px] font-mono-data text-slate-400 pointer-events-none">
        3D Preview · Drag to Rotate
      </span>
    </div>
  );
};
