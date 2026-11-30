import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Move3D,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import {
  MODEL_FILENAME,
  computeModelFit,
  fetchArrayBufferWithFallback,
} from '../utils/assets';

type ViewerStatus = 'loading' | 'ready' | 'error';

const DESKTOP_CAMERA_POS = new THREE.Vector3(3.45, 2.2, 4.25);
const DESKTOP_TARGET_POS = new THREE.Vector3(0, 1.15, 0);

function getResponsiveView(aspect: number) {
  if (aspect < 0.85) {
    return {
      cameraPos: new THREE.Vector3(4.35, 2.55, 5.25),
      targetPos: new THREE.Vector3(0, 0.92, 0),
    };
  }
  return {
    cameraPos: DESKTOP_CAMERA_POS.clone(),
    targetPos: DESKTOP_TARGET_POS.clone(),
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(17, 17, 17, 0.34)');
    grad.addColorStop(0.55, 'rgba(17, 17, 17, 0.14)');
    grad.addColorStop(1, 'rgba(17, 17, 17, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function JackViewer3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<ViewerStatus>('loading');
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  // Refs synced with Three.js loop without recreating WebGLRenderer
  const isPlayingRef = useRef(isPlaying);
  const autoRotateRef = useRef(autoRotate);
  const controlsRef = useRef<OrbitControls | null>(null);
  const resetAnimRef = useRef(false);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  const handleResetView = useCallback(() => {
    resetAnimRef.current = true;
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

    // Renderer
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setStatus('error');
      setErrorMessage(
        'Ваш браузер не поддерживает WebGL. Откройте страницу в современном браузере.',
      );
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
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
    scene.background = new THREE.Color('#F7F7F8');
    scene.fog = new THREE.Fog('#F7F7F8', 11, 24);

    // Mandatory Studio PBR Environment Map (RoomEnvironment via PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Camera
    const initialAspect = initialWidth / initialHeight;
    let activeDefaultView = getResponsiveView(initialAspect);
    const camera = new THREE.PerspectiveCamera(38, initialAspect, 0.1, 60);
    camera.position.copy(activeDefaultView.cameraPos);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(activeDefaultView.targetPos);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.5;
    controls.enablePan = false;
    controls.minDistance = 2.2;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.15;
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      resetAnimRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // Studio 3-point lighting rig (warm key + cool hemi fill + crisp rim)
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xd4d4d8, 0.85);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8f0, 1.85);
    keyLight.position.set(4.5, 7.5, 5.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      const d = 3.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    rimLight.position.set(-4.5, 4.2, -5.0);
    scene.add(rimLight);

    // Studio floor shadow catcher + subtle architectural grid ring + contact shadow
    const shadowPlaneGeo = new THREE.PlaneGeometry(18, 18);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = !isSoftwareGl;
    scene.add(shadowPlane);

    const contactTexture = createContactShadowTexture();
    const contactGeo = new THREE.CircleGeometry(1.45, 48);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTexture,
      transparent: true,
      depthWrite: false,
      opacity: isSoftwareGl ? 0.52 : 0.28,
    });
    const contactShadow = new THREE.Mesh(contactGeo, contactMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.004;
    scene.add(contactShadow);

    const studioRingGeo = new THREE.RingGeometry(2.05, 2.075, 72);
    const studioRingMat = new THREE.MeshBasicMaterial({
      color: 0xd1d5db,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const studioRing = new THREE.Mesh(studioRingGeo, studioRingMat);
    studioRing.rotation.x = -Math.PI / 2;
    studioRing.position.y = 0.002;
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

            // Traverse meshes for shadows and calibrated PBR environment reflections
            model.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const mesh = child as THREE.Mesh;
                mesh.castShadow = !isSoftwareGl;
                mesh.receiveShadow = !isSoftwareGl;
                const materials = Array.isArray(mesh.material)
                  ? mesh.material
                  : [mesh.material];
                for (const mat of materials) {
                  if (mat && 'envMapIntensity' in mat) {
                    (mat as THREE.MeshStandardMaterial).envMapIntensity = 1.05;
                  }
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
              // Advance 1 tiny step so frame 0 pose binds cleanly before first draw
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
        activeDefaultView = getResponsiveView(nextAspect);
        if (wasPortrait !== isPortrait) {
          camera.position.copy(activeDefaultView.cameraPos);
          controls.target.copy(activeDefaultView.targetPos);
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

    // Software-WebGL fenceSync pacing helper (prevents main-thread starvation on SwiftShader)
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
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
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

        if (resetAnimRef.current) {
          const dampSpeed = 6.5;
          const targetCam = activeDefaultView.cameraPos;
          const targetLook = activeDefaultView.targetPos;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            targetCam.x,
            dampSpeed,
            delta,
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            targetCam.y,
            dampSpeed,
            delta,
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            targetCam.z,
            dampSpeed,
            delta,
          );
          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            targetLook.x,
            dampSpeed,
            delta,
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            targetLook.y,
            dampSpeed,
            delta,
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            targetLook.z,
            dampSpeed,
            delta,
          );

          if (
            camera.position.distanceTo(targetCam) < 0.015 &&
            controls.target.distanceTo(targetLook) < 0.015
          ) {
            camera.position.copy(targetCam);
            controls.target.copy(targetLook);
            resetAnimRef.current = false;
          }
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
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      controlsRef.current = null;
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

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
      className="pt-16 bg-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 lg:pt-8 lg:pb-12">
        {/* Compact minimalist title block */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-mono text-[#555555] mb-1.5">
              Учебная инженерная работа · Blender 4.5 LTS · Stayer Red Force
            </p>
            <h1
              id="hero-title"
              className="text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#111111] leading-[1.12] text-balance"
            >
              Гидравлический бутылочный домкрат
            </h1>
          </div>
          <p className="text-sm sm:text-base text-[#555555] max-w-md leading-relaxed">
            Интерактивная 3D-модель и пошаговое руководство по созданию в Blender
          </p>
        </div>

        {/* Large clean studio 3D viewport (~75-82% viewport height) */}
        <div
          data-testid="jack-3d-viewport"
          data-state={status}
          className="relative w-full h-[68vh] min-h-[460px] max-h-[760px] rounded-xl border border-[#E5E7EB] bg-[#F7F7F8] overflow-hidden"
        >
          {/* Isolated dedicated WebGL canvas mount */}
          <div
            ref={mountRef}
            data-testid="jack-3d-canvas"
            className="w-full h-full cursor-grab active:cursor-grabbing"
          />

          {/* Subtle corner interaction hint (unobtrusive, no pills) */}
          {status === 'ready' && (
            <div className="pointer-events-none absolute top-4 left-4 hidden sm:flex items-center gap-2 text-xs text-[#555555] bg-white/95 border border-[#E5E7EB] px-3 py-1.5 rounded-md">
              <Move3D className="w-3.5 h-3.5 text-[#FF5A00]" aria-hidden="true" />
              <span>ЛКМ — вращение · Колесо — масштаб</span>
            </div>
          )}

          {/* Loading overlay with orange progress bar */}
          {status === 'loading' && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F7F7F8] px-6"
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
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F7F7F8] px-6 text-center"
            >
              <div className="max-w-md bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-[#FF5A00]/10 text-[#FF5A00]">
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
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-md transition-colors"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Повторить загрузку</span>
                </button>
              </div>
            </div>
          )}

          {/* Minimalist bottom control dock (solid surface, zero backdrop-filter over WebGL) */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[calc(100%-24px)] sm:w-auto max-w-full">
            <div
              role="toolbar"
              aria-label="Управление 3D-сценой"
              className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2 bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 shadow-sm"
            >
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                disabled={status !== 'ready'}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A00]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>Пауза</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Воспроизвести</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAutoRotate((prev) => !prev)}
                disabled={status !== 'ready'}
                aria-pressed={autoRotate}
                className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A00] ${
                  autoRotate
                    ? 'bg-[#FFF5F0] border-[#FF5A00]/40 text-[#111111]'
                    : 'bg-white border-[#E5E7EB] text-[#555555] hover:text-[#111111] hover:border-[#D1D5DB]'
                }`}
              >
                <RotateCw
                  className={`w-4 h-4 ${autoRotate ? 'text-[#FF5A00]' : 'text-[#555555]'}`}
                  aria-hidden="true"
                />
                <span>
                  Вращение камеры: {autoRotate ? 'Вкл' : 'Выкл'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleResetView}
                disabled={status !== 'ready'}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A00]"
              >
                <RotateCcw className="w-4 h-4 text-[#555555]" aria-hidden="true" />
                <span>Сбросить ракурс</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
