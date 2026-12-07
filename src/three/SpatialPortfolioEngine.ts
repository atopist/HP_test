import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MenuWindowId,
  OVERVIEW_CAMERA,
  SPATIAL_MENU_WINDOWS,
} from '../types/portfolio';
import {
  AtmosphericElementsHandle,
  buildAtmosphericSpaceElements,
  buildDistantWindowField,
  buildFloatingMenuWindow,
  DistantWindowFieldHandle,
  MenuWindowHandle,
} from './builders';
import {
  buildGlitchCenterpieceSphere,
  GlitchSphereHandle,
} from './glitchSphere';
import { createSkyGradientDome, SkyDomeHandle } from './skyDome';

export interface EngineCallbacks {
  onHoverChange: (id: MenuWindowId | null) => void;
  onSelectWindow: (id: MenuWindowId | null) => void;
  onContextLostChange?: (lost: boolean) => void;
}

// Reusable scratch objects outside the render loop to prevent per-frame GC
const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _instPos = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instMat = new THREE.Matrix4();
const _instEuler = new THREE.Euler();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

export class SpatialPortfolioEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private reducedMotion: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private skyDome: SkyDomeHandle;
  private centerpiece: GlitchSphereHandle;
  private menuWindows: MenuWindowHandle[] = [];
  private distantField: DistantWindowFieldHandle;
  private atmosphere: AtmosphericElementsHandle;
  private clickableProxies: THREE.Object3D[] = [];

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(99, 99);
  private parallaxNorm = new THREE.Vector2(0, 0);
  private smoothedParallax = new THREE.Vector2(0, 0);

  private hoveredId: MenuWindowId | null = null;
  private selectedId: MenuWindowId | null = null;

  private cameraGoalPos: THREE.Vector3 | null = null;
  private cameraGoalTarget: THREE.Vector3 | null = null;

  private pointerDownPos = { x: 0, y: 0 };
  private lastRaycastMs = 0;
  private isDisposed = false;
  private isContextLost = false;
  private frameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;

  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    // Renderer configured per modern Three.js PBR & software-WebGL standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.outline = 'none';
    this.container.appendChild(canvas);

    // Scene with luminous sky-mist atmospheric fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#bce6ff');
    this.scene.fog = new THREE.FogExp2(0xc7e9ff, 0.0165);

    // Procedural studio environment map for crisp metallic & optical glass reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 180);
    this.camera.position.set(...OVERVIEW_CAMERA.position);

    // OrbitControls with gentle constraints
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(...OVERVIEW_CAMERA.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 17.5;
    this.controls.minPolarAngle = Math.PI * 0.28;
    this.controls.maxPolarAngle = Math.PI * 0.72;
    this.controls.minAzimuthAngle = -Math.PI * 0.42;
    this.controls.maxAzimuthAngle = Math.PI * 0.42;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.7;
    this.controls.update();

    this.controls.addEventListener('start', this.onControlsStart);

    // Raycaster configured strictly on layer 1 (hit proxies)
    this.raycaster.layers.set(1);

    // Studio & sky lighting rig (warm key + cool sky hemisphere + soft rim)
    this.setupLighting();

    // Scene elements
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.skyDome = createSkyGradientDome();
    this.scene.add(this.skyDome.mesh);

    this.centerpiece = buildGlitchCenterpieceSphere(maxAnisotropy);
    this.scene.add(this.centerpiece.group);

    for (const cfg of SPATIAL_MENU_WINDOWS) {
      const win = buildFloatingMenuWindow(cfg, maxAnisotropy, this.isSoftwareGl);
      this.menuWindows.push(win);
      this.clickableProxies.push(win.hitProxy);
      this.scene.add(win.group);
    }

    this.distantField = buildDistantWindowField(maxAnisotropy);
    this.scene.add(this.distantField.group);

    this.atmosphere = buildAtmosphericSpaceElements();
    this.scene.add(this.atmosphere.group);

    // Pre-warm shaders on hardware GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Re-draw canvas textures cleanly once Google Fonts finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (this.isDisposed) return;
        this.centerpiece.refreshTypography();
        this.menuWindows.forEach((w) => w.refreshTypography());
      });
    }

    // Bind events
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.clock.start();
    this.tick();
  }

  private setupLighting(): void {
    // Cool sky / gentle horizon hemisphere fill
    const hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x70bff5, 1.35);
    hemiLight.position.set(0, 24, 0);
    this.scene.add(hemiLight);

    // Warm sunlit key light creating subtle glass specular contrast
    const keyLight = new THREE.DirectionalLight(0xfff7eb, 1.55);
    keyLight.position.set(9, 13, 12);
    this.scene.add(keyLight);

    // Crisp cool rim backlight separating floating glass panes from sky dome
    const rimLight = new THREE.DirectionalLight(0xaadfff, 1.15);
    rimLight.position.set(-10, 6, -12);
    this.scene.add(rimLight);
  }

  public focusWindow(id: MenuWindowId | null): void {
    this.selectedId = id;
    if (!id) {
      this.cameraGoalPos = _targetPos.set(...OVERVIEW_CAMERA.position).clone();
      this.cameraGoalTarget = _targetLook.set(...OVERVIEW_CAMERA.target).clone();
      return;
    }

    const found = SPATIAL_MENU_WINDOWS.find((w) => w.id === id);
    if (!found) return;
    this.cameraGoalPos = _targetPos.set(...found.focusCameraPos).clone();
    this.cameraGoalTarget = _targetLook.set(...found.focusTarget).clone();
  }

  public resetCamera(): void {
    this.selectedId = null;
    this.cameraGoalPos = new THREE.Vector3(...OVERVIEW_CAMERA.position);
    this.cameraGoalTarget = new THREE.Vector3(...OVERVIEW_CAMERA.target);
    this.callbacks.onSelectWindow(null);
  }

  private onControlsStart = (): void => {
    // Immediately yield camera control when user orbits or zooms manually
    this.cameraGoalPos = null;
    this.cameraGoalTarget = null;
  };

  private updatePointerFromEvent(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.parallaxNorm.set(this.pointerNdc.x, this.pointerNdc.y);
  }

  private performRaycast(): MenuWindowId | null {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableProxies, false);
    if (hits.length > 0) {
      return (hits[0].object.userData.menuId as MenuWindowId) ?? null;
    }
    return null;
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.updatePointerFromEvent(event);
    const now = performance.now();
    if (now - this.lastRaycastMs < 35) return;
    this.lastRaycastMs = now;

    const hitId = this.performRaycast();
    if (hitId !== this.hoveredId) {
      this.hoveredId = hitId;
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      this.callbacks.onHoverChange(hitId);
    }
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.pointerDownPos.x = event.clientX;
    this.pointerDownPos.y = event.clientY;
    if (!this.hoveredId) {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerUp = (event: PointerEvent): void => {
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    const moved = Math.hypot(dx, dy);

    this.updatePointerFromEvent(event);
    const hitId = this.performRaycast();
    this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';

    if (moved < 6) {
      if (hitId) {
        this.focusWindow(hitId);
        this.callbacks.onSelectWindow(hitId);
      }
    }
  };

  private onPointerLeave = (): void => {
    this.parallaxNorm.set(0, 0);
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.callbacks.onHoverChange(null);
    }
    this.renderer.domElement.style.cursor = 'default';
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.isContextLost = true;
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = (): void => {
    this.isContextLost = false;
    this.callbacks.onContextLostChange?.(false);
    this.tick();
  };

  private handleResize = (): void => {
    if (this.isDisposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private updateScene(delta: number): void {
    const dt = Math.min(delta, 0.06);
    this.elapsed += dt;
    const motionScale = this.reducedMotion ? 0.15 : 1.0;

    // 1. Update sky dome shader subtle animation
    this.skyDome.material.uniforms.uTime.value = this.elapsed * motionScale;

    // 2. Smooth pointer parallax
    this.smoothedParallax.x = THREE.MathUtils.damp(
      this.smoothedParallax.x,
      this.parallaxNorm.x,
      4.5,
      dt,
    );
    this.smoothedParallax.y = THREE.MathUtils.damp(
      this.smoothedParallax.y,
      this.parallaxNorm.y,
      4.5,
      dt,
    );

    // 3. Centerpiece Glitch Sphere "LEE TAE YONG" levitation, orbital rings, & localized glitch shader
    this.centerpiece.group.position.y =
      Math.sin(this.elapsed * 0.72) * 0.08 * motionScale;
    this.centerpiece.group.rotation.y =
      this.smoothedParallax.x * 0.14 * motionScale;
    this.centerpiece.group.rotation.x =
      -this.smoothedParallax.y * 0.08 * motionScale;

    this.centerpiece.orbitRing.rotation.z = this.elapsed * 0.09 * motionScale;
    this.centerpiece.innerRing.rotation.z = -this.elapsed * 0.13 * motionScale;
    this.centerpiece.update(this.elapsed, motionScale);

    // 4. Floating Minority Report Menu Windows (Bio, Works, Statement, Contact)
    for (let i = 0; i < this.menuWindows.length; i++) {
      const win = this.menuWindows[i];
      const cfg = win.config;
      const isHovered = this.hoveredId === cfg.id;
      const isSelected = this.selectedId === cfg.id;
      const isActive = isHovered || isSelected;

      win.setHighlighted(isActive);

      const floatY =
        Math.sin(this.elapsed * 0.85 + cfg.floatPhase) * 0.11 * motionScale;
      const floatX =
        Math.cos(this.elapsed * 0.52 + cfg.floatPhase) * 0.04 * motionScale;

      const liftZ = isSelected ? 0.42 : isHovered ? 0.28 : 0;
      const targetScale = isSelected ? 1.055 : isHovered ? 1.04 : 1.0;

      win.group.position.x = THREE.MathUtils.damp(
        win.group.position.x,
        cfg.position[0] + floatX + this.smoothedParallax.x * 0.12 * motionScale,
        6.5,
        dt,
      );
      win.group.position.y = THREE.MathUtils.damp(
        win.group.position.y,
        cfg.position[1] + floatY + this.smoothedParallax.y * 0.08 * motionScale,
        6.5,
        dt,
      );
      win.group.position.z = THREE.MathUtils.damp(
        win.group.position.z,
        cfg.position[2] + liftZ,
        7.5,
        dt,
      );

      // Gentle gaze turn toward camera on hover
      const yawAdjust = isActive ? -cfg.rotation[1] * 0.22 : 0;
      win.group.rotation.y = THREE.MathUtils.damp(
        win.group.rotation.y,
        cfg.rotation[1] + yawAdjust + this.smoothedParallax.x * 0.04 * motionScale,
        6.0,
        dt,
      );
      win.group.rotation.x = THREE.MathUtils.damp(
        win.group.rotation.x,
        cfg.rotation[0] - this.smoothedParallax.y * 0.03 * motionScale,
        6.0,
        dt,
      );

      const nextScale = THREE.MathUtils.damp(win.group.scale.x, targetScale, 8.0, dt);
      win.group.scale.setScalar(nextScale);

      win.edgeMaterial.opacity = THREE.MathUtils.damp(
        win.edgeMaterial.opacity,
        isActive ? 0.96 : 0.48,
        8.0,
        dt,
      );
    }

    // 5. Distant Small Floating Windows subtle depth drift
    const distantItems = this.distantField.items;
    for (let i = 0; i < distantItems.length; i++) {
      const item = distantItems[i];
      const dy =
        Math.sin(this.elapsed * item.speed + item.phase) * item.amplitude * motionScale;
      const dx =
        Math.cos(this.elapsed * item.speed * 0.6 + item.phase) *
        item.amplitude *
        0.45 *
        motionScale;

      _instPos.set(
        item.basePosition.x + dx,
        item.basePosition.y + dy,
        item.basePosition.z,
      );
      _instEuler.set(
        item.baseRotation.x,
        item.baseRotation.y + Math.sin(this.elapsed * 0.25 + item.phase) * 0.05 * motionScale,
        item.baseRotation.z,
      );
      _instQuat.setFromEuler(_instEuler);
      _instMat.compose(_instPos, _instQuat, item.scale);
      this.distantField.paneMesh.setMatrixAt(i, _instMat);
      this.distantField.frameMesh.setMatrixAt(i, _instMat);
    }
    this.distantField.paneMesh.instanceMatrix.needsUpdate = true;
    this.distantField.frameMesh.instanceMatrix.needsUpdate = true;

    // 6. Atmospheric motes and slow horizon ring rotation
    this.atmosphere.particles.rotation.y = this.elapsed * 0.018 * motionScale;
    this.atmosphere.horizonArcs.rotation.y = -this.elapsed * 0.03 * motionScale;

    // 7. Smooth camera focus interpolation (yields immediately on manual orbit)
    if (this.cameraGoalPos && this.cameraGoalTarget) {
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.cameraGoalPos.x,
        4.8,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.cameraGoalPos.y,
        4.8,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.cameraGoalPos.z,
        4.8,
        dt,
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.cameraGoalTarget.x,
        5.2,
        dt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.cameraGoalTarget.y,
        5.2,
        dt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.cameraGoalTarget.z,
        5.2,
        dt,
      );

      const posDist = _vec3.copy(this.camera.position).distanceTo(this.cameraGoalPos);
      const tgtDist = _vec3.copy(this.controls.target).distanceTo(this.cameraGoalTarget);
      if (posDist < 0.025 && tgtDist < 0.025) {
        this.camera.position.copy(this.cameraGoalPos);
        this.controls.target.copy(this.cameraGoalTarget);
        this.cameraGoalPos = null;
        this.cameraGoalTarget = null;
      }
    }

    this.controls.update();
  }

  private tick = (): void => {
    if (this.isDisposed || this.isContextLost) return;

    const delta = this.clock.getDelta();
    this.updateScene(delta);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.handleResize);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.dispose();

    this.skyDome.dispose();
    this.centerpiece.dispose();
    this.menuWindows.forEach((w) => w.dispose());
    this.distantField.dispose();
    this.atmosphere.dispose();
    this.envRenderTarget.dispose();

    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
