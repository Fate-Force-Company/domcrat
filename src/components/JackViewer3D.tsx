/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertTriangle,
  Minus,
  Move3D,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
} from 'lucide-react';
import {
  MODEL_FILENAME,
  VIEWER_ZOOM_DEFAULT,
  VIEWER_ZOOM_MAX,
  VIEWER_ZOOM_MIN,
  VIEWER_ZOOM_STEP,
  clampViewerZoomPercent,
  computeModelFit,
  fetchArrayBufferWithFallback,
  zoomPercentToDistance,
} from '../utils/assets';

type ViewerStatus = 'loading' | 'ready' | 'error';

const DESKTOP_CAMERA_POS = new THREE.Vector3(3.45, 2.2, 4.25);
const DESKTOP_TARGET_POS = new THREE.Vector3(0, 1.15, 0);

// Reusable scratch vector outside render loop (zero GC allocation per frame)
const _camOffset = new THREE.Vector3();

function getResponsiveView(aspect: number) {
  if (aspect < 0.85) {
    const cameraPos = new THREE.Vector3(4.35, 2.55, 5.25);
    const targetPos = new THREE.Vector3(0, 0.92, 0);
    return {
      cameraPos,
      targetPos,
      baseDistance: cameraPos.distanceTo(targetPos),
    };
  }
  const cameraPos = DESKTOP_CAMERA_POS.clone();
  const targetPos = DESKTOP_TARGET_POS.clone();
  return {
    cameraPos,
    targetPos,
    baseDistance: cameraPos.distanceTo(targetPos),
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Builds a high-contrast industrial studio PMREM environment map with dark
 * negative-fill walls and 4 crisp rectangular studio softboxes for authentic
 * specular reflections across cylindrical red metallic paint and black steel.
 */
function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x16181d);

  const disposables: Array<{ dispose: () => void }> = [];

  // Dark studio negative-fill enclosure for rich crimson contrast on curved metal
  const roomGeo = new THREE.BoxGeometry(26, 18, 26);
  const roomMat = new THREE.MeshBasicMaterial({
    color: 0x1b1e24,
    side: THREE.BackSide,
  });
  const room = new THREE.Mesh(roomGeo, roomMat);
  room.position.y = 4;
  envScene.add(room);
  disposables.push(roomGeo, roomMat);

  // Neutral-light studio floor bounce for natural under-reflections
  const floorGeo = new THREE.PlaneGeometry(24, 24);
  const floorMat = new THREE.MeshBasicMaterial({
    color: 0xd0d5de,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4.5;
  envScene.add(floor);
  disposables.push(floorGeo, floorMat);

  const addSoftbox = (
    width: number,
    height: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    rgb: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // 1. Overhead primary softbox
  addSoftbox(11, 7, [0, 8.2, 0.8], [0, 0, 0], [3.1, 3.05, 2.95]);
  // 2. Left tall vertical key strip softbox (creates crisp studio highlight along cylinder)
  addSoftbox(4.2, 10.5, [-8.2, 3.2, 4.2], [0, 1.2, 0], [4.2, 4.05, 3.85]);
  // 3. Right secondary cool fill strip
  addSoftbox(3.4, 8.5, [8.4, 2.8, 2.8], [0, 1.2, 0], [2.3, 2.45, 2.75]);
  // 4. Back rim softbox for strong metallic silhouette separation
  addSoftbox(8.5, 4.5, [-2.5, 4.8, -8.5], [0, 1.2, 0], [3.0, 3.3, 3.8]);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileCubemapShader();
  const envRT = pmremGenerator.fromScene(envScene, 0.035);
  pmremGenerator.dispose();

  for (const item of disposables) {
    item.dispose();
  }

  return envRT;
}

/**
 * Creates a soft procedural radial contact shadow texture placed directly
 * beneath the jack's base platform to ground it visually with weight.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(17, 19, 24, 0.44)');
    grad.addColorStop(0.38, 'rgba(17, 19, 24, 0.24)');
    grad.addColorStop(0.72, 'rgba(17, 19, 24, 0.08)');
    grad.addColorStop(1, 'rgba(17, 19, 24, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Fixes Blender GLB backface/transparency artifacts (DoubleSide + opaque flags)
 * and upgrades red metallic enamel to MeshPhysicalMaterial with clearcoat while
 * preserving the Stayer Red Force label texture and matte black metal parts.
 */
function upgradeMaterial(origMat: THREE.Material): THREE.Material {
  if (origMat instanceof THREE.MeshStandardMaterial) {
    const hasTexture = Boolean(origMat.map);
    const c = origMat.color;
    const isRedMetal = !hasTexture && c.r > 0.35 && c.r > c.g * 2 && c.r > c.b * 2;
    const isDarkPart = !hasTexture && c.r < 0.12 && c.g < 0.12 && c.b < 0.12;

    if (isRedMetal) {
      const physical = new THREE.MeshPhysicalMaterial({
        name: origMat.name,
        color: origMat.color.clone(),
        map: origMat.map,
        normalMap: origMat.normalMap,
        roughnessMap: origMat.roughnessMap,
        metalnessMap: origMat.metalnessMap,
        aoMap: origMat.aoMap,
        emissive: origMat.emissive.clone(),
        emissiveIntensity: origMat.emissiveIntensity,
        metalness: Math.min(origMat.metalness, 0.9),
        roughness: 0.28,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.25,
        side: THREE.DoubleSide,
        transparent: false,
        opacity: 1,
        depthWrite: true,
        depthTest: true,
        alphaTest: 0,
      });
      physical.needsUpdate = true;
      origMat.dispose();
      return physical;
    }

    // Preserve texture (Stayer Red Force label) or matte black hardware
    origMat.side = THREE.DoubleSide;
    origMat.transparent = false;
    origMat.opacity = 1;
    origMat.depthWrite = true;
    origMat.depthTest = true;
    origMat.alphaTest = 0;

    if (isDarkPart) {
      // Lift pure 0,0,0 slightly to dark powder-coated charcoal so rim light sculpts the handle
      origMat.color.set('#181A1F');
      origMat.metalness = 0.32;
      origMat.roughness = 0.6;
      origMat.envMapIntensity = 1.05;
    } else if (hasTexture) {
      origMat.envMapIntensity = 0.9;
    }

    origMat.needsUpdate = true;
    return origMat;
  }

  origMat.side = THREE.DoubleSide;
  origMat.transparent = false;
  origMat.opacity = 1;
  origMat.depthWrite = true;
  origMat.depthTest = true;
  origMat.alphaTest = 0;
  origMat.needsUpdate = true;
  return origMat;
}

export function JackViewer3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<ViewerStatus>('loading');
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [zoomPercent, setZoomPercent] = useState(VIEWER_ZOOM_DEFAULT);
  const [reloadToken, setReloadToken] = useState(0);

  // Refs synced with Three.js loop without recreating WebGLRenderer
  const isPlayingRef = useRef(isPlaying);
  const autoRotateRef = useRef(autoRotate);
  const zoomPercentRef = useRef(zoomPercent);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    zoomPercentRef.current = zoomPercent;
  }, [zoomPercent]);

  const handleZoomOut = useCallback(() => {
    setZoomPercent((prev) => clampViewerZoomPercent(prev - VIEWER_ZOOM_STEP));
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoomPercent((prev) => clampViewerZoomPercent(prev + VIEWER_ZOOM_STEP));
  }, []);

  const handleRetry = useCallback(() => {
    setErrorMessage(null);
    setProgress(0);
    setStatus('loading');
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let isVisible = true;
    const abortController = new AbortController();

    const isSoftwareGl = detectSoftwareWebGL();

    // Renderer (alpha: true so the CSS studio radial gradient shows cleanly behind the model)
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setStatus('error');
      setErrorMessage(
        'Ваш браузер не поддерживает WebGL. Откройте страницу в современном браузере.',
      );
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialWidth = Math.max(container.clientWidth, 320);
    const initialHeight = Math.max(container.clientHeight, 320);
    renderer.setSize(initialWidth, initialHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute(
      'aria-label',
      'Интерактивная 3D-сцена гидравлического бутылочного домкрата',
    );
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Scene
    const scene = new THREE.Scene();

    // High-contrast custom studio PMREM environment with softboxes & negative fill
    const envRT = createStudioEnvironment(renderer);
    scene.environment = envRT.texture;

    // Camera
    const initialAspect = initialWidth / initialHeight;
    let activeView = getResponsiveView(initialAspect);
    const camera = new THREE.PerspectiveCamera(38, initialAspect, 0.1, 60);
    camera.position.copy(activeView.cameraPos);

    // OrbitControls — enableZoom is FALSE so wheel events always scroll the page freely
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(activeView.targetPos);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.5;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minDistance = 1.6;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.15;
    controls.update();
    controlsRef.current = controls;

    // Studio 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd5d9e0, 0.5);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(4.2, 7.2, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      const d = 2.6;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.radius = 4;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdce8ff, 1.1);
    rimLight.position.set(-4.8, 4.4, -4.6);
    scene.add(rimLight);

    // Ground shadow catcher (y = 0) + soft radial contact shadow disc
    const shadowPlaneGeo = new THREE.PlaneGeometry(18, 18);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.24 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const contactTexture = createContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(2.55, 1.95);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTexture,
      transparent: true,
      depthWrite: false,
      opacity: isSoftwareGl ? 0.58 : 0.34,
    });
    const contactShadow = new THREE.Mesh(contactGeo, contactMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.003;
    scene.add(contactShadow);

    const studioRingGeo = new THREE.RingGeometry(2.05, 2.075, 72);
    const studioRingMat = new THREE.MeshBasicMaterial({
      color: 0xd1d5db,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const studioRing = new THREE.Mesh(studioRingGeo, studioRingMat);
    studioRing.rotation.x = -Math.PI / 2;
    studioRing.position.y = 0.0015;
    scene.add(studioRing);

    // Model & Animation state
    let loadedModel: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    const clock = new THREE.Clock();

    // WebGL context loss safety
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Load domkrat.glb with jsDelivr -> raw.githubusercontent -> local fallback
    const gltfLoader = new GLTFLoader();

    (async () => {
      try {
        setStatus('loading');
        setProgress(8);

        const { buffer } = await fetchArrayBufferWithFallback(MODEL_FILENAME, {
          signal: abortController.signal,
          onProgress: (pct) => {
            if (!disposed) setProgress(Math.max(8, pct));
          },
        });

        if (disposed) return;

        gltfLoader.parse(
          buffer,
          '',
          (gltf) => {
            if (disposed) return;
            const model = gltf.scene;

            // Fix backface culling & accidental transparency + upgrade PBR materials
            // IMPORTANT: Never call computeVertexNormals() to preserve Blender Smooth by Angle
            model.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const mesh = child as THREE.Mesh;
                mesh.castShadow = true;
                mesh.receiveShadow = true;

                if (Array.isArray(mesh.material)) {
                  mesh.material = mesh.material.map((m) => upgradeMaterial(m));
                } else if (mesh.material) {
                  mesh.material = upgradeMaterial(mesh.material);
                }
              }
            });

            // Auto-center horizontally, scale proportionally, place base flush on y = 0
            model.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            const fit = computeModelFit(
              {
                sizeX: size.x,
                sizeY: size.y,
                sizeZ: size.z,
                centerX: center.x,
                centerY: center.y,
                centerZ: center.z,
                minY: box.min.y,
              },
              2.15,
            );

            model.scale.setScalar(fit.scale);
            model.position.set(fit.offsetX, fit.offsetY, fit.offsetZ);
            scene.add(model);
            loadedModel = model;

            // Start all embedded animations on infinite LoopRepeat
            if (gltf.animations && gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(model);
              gltf.animations.forEach((clip) => {
                const action = mixer!.clipAction(clip);
                action.setLoop(THREE.LoopRepeat, Infinity);
                action.play();
              });
              mixer.update(0.01);
            }

            if (!isSoftwareGl) {
              renderer.compile(scene, camera);
            }

            setProgress(100);
            setStatus('ready');
          },
          (parseError) => {
            if (disposed) return;
            console.error('Ошибка разбора GLB:', parseError);
            setStatus('error');
            setErrorMessage(
              'Не удалось обработать 3D-модель domkrat.glb. Попробуйте повторить загрузку.',
            );
          },
        );
      } catch (err) {
        if (disposed || abortController.signal.aborted) return;
        console.error('Ошибка загрузки domkrat.glb:', err);
        setStatus('error');
        setErrorMessage(
          'Не удалось загрузить файл domkrat.glb из репозитория. Проверьте подключение и повторите попытку.',
        );
      }
    })();

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 1);
        const h = Math.max(Math.floor(entry.contentRect.height), 1);
        const nextAspect = w / h;
        const wasPortrait = camera.aspect < 0.85;
        const isPortrait = nextAspect < 0.85;
        camera.aspect = nextAspect;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        activeView = getResponsiveView(nextAspect);
        if (wasPortrait !== isPortrait) {
          const targetDist = zoomPercentToDistance(
            activeView.baseDistance,
            zoomPercentRef.current,
          );
          _camOffset
            .copy(activeView.cameraPos)
            .sub(activeView.targetPos)
            .setLength(targetDist);
          controls.target.copy(activeView.targetPos);
          camera.position.copy(controls.target).add(_camOffset);
          controls.update();
        }
      }
    });
    resizeObserver.observe(container);

    // Pause heavy rendering when viewport is scrolled completely off-screen
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(container);

    // Software-WebGL fenceSync pacing helper
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync
            ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
            : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    };

    // Main render loop
    const tick = () => {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.1);

      if (isVisible && !document.hidden) {
        if (mixer && isPlayingRef.current) {
          mixer.update(delta);
        }

        // Smoothly interpolate camera distance along current direction vector
        // without altering user orbit angle or fighting autoRotate
        _camOffset.copy(camera.position).sub(controls.target);
        const currentDist = _camOffset.length();
        const targetDist = zoomPercentToDistance(
          activeView.baseDistance,
          zoomPercentRef.current,
        );
        if (currentDist > 0.0001 && Math.abs(currentDist - targetDist) > 0.002) {
          const alpha = 1 - Math.exp(-8 * delta);
          const nextDist = THREE.MathUtils.lerp(currentDist, targetDist, alpha);
          _camOffset.setLength(nextDist);
          camera.position.copy(controls.target).add(_camOffset);
        }

        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      } else {
        frameId = window.setTimeout(tick, 180);
      }
    };

    tick();

    // Complete resource cleanup
    return () => {
      disposed = true;
      abortController.abort();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      controls.dispose();
      controlsRef.current = null;
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );

      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }

      if (loadedModel) {
        loadedModel.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            for (const mat of mats) {
              if (!mat) continue;
              const stdMat = mat as THREE.MeshStandardMaterial;
              stdMat.map?.dispose();
              stdMat.normalMap?.dispose();
              stdMat.roughnessMap?.dispose();
              stdMat.metalnessMap?.dispose();
              mat.dispose();
            }
          }
        });
      }

      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTexture.dispose();
      studioRingGeo.dispose();
      studioRingMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [reloadToken]);

  return (
    <section
      id="model"
      aria-labelledby="hero-title"
      className="pt-14 md:pt-16 bg-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 md:pt-8 md:pb-16">
        {/* Compact minimalist title block */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 sm:gap-4 mb-4 sm:mb-5">
          <div>
            <p className="text-[11px] sm:text-xs font-mono text-[#555555] mb-1.5">
              Учебная инженерная работа · Blender 4.5 LTS · Stayer Red Force
            </p>
            <h1
              id="hero-title"
              className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-[#111111] leading-[1.15] text-balance"
            >
              Гидравлический бутылочный домкрат
            </h1>
          </div>
          <p className="text-sm sm:text-base text-[#555555] max-w-md leading-relaxed">
            Интерактивная 3D-модель и пошаговое руководство по созданию в Blender
          </p>
        </div>

        {/* 3D Viewport + Responsive Control Dock wrapper */}
        <div className="relative">
          {/* Large clean studio 3D viewport with subtle radial gradient background */}
          <div
            data-testid="jack-3d-viewport"
            data-state={status}
            className="studio-viewport-bg relative w-full h-[400px] sm:h-[480px] md:h-[620px] rounded-2xl border border-[#E5E7EB] overflow-hidden"
          >
            {/* Isolated dedicated WebGL canvas mount */}
            <div
              ref={mountRef}
              data-testid="jack-3d-canvas"
              className="w-full h-full cursor-grab active:cursor-grabbing"
            />

            {/* Corner interaction hint: swipe on mobile, LMB on desktop */}
            {status === 'ready' && (
              <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-[#555555] bg-white/95 border border-[#E5E7EB] px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg">
                <Move3D
                  className="w-3.5 h-3.5 text-[#FF5A00] shrink-0"
                  aria-hidden="true"
                />
                <span className="md:hidden">Свайп — вращение модели</span>
                <span className="hidden md:inline">ЛКМ — вращение модели</span>
              </div>
            )}

            {/* Loading overlay with orange progress bar */}
            {status === 'loading' && (
              <div
                role="status"
                aria-live="polite"
                className="studio-viewport-bg absolute inset-0 z-20 flex flex-col items-center justify-center px-6"
              >
                <div className="w-full max-w-xs space-y-3">
                  <div className="flex items-center justify-between text-xs font-medium text-[#111111]">
                    <span>Загрузка 3D-модели domkrat.glb</span>
                    <span className="font-mono tabular-nums text-[#FF5A00]">
                      {progress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FF5A00] transition-transform duration-150 origin-left"
                      style={{
                        transform: `scaleX(${Math.max(0.05, progress / 100)})`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-[#555555]">
                    Подготовка студийного освещения и анимации узлов…
                  </p>
                </div>
              </div>
            )}

            {/* Error overlay with retry action */}
            {status === 'error' && (
              <div
                role="alert"
                className="studio-viewport-bg absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center"
              >
                <div className="max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#FF5A00]/10 text-[#FF5A00]">
                    <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-[#111111]">
                      Ошибка загрузки 3D-сцены
                    </h2>
                    <p className="text-sm text-[#555555] leading-relaxed">
                      {errorMessage || 'Не удалось загрузить файл domkrat.glb.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-lg transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Повторить загрузку</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Control Dock: static card directly below 3D viewport on mobile (< md); floating dock inside viewport bottom on desktop (>= md) */}
          <div className="static mt-3 md:mt-0 md:absolute md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:z-10 w-full md:w-auto md:max-w-[calc(100%-32px)]">
            <div
              role="toolbar"
              aria-label="Управление 3D-сценой"
              className="flex flex-col md:flex-row md:items-center gap-2.5 md:gap-2 bg-white border border-[#E5E7EB] rounded-2xl md:rounded-xl p-3 md:px-2.5 md:py-2 shadow-xs md:shadow-sm"
            >
              {/* Row 1 on mobile: 50/50 grid; inline items on desktop */}
              <div className="grid grid-cols-2 gap-2 md:contents">
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  disabled={status !== 'ready'}
                  className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 md:py-2 text-xs sm:text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] disabled:opacity-50 rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-1"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Пауза</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="sm:hidden">Пуск</span>
                      <span className="hidden sm:inline">Воспроизвести</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoRotate((prev) => !prev)}
                  disabled={status !== 'ready'}
                  aria-pressed={autoRotate}
                  className={`w-full md:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2.5 md:py-2 text-xs sm:text-sm font-medium rounded-xl md:rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-1 ${
                    autoRotate
                      ? 'bg-[#FFF5F0] border-[#FF5A00]/40 text-[#111111]'
                      : 'bg-white border-[#E5E7EB] text-[#555555] hover:text-[#111111] hover:border-[#D1D5DB]'
                  }`}
                >
                  <RotateCw
                    className={`w-4 h-4 shrink-0 ${autoRotate ? 'text-[#FF5A00]' : 'text-[#555555]'}`}
                    aria-hidden="true"
                  />
                  <span className="md:hidden">
                    Вращение: {autoRotate ? 'Вкл' : 'Выкл'}
                  </span>
                  <span className="hidden md:inline">
                    Вращение камеры: {autoRotate ? 'Вкл' : 'Выкл'}
                  </span>
                </button>
              </div>

              {/* Row 2 on mobile: full-width Zoom Slider (60%–200%); inline on desktop */}
              <div className="flex items-center gap-2 md:gap-1.5 w-full md:w-auto px-2.5 py-1.5 rounded-xl md:rounded-lg border border-[#E5E7EB] bg-[#F7F7F8]/80 shrink-0">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={status !== 'ready' || zoomPercent <= VIEWER_ZOOM_MIN}
                  aria-label="Уменьшить масштаб 3D-модели"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#111111] hover:bg-white hover:text-[#FF5A00] disabled:opacity-40 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <input
                  type="range"
                  min={VIEWER_ZOOM_MIN}
                  max={VIEWER_ZOOM_MAX}
                  step={5}
                  value={zoomPercent}
                  disabled={status !== 'ready'}
                  onChange={(e) =>
                    setZoomPercent(clampViewerZoomPercent(Number(e.target.value)))
                  }
                  aria-label="Масштаб 3D-модели"
                  className="zoom-slider flex-1 min-w-0 md:flex-none md:w-28 accent-[#FF5A00] disabled:opacity-40 cursor-pointer"
                />

                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={status !== 'ready' || zoomPercent >= VIEWER_ZOOM_MAX}
                  aria-label="Увеличить масштаб 3D-модели"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#111111] hover:bg-white hover:text-[#FF5A00] disabled:opacity-40 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <span
                  data-testid="zoom-percent-readout"
                  className="w-11 text-right font-mono text-xs font-semibold text-[#111111] tabular-nums select-none shrink-0"
                >
                  {zoomPercent}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
