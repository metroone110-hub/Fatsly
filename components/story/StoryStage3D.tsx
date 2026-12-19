'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HOODIE_3D_MODEL_URL } from '@/lib/catalog-data';
import type { ZodiacSign } from '@/lib/types';
import { STORY_COLORWAYS, sampleStoryPose, type StoryColorway } from './story-config';

export interface StoryStageState {
  progress: number;
  scrollVelocity: number;
  activeColorway: StoryColorway;
  activeSign: ZodiacSign;
  reducedMotion: boolean;
}

interface StoryStage3DProps {
  stateRef: React.MutableRefObject<StoryStageState>;
  onLoadProgress: (percent: number) => void;
  onReady: () => void;
  fallbackColorway: StoryColorway;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createContactGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.46)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function drawInteriorCrestCanvas(
  canvas: HTMLCanvasElement,
  sign: ZodiacSign,
  accentHex: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Deep woven jacquard lining background
  ctx.fillStyle = '#0D0D10';
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal twill weave
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  for (let i = -h; i < w + h; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.stroke();
  }

  // Outer woven frame
  ctx.strokeStyle = accentHex === '#0A0A0A' ? 'rgba(255,255,255,0.35)' : accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 36, w - 56, h - 72);

  // Inner subtle hairline
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 50, w - 84, h - 100);

  // FATSLY top mark
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 32px Inter, system-ui, sans-serif';
  ctx.fillText('FATSLY STUDIO', w / 2, 118);

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.fillText(`COLLECTION ZODIAQUE · ${sign.number} / 12`, w / 2, 158);

  // Large zodiac symbol
  ctx.fillStyle = accentHex === '#0A0A0A' ? '#FFFFFF' : accentHex;
  ctx.font = '700 180px Georgia, serif';
  ctx.fillText(sign.symbol, w / 2, h / 2 - 20);

  // Sign name uppercase
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px Inter, system-ui, sans-serif';
  ctx.fillText(sign.nameFr.toUpperCase(), w / 2, h / 2 + 125);

  // Motto
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 22px Inter, system-ui, sans-serif';
  ctx.fillText(sign.mottoFr.toUpperCase(), w / 2, h / 2 + 180);

  // Bottom woven care label specs
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '700 17px Inter, system-ui, sans-serif';
  ctx.fillText('460 GSM COTTON · ABIDJAN', w / 2, h - 98);
}

// Module-level reusable math helpers (zero GC inside render loop)
const _targetColor = new THREE.Color();
const _targetEmissive = new THREE.Color();
const _targetBg = new THREE.Color();
const _targetAccent = new THREE.Color();
const _targetParticleColor = new THREE.Color();
const _neutralWhite = new THREE.Color('#ffffff');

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

