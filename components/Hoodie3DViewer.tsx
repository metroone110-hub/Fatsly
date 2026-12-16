'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertCircle,
  Loader2,
  Move3d,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Hoodie3DViewerProps {
  modelUrl: string;
  alt?: string;
  locale?: 'fr' | 'en';
  className?: string;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');
    if (!gl) return true;
    const debugInfo = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return false;
    const renderer = String(
      (gl as WebGLRenderingContext).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ''
    );
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(10, 10, 10, 0.22)');
  grad.addColorStop(0.55, 'rgba(10, 10, 10, 0.08)');
  grad.addColorStop(1, 'rgba(10, 10, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function disposeMaterial(material: THREE.Material) {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const key of Object.keys(matRecord)) {
    const val = matRecord[key];
    if (val && typeof val === 'object' && 'isTexture' in val && (val as THREE.Texture).isTexture) {
      (val as THREE.Texture).dispose();
    }
  }
  material.dispose();
}

export function Hoodie3DViewer({
  modelUrl,
  alt = 'Modèle 3D interactif FATSLY',
  locale = 'fr',
  className,
}: Hoodie3DViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const autoRotateRef = useRef(false);
  const tweenRef = useRef<{
    active: boolean;
    startTime: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null>(null);
  const isBackSideRef = useRef(false);
  const requestRenderRef = useRef<() => void>(() => {});

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [progress, setProgress] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !modelUrl) return;

    let isDisposed = false;
    let rafId = 0;
    let needsRender = true;
    const isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => {
        if (!isDisposed) setStatus('error');
      });
      return;
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-label', alt);

    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf7f7f7);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(0, 0.14, 3.65);
    cameraRef.current = camera;

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe4e4e7, 0.8);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.0);
    keyLight.position.set(2.8, 3.6, 3.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef4ff, 1.0);
    fillLight.position.set(-3.2, 1.4, 2.6);
    scene.add(fillLight);

    const rimBackLight = new THREE.DirectionalLight(0xffffff, 1.45);
    rimBackLight.position.set(-1.5, 2.8, -4.0);
    scene.add(rimBackLight);

    const shadowTexture = createContactShadowTexture();
    let shadowMesh: THREE.Mesh | null = null;
    if (shadowTexture) {
      const shadowGeo = new THREE.PlaneGeometry(2.3, 2.3);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      });
      shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.set(0, -1.25, 0);
      scene.add(shadowMesh);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.075;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.75;
    controls.minDistance = 2.0;
    controls.maxDistance = 5.8;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.78;
    controls.target.set(0, 0, 0);
    controls.autoRotateSpeed = 1.8;
    controlsRef.current = controls;

    const triggerRender = () => {
      needsRender = true;
    };
    requestRenderRef.current = triggerRender;

    const onControlChange = () => {
      needsRender = true;
    };
    const onControlStart = () => {
      tweenRef.current = null;
      if (autoRotateRef.current) {
        autoRotateRef.current = false;
        controls.autoRotate = false;
        setAutoRotate(false);
      }
    };
    controls.addEventListener('change', onControlChange);
    controls.addEventListener('start', onControlStart);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setCrossOrigin('anonymous');

    let loadedRoot: THREE.Object3D | null = null;

    gltfLoader.load(
      modelUrl,
      (gltf) => {
        if (isDisposed) return;

        const root = gltf.scene;
        loadedRoot = root;

        const rawBox = new THREE.Box3().setFromObject(root);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const rawCenter = rawBox.getCenter(new THREE.Vector3());
        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
        const normalizeScale = 2.35 / maxDim;

        root.scale.setScalar(normalizeScale);
        root.position.set(
          -rawCenter.x * normalizeScale,
          -rawCenter.y * normalizeScale,
          -rawCenter.z * normalizeScale
        );

        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.frustumCulled = false;
          }
        });

        scene.add(root);

        const fittedBox = new THREE.Box3().setFromObject(root);
        if (shadowMesh) {
          shadowMesh.position.y = fittedBox.min.y - 0.04;
        }

        camera.position.set(0, 0.12, 3.65);
        controls.target.set(0, 0, 0);
        controls.update();

        needsRender = true;
        setProgress(100);
        setStatus('ready');
      },
      (evt) => {
        if (isDisposed) return;
        if (evt.total > 0) {
          setProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      () => {
        if (isDisposed) return;
        setStatus('error');
      }
    );

    const resizeObserver = new ResizeObserver((entries) => {
      if (isDisposed) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        needsRender = true;
      }
    });
    resizeObserver.observe(container);

    const animate = () => {
      if (isDisposed) return;
      rafId = window.requestAnimationFrame(animate);

      const tween = tweenRef.current;
      if (tween && tween.active) {
        const elapsed = performance.now() - tween.startTime;
        const t = Math.min(1, elapsed / tween.duration);
        const eased = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(tween.fromPos, tween.toPos, eased);
        controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
        needsRender = true;
        if (t >= 1) {
          tween.active = false;
          tweenRef.current = null;
        }
      }

      controls.autoRotate = autoRotateRef.current && !isSoftwareGl;
      if (controls.enableDamping || controls.autoRotate) {
        const moved = controls.update();
        if (moved || controls.autoRotate) {
          needsRender = true;
        }
      }

      if (needsRender) {
        renderer.render(scene, camera);
        needsRender = false;
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      dracoLoader.dispose();

      if (loadedRoot) {
        loadedRoot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach(disposeMaterial);
            } else if (mesh.material) {
              disposeMaterial(mesh.material);
            }
          }
        });
      }

      if (shadowMesh) {
        shadowMesh.geometry.dispose();
        (shadowMesh.material as THREE.Material).dispose();
      }
      shadowTexture?.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      controlsRef.current = null;
      cameraRef.current = null;
    };
  }, [modelUrl, alt]);

  const animateCameraTo = useCallback((toPos: THREE.Vector3, toTarget: THREE.Vector3) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    tweenRef.current = {
      active: true,
      startTime: performance.now(),
      duration: 480,
      fromPos: camera.position.clone(),
      toPos,
      fromTarget: controls.target.clone(),
      toTarget,
    };
    requestRenderRef.current();
  }, []);

  const handleToggleSide = () => {
    const camera = cameraRef.current;
    const dist = camera ? Math.max(2.3, Math.min(5.2, camera.position.length())) : 3.65;
    const nextBack = !isBackSideRef.current;
    isBackSideRef.current = nextBack;
    setViewSide(nextBack ? 'back' : 'front');
    if (autoRotateRef.current) {
      autoRotateRef.current = false;
      setAutoRotate(false);
    }
    animateCameraTo(
      new THREE.Vector3(0, 0.12, nextBack ? -dist : dist),
      new THREE.Vector3(0, 0, 0)
    );
  };

  const handleReset = () => {
    isBackSideRef.current = false;
    setViewSide('front');
    animateCameraTo(new THREE.Vector3(0, 0.12, 3.65), new THREE.Vector3(0, 0, 0));
  };

  const handleToggleAutoRotate = () => {
    const next = !autoRotateRef.current;
    autoRotateRef.current = next;
    setAutoRotate(next);
    if (controlsRef.current) {
      controlsRef.current.autoRotate = next;
    }
    requestRenderRef.current();
  };

  return (
    <div
      className={cn(
        'relative w-full h-full bg-[#F7F7F7] select-none overflow-hidden',
        className
      )}
    >
      <div
        ref={mountRef}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      <div className="pointer-events-none absolute top-3.5 right-3.5 z-10 inline-flex items-center gap-1.5 bg-white border border-neutral-200 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0A0A0A]">
        <Move3d className="h-3.5 w-3.5" />
        <span>{locale === 'fr' ? 'Glisser 360°' : 'Drag 360°'}</span>
      </div>

      {status === 'loading' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F7F7F7] gap-3 px-6 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#0A0A0A]" />
          <p className="text-xs font-bold uppercase tracking-widest text-[#0A0A0A]">
            {locale === 'fr' ? 'Chargement 3D' : 'Loading 3D'}
            {progress > 0 ? ` · ${progress}%` : ''}
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F7F7F7] gap-2 px-6 text-center">
          <AlertCircle className="h-6 w-6 text-[#E10600]" />
          <p className="text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
            {locale === 'fr'
              ? 'Impossible de charger la vue 3D sur cet appareil.'
              : 'Unable to load 3D view on this device.'}
          </p>
        </div>
      )}

      {status === 'ready' && (
        <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-white border border-neutral-200 p-1 shadow-sm">
          <button
            type="button"
            onClick={handleToggleSide}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>
              {viewSide === 'front'
                ? locale === 'fr'
                  ? 'Voir le dos'
                  : 'View Back'
                : locale === 'fr'
                  ? 'Voir la face'
                  : 'View Front'}
            </span>
          </button>

          <div className="w-px h-5 bg-neutral-200" />

          <button
            type="button"
            onClick={handleToggleAutoRotate}
            aria-label={autoRotate ? 'Pause rotation' : 'Auto-rotation'}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap',
              autoRotate
                ? 'bg-[#0A0A0A] text-white'
                : 'text-[#0A0A0A] hover:bg-neutral-100'
            )}
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>360°</span>
          </button>

          <div className="w-px h-5 bg-neutral-200" />

          <button
            type="button"
            onClick={handleReset}
            aria-label={locale === 'fr' ? 'Recentrer' : 'Reset camera'}
            className="inline-flex items-center justify-center p-1.5 text-[#0A0A0A] hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