export function StoryStage3D({
  stateRef,
  onLoadProgress,
  onReady,
  fallbackColorway,
}: StoryStage3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const onLoadProgressRef = useRef(onLoadProgress);
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onLoadProgressRef.current = onLoadProgress;
    onReadyRef.current = onReady;
  }, [onLoadProgress, onReady]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isDisposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGL();
    const initialW = Math.max(window.innerWidth, 320);
    const initialH = Math.max(window.innerHeight, 480);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => {
        if (!isDisposed) {
          setFallbackMode(true);
          onReadyRef.current();
        }
      });
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialW, initialH, false);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio environment reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(34, initialW / initialH, 0.1, 40);
    camera.position.set(0, 0.08, 4.15);

    // Balanced warm/cool 3-point studio rig + dynamic zodiac rim light
    const hemiLight = new THREE.HemisphereLight(0xf6f8ff, 0x201d1b, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(3.2, 4.2, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce8ff, 1.05);
    fillLight.position.set(-3.4, 1.6, 2.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe10600, 1.85);
    rimLight.position.set(-1.6, 2.2, -3.6);
    scene.add(rimLight);

    const coreAccentLight = new THREE.PointLight(0xe10600, 0, 3.2, 1.8);
    coreAccentLight.position.set(0, 0.1, 0.45);
    scene.add(coreAccentLight);

    // Hero pivot group (scroll + mouse/gyro tilt)
    const stagePivot = new THREE.Group();
    scene.add(stagePivot);

    // Contact shadow plane beneath the hoodie
    const shadowTexture = createContactGlowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture || undefined,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.35, 0);
    stagePivot.add(shadowMesh);

    // Composite 3D Zipper Hardware Group (moves along front center seam on unzip)
    const zipAssembly = new THREE.Group();
    stagePivot.add(zipAssembly);

    const brushedSteelMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8dbe0,
      metalness: 0.94,
      roughness: 0.18,
      anisotropy: 0.75,
      clearcoat: 0.6,
    });

    // Metallic zipper track rail (left/right teeth halves split when opening)
    const teethGeo = new THREE.BoxGeometry(0.016, 0.022, 0.02);
    const teethCount = 26;
    const leftTeeth = new THREE.InstancedMesh(teethGeo, brushedSteelMat, teethCount);
    const rightTeeth = new THREE.InstancedMesh(teethGeo, brushedSteelMat, teethCount);
    leftTeeth.frustumCulled = false;
    rightTeeth.frustumCulled = false;
    zipAssembly.add(leftTeeth, rightTeeth);

    // Zipper slider body + pull tab
    const sliderGroup = new THREE.Group();
    const sliderBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.078, 0.042), brushedSteelMat);
    const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.014), brushedSteelMat);
    pullTab.position.set(0, -0.088, 0.022);
    pullTab.rotation.x = 0.18;
    const pullRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.0045, 10, 20),
      brushedSteelMat
    );
    pullRing.position.set(0, -0.028, 0.024);
    sliderGroup.add(sliderBody, pullTab, pullRing);
    zipAssembly.add(sliderGroup);
    zipAssembly.visible = false;

    // Interior woven zodiac crest plaque revealed when zip opens
    const crestCanvas = document.createElement('canvas');
    crestCanvas.width = 512;
    crestCanvas.height = 640;
    let lastCrestKey = '';
    const crestTexture = new THREE.CanvasTexture(crestCanvas);
    crestTexture.colorSpace = THREE.SRGBColorSpace;
    crestTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const initialSign = stateRef.current.activeSign;
    drawInteriorCrestCanvas(crestCanvas, initialSign, initialSign.accentColor);
    lastCrestKey = `${initialSign.slug}-${initialSign.accentColor}`;
    crestTexture.needsUpdate = true;

    const crestMat = new THREE.MeshStandardMaterial({
      map: crestTexture,
      roughness: 0.72,
      metalness: 0.06,
      emissive: new THREE.Color('#18181c'),
      emissiveMap: crestTexture,
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const crestMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.85), crestMat);
    crestMesh.position.set(0, 0.04, 0.08);
    crestMesh.renderOrder = 2;
    crestMesh.visible = false;
    stagePivot.add(crestMesh);

    // Interactive Starfield / Particles
    const particleCount = isSoftwareGl ? 220 : 420;
    const particlePositions = new Float32Array(particleCount * 3);
    const particleBase = new Float32Array(particleCount * 3);
    const particleDepth = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const spreadX = 11.5;
      const spreadY = 7.5;
      const spreadZ = 8.0;
      const x = (Math.random() - 0.5) * spreadX;
      const y = (Math.random() - 0.5) * spreadY;
      const z = (Math.random() - 0.5) * spreadZ - 1.2;
      particlePositions[i3] = x;
      particlePositions[i3 + 1] = y;
      particlePositions[i3 + 2] = z;
      particleBase[i3] = x;
      particleBase[i3 + 1] = y;
      particleBase[i3 + 2] = z;
      particleDepth[i] = 0.4 + Math.random() * 1.1;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleTex = createParticleTexture();
    const particleMat = new THREE.PointsMaterial({
      map: particleTex || undefined,
      color: new THREE.Color('#ffffff'),
      size: 0.075,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Dynamic garment material refs for colorway tinting + GLSL zip opening shader
    const garmentMaterials: THREE.MeshStandardMaterial[] = [];
    const zipUniforms = {
      uZipOpen: { value: 0 },
      uMinY: { value: -0.95 },
      uMaxY: { value: 0.68 },
      uFrontZ: { value: 0.14 },
    };

    const dummyMatrix = new THREE.Object3D();
    const updateZipHardware = (zipOpen: number) => {
      const visible = zipOpen > 0.02;
      zipAssembly.visible = visible;
      crestMesh.visible = zipOpen > 0.06;

      if (!visible) {
        crestMat.opacity = 0;
        return;
      }

      const topY = 0.46;
      const bottomY = -0.86;
      const sliderY = topY - zipOpen * (topY - bottomY);
      const frontZ = 0.34;

      sliderGroup.position.set(0, sliderY, frontZ + 0.03);
      sliderGroup.rotation.z = Math.sin(zipOpen * Math.PI * 3) * 0.04;

      for (let i = 0; i < teethCount; i++) {
        const t = i / (teethCount - 1);
        const ty = bottomY + t * (topY - bottomY);
        const openAmt = Math.max(0, (ty - sliderY) / (topY - sliderY + 0.001));
        const splitX = openAmt > 0 ? Math.pow(openAmt, 0.85) * 0.36 * zipOpen : 0;
        const zPull = frontZ + openAmt * 0.04 * zipOpen;

        dummyMatrix.position.set(-0.013 - splitX, ty, zPull);
        dummyMatrix.rotation.set(0, 0, openAmt * 0.18 * zipOpen);
        dummyMatrix.updateMatrix();
        leftTeeth.setMatrixAt(i, dummyMatrix.matrix);

        dummyMatrix.position.set(0.013 + splitX, ty, zPull);
        dummyMatrix.rotation.set(0, 0, -openAmt * 0.18 * zipOpen);
        dummyMatrix.updateMatrix();
        rightTeeth.setMatrixAt(i, dummyMatrix.matrix);
      }
      leftTeeth.instanceMatrix.needsUpdate = true;
      rightTeeth.instanceMatrix.needsUpdate = true;

      crestMesh.position.set(0, 0.02, 0.12 + zipOpen * 0.18);
      crestMat.opacity = Math.min(1, Math.max(0, (zipOpen - 0.08) / 0.55));
    };

    // Load Draco-ready GLB model
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    dracoLoader.preload();

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setCrossOrigin('anonymous');

    let loadedRoot: THREE.Object3D | null = null;
    const initialGarmentTint = new THREE.Color(STORY_COLORWAYS[0].garmentTint);
    const initialGarmentEmissive = new THREE.Color(STORY_COLORWAYS[0].garmentEmissive);

    gltfLoader.load(
      HOODIE_3D_MODEL_URL,
      (gltf) => {
        if (isDisposed) return;

        const root = gltf.scene;
        loadedRoot = root;

        const rawBox = new THREE.Box3().setFromObject(root);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const rawCenter = rawBox.getCenter(new THREE.Vector3());
        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
        const normalizeScale = 2.45 / maxDim;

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
            mesh.castShadow = !isSoftwareGl;
            mesh.receiveShadow = !isSoftwareGl;

            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              if (m instanceof THREE.MeshStandardMaterial) {
                m.roughness = Math.max(0.58, m.roughness ?? 0.72);
                m.envMapIntensity = 0.85;
                m.color.copy(initialGarmentTint);
                m.emissive.copy(initialGarmentEmissive);
                m.emissiveIntensity = STORY_COLORWAYS[0].garmentEmissiveStrength;
                // Keep back-side visible inside the unzipped front seam
                m.side = THREE.DoubleSide;

                m.onBeforeCompile = (shader) => {
                  shader.uniforms.uZipOpen = zipUniforms.uZipOpen;
                  shader.uniforms.uMinY = zipUniforms.uMinY;
                  shader.uniforms.uMaxY = zipUniforms.uMaxY;
                  shader.uniforms.uFrontZ = zipUniforms.uFrontZ;

                  shader.vertexShader = shader.vertexShader
                    .replace(
                      '#include <common>',
                      `#include <common>
                       uniform float uZipOpen;
                       uniform float uMinY;
                       uniform float uMaxY;
                       uniform float uFrontZ;`
                    )
                    .replace(
                      '#include <begin_vertex>',
                      `#include <begin_vertex>
                       if (uZipOpen > 0.005) {
                         float frontMask = smoothstep(-0.02, 0.2, transformed.z);
                         float sliderY = mix(uMaxY, uMinY, uZipOpen);
                         float aboveZip = smoothstep(sliderY - 0.14, sliderY + 0.18, transformed.y);
                         float centerBand = exp(-abs(transformed.x) * 3.8);
                         float splitSign = transformed.x >= 0.0 ? 1.0 : -1.0;
                         float openForce = frontMask * aboveZip * uZipOpen;
                         transformed.x += splitSign * openForce * (0.28 + 0.14 * centerBand);
                         transformed.z += openForce * (0.06 + 0.08 * centerBand);
                       }`
                    );
                };
                m.customProgramCacheKey = () => 'fatsly-hoodie-zip-v1';
                garmentMaterials.push(m);
              }
            });
          }
        });

        // Compute normalized local bounds for accurate shader zipper height
        const fittedBox = new THREE.Box3().setFromObject(root);
        zipUniforms.uMinY.value = fittedBox.min.y * 0.72;
        zipUniforms.uMaxY.value = fittedBox.max.y * 0.62;
        shadowMesh.position.y = fittedBox.min.y - 0.06;

        stagePivot.add(root);

        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }

        onLoadProgressRef.current(100);
        onReadyRef.current();
      },
      (evt) => {
        if (isDisposed) return;
        if (evt.total > 0) {
          onLoadProgressRef.current(Math.min(98, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      () => {
        if (isDisposed) return;
        setFallbackMode(true);
        onLoadProgressRef.current(100);
        onReadyRef.current();
      }
    );

    // Mouse / Touch / Gyroscope tilt state
    let pointerX = 0;
    let pointerY = 0;
    let smoothPointerX = 0;
    let smoothPointerY = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (stateRef.current.reducedMotion) return;
      pointerX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerY = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (stateRef.current.reducedMotion) return;
      if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
        pointerX = THREE.MathUtils.clamp(e.gamma / 30, -1, 1);
        pointerY = THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });

    const onResize = () => {
      const w = Math.max(window.innerWidth, 320);
      const h = Math.max(window.innerHeight, 480);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    // Smooth state trackers
    let lastTime = performance.now();
    let elapsedSec = 0;
    let smoothProgress = stateRef.current.progress;
    let smoothX = 0;
    let smoothY = 0;
    let smoothZ = 0;
    let smoothRotY = 0;
    let smoothRotX = 0;
    let smoothScale = window.innerWidth < 768 ? 0.72 : 1.02;
    let smoothZip = 0;

    const currentTint = new THREE.Color(STORY_COLORWAYS[0].garmentTint);
    const currentEmissive = new THREE.Color(STORY_COLORWAYS[0].garmentEmissive);
    const currentRim = new THREE.Color(stateRef.current.activeSign.accentColor);
    const currentParticle = new THREE.Color(STORY_COLORWAYS[0].particleHex);
    _targetBg.set(STORY_COLORWAYS[0].stageBg);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (isDisposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedSec += dt;

      const st = stateRef.current;
      const isMobile = window.innerWidth < 768;

      smoothProgress = THREE.MathUtils.damp(smoothProgress, st.progress, 5.5, dt);
      smoothPointerX = THREE.MathUtils.damp(smoothPointerX, pointerX, 4.2, dt);
      smoothPointerY = THREE.MathUtils.damp(smoothPointerY, pointerY, 4.2, dt);

      const pose = sampleStoryPose(smoothProgress, elapsedSec, isMobile, st.reducedMotion);

      const dampLambda = st.reducedMotion ? 16 : 6.0;
      smoothX = THREE.MathUtils.damp(smoothX, pose.x, dampLambda, dt);
      smoothY = THREE.MathUtils.damp(smoothY, pose.y, dampLambda, dt);
      smoothZ = THREE.MathUtils.damp(smoothZ, pose.z, dampLambda, dt);
      smoothRotY = THREE.MathUtils.damp(
        smoothRotY,
        pose.rotY + smoothPointerX * 0.24,
        dampLambda,
        dt
      );
      smoothRotX = THREE.MathUtils.damp(
        smoothRotX,
        pose.rotX + smoothPointerY * 0.14,
        dampLambda,
        dt
      );
      smoothScale = THREE.MathUtils.damp(smoothScale, pose.scale, dampLambda, dt);
      smoothZip = THREE.MathUtils.damp(smoothZip, pose.zipOpen, 6.8, dt);

      stagePivot.position.set(smoothX, smoothY, smoothZ);
      stagePivot.rotation.set(smoothRotX, smoothRotY, 0);
      stagePivot.scale.setScalar(smoothScale);

      // Dynamic GLSL zipper split + 3D puller + inner woven zodiac crest
      zipUniforms.uZipOpen.value = smoothZip;
      updateZipHardware(smoothZip);

      // Redraw interior crest texture only when active sign changes
      const crestKey = `${st.activeSign.slug}-${st.activeSign.accentColor}`;
      if (crestKey !== lastCrestKey) {
        drawInteriorCrestCanvas(crestCanvas, st.activeSign, st.activeSign.accentColor);
        crestTexture.needsUpdate = true;
        lastCrestKey = crestKey;
      }

      // Smoothly transition colorway fabric & rim lighting
      const cw = st.activeColorway;
      _targetColor.set(cw.garmentTint);
      _targetEmissive.set(cw.garmentEmissive);
      _targetAccent.set(
        st.activeSign.accentColor === '#0A0A0A'
          ? cw.isLight
            ? '#18181c'
            : '#e8e8ee'
          : st.activeSign.accentColor
      );
      _targetParticleColor.set(cw.particleHex);

      currentTint.lerp(_targetColor, Math.min(1, dt * 4.5));
      currentEmissive.lerp(_targetEmissive, Math.min(1, dt * 4.5));
      currentRim.lerp(_targetAccent, Math.min(1, dt * 5.0));
      currentParticle.lerp(_targetParticleColor, Math.min(1, dt * 4.5));

      for (let i = 0; i < garmentMaterials.length; i++) {
        const gm = garmentMaterials[i];
        gm.color.copy(currentTint);
        gm.emissive.copy(currentEmissive);
        gm.emissiveIntensity = THREE.MathUtils.damp(
          gm.emissiveIntensity,
          cw.garmentEmissiveStrength,
          4.5,
          dt
        );
      }

      rimLight.color.copy(currentRim);
      rimLight.intensity = THREE.MathUtils.damp(
        rimLight.intensity,
        cw.isLight ? 0.9 : 2.1,
        4.5,
        dt
      );
      coreAccentLight.color.copy(currentRim);
      coreAccentLight.intensity = smoothZip * 2.4;

      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        cw.isLight ? 1.4 : 0.92,
        4.5,
        dt
      );
      shadowMat.opacity = THREE.MathUtils.damp(
        shadowMat.opacity,
        cw.isLight ? 0.24 : 0.56,
        4.5,
        dt
      );

      // Update starfield particles reacting to mouse + scroll progress
      particleMat.color.copy(currentParticle);
      particleMat.opacity = THREE.MathUtils.damp(
        particleMat.opacity,
        cw.isLight ? 0.36 : 0.68,
        4.5,
        dt
      );

      const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const scrollShift = smoothProgress * 3.8;
      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        const depth = particleDepth[i];
        const bx = particleBase[i3];
        const by = particleBase[i3 + 1];
        const bz = particleBase[i3 + 2];

        const wrappedY = ((((by + scrollShift * depth + 3.75) % 7.5) + 7.5) % 7.5) - 3.75;
        arr[i3] = bx - smoothPointerX * 0.42 * depth;
        arr[i3 + 1] = wrappedY + smoothPointerY * 0.28 * depth;
        arr[i3 + 2] = bz;
      }
      posAttr.needsUpdate = true;

      if (!st.reducedMotion) {
        particles.rotation.y = Math.sin(elapsedSec * 0.08) * 0.05;
      }

      // Blend white subtly into rim when accent is pure dark on dark bg
      if (st.activeSign.accentColor === '#0A0A0A' && !cw.isLight) {
        rimLight.color.lerp(_neutralWhite, 0.35);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('resize', onResize);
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

      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTexture?.dispose();
      teethGeo.dispose();
      brushedSteelMat.dispose();
      crestMesh.geometry.dispose();
      crestMat.dispose();
      crestTexture.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      particleTex?.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [stateRef]);

  return (
    <>
      <div
        ref={mountRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5]"
      />
      {fallbackMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[5] flex items-center justify-center p-10"
        >
          <div className="relative w-64 h-80 sm:w-80 sm:h-96">
            <Image
              src={fallbackColorway.fallbackImage}
              alt="FATSLY Capuche Zippée"
              fill
              priority
              sizes="(max-width: 768px) 256px, 320px"
              referrerPolicy="no-referrer"
              className="object-contain drop-shadow-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
}
