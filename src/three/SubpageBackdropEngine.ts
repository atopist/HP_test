import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildAtmosphericSpaceElements,
  buildDistantWindowField,
  AtmosphericElementsHandle,
  DistantWindowFieldHandle,
} from './builders';
import { createDistantWindowTexture } from './proceduralTextures';
import { createSkyGradientDome, SkyDomeHandle } from './skyDome';

export type SubpageVariant = 'bio' | 'statement' | 'contact' | 'works';

// Pre-allocated scratch helpers outside render loop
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

/**
 * Builds a smooth concave curved surface geometry for architectural wing panes.
 */
function createCurvedWingGeometry(
  arcWidth: number,
  height: number,
  radius: number,
  segmentsX = 24,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(arcWidth, height, segmentsX, 4);
  const pos = geo.attributes.position;
  const arcAngle = arcWidth / radius;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const t = px / arcWidth;
    const angle = t * arcAngle;
    const x = Math.sin(angle) * radius;
    const z = radius - Math.cos(angle) * radius;
    pos.setXYZ(i, x, py, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

interface WingPaneRecord {
  group: THREE.Group;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  phase: number;
  speed: number;
}

/**
 * Live 3D sky-blue spatial chamber backdrop for Bio and Statement detail pages.
 * Shares the exact sky gradient dome, fog, curved glass motif, and atmospheric light motes
 * of the main 3D homepage, with scroll-linked depth and section-linked orbital camera motion.
 */
export class SubpageBackdropEngine {
  private container: HTMLElement;
  private variant: SubpageVariant;
  private isSoftwareGl: boolean;
  private reducedMotion: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private skyDome: SkyDomeHandle;
  private distantField: DistantWindowFieldHandle;
  private atmosphere: AtmosphericElementsHandle;
  private wingGroup: THREE.Group;
  private wingPanes: WingPaneRecord[] = [];
  private orbitalRings: THREE.Mesh[] = [];
  private extraDisposables: Array<{ dispose: () => void }> = [];

  private pointerNorm = new THREE.Vector2(0, 0);
  private smoothedPointer = new THREE.Vector2(0, 0);
  private scrollTarget = 0;
  private smoothedScroll = 0;
  private sectionAngleTarget = 0;
  private smoothedSectionAngle = 0;

  private isDisposed = false;
  private isContextLost = false;
  private frameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, variant: SubpageVariant) {
    this.container = container;
    this.variant = variant;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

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
    this.renderer.shadowMap.enabled = false;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#c2e8ff');
    this.scene.fog = new THREE.FogExp2(0xcdeaff, 0.017);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 180);
    this.camera.position.set(0, 0.3, 11.8);

    // Balanced sky & warm-sun studio lighting
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x76c2f6, 1.4);
    hemi.position.set(0, 22, 0);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff8ee, 1.45);
    key.position.set(10, 14, 10);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xa3dcff, 1.15);
    rim.position.set(-10, 5, -10);
    this.scene.add(rim);

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // Shared 3D sky-blue gradient dome with subtle chamber mood tuning
    this.skyDome = createSkyGradientDome();
    if (variant === 'statement') {
      this.skyDome.material.uniforms.uZenithColor.value.set('#227ed6');
      this.skyDome.material.uniforms.uMidSkyColor.value.set('#7bc9fc');
      this.skyDome.material.uniforms.uHorizonColor.value.set('#eaf7ff');
    } else if (variant === 'contact') {
      this.skyDome.material.uniforms.uZenithColor.value.set('#2f91e6');
      this.skyDome.material.uniforms.uMidSkyColor.value.set('#82cdfd');
      this.skyDome.material.uniforms.uHorizonColor.value.set('#eef9ff');
    } else if (variant === 'works') {
      this.skyDome.material.uniforms.uZenithColor.value.set('#2483de');
      this.skyDome.material.uniforms.uMidSkyColor.value.set('#70c1fa');
      this.skyDome.material.uniforms.uHorizonColor.value.set('#e8f6ff');
    }
    this.scene.add(this.skyDome.mesh);

    // Distant small curved floating windows receding into the sky fog
    this.distantField = buildDistantWindowField(maxAnisotropy);
    this.scene.add(this.distantField.group);

    // Sunlit atmospheric motes & distant spatial meridian rings
    this.atmosphere = buildAtmosphericSpaceElements();
    this.scene.add(this.atmosphere.group);

    // Flanking architectural curved glass wings tailored to Bio vs Statement
    this.wingGroup = new THREE.Group();
    this.buildChamberWings(maxAnisotropy);
    this.scene.add(this.wingGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('resize', this.handleResize);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.clock.start();
    this.tick();
  }

  private buildChamberWings(maxAnisotropy: number): void {
    const paneTex = createDistantWindowTexture(maxAnisotropy);
    this.extraDisposables.push(paneTex);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#dbf2ff'),
      map: paneTex,
      transparent: true,
      opacity: 0.44,
      roughness: 0.12,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.extraDisposables.push(glassMat);

    const edgeMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.56,
    });
    this.extraDisposables.push(edgeMat);

    const isBio = this.variant === 'bio';
    const isContact = this.variant === 'contact';
    const isWorks = this.variant === 'works';

    // Flanking curved monolith specs — positioned strictly along the outer spatial flanks
    // so they frame the centered reading monograph without obstructing text legibility.
    const wingSpecs: Array<{
      pos: [number, number, number];
      rot: [number, number, number];
      w: number;
      h: number;
      r: number;
      phase: number;
    }> = isBio
      ? [
          { pos: [-7.4, 2.3, 1.4], rot: [0.06, 0.52, 0.02], w: 2.9, h: 1.9, r: 4.5, phase: 0.3 },
          { pos: [-6.8, -1.9, 2.2], rot: [-0.05, 0.44, -0.02], w: 2.5, h: 1.7, r: 4.1, phase: 1.8 },
          { pos: [7.5, 2.1, 1.5], rot: [0.05, -0.52, -0.02], w: 2.85, h: 1.85, r: 4.5, phase: 3.1 },
          { pos: [6.9, -2.0, 2.1], rot: [-0.06, -0.45, 0.02], w: 2.55, h: 1.75, r: 4.1, phase: 4.5 },
          { pos: [-8.6, 0.1, -3.4], rot: [0.02, 0.38, 0], w: 3.2, h: 2.1, r: 5.4, phase: 2.4 },
          { pos: [8.6, -0.1, -3.4], rot: [-0.02, -0.38, 0], w: 3.2, h: 2.1, r: 5.4, phase: 5.2 },
        ]
      : isWorks
        ? [
            // Works: wide exhibition gallery curved screens flanking the archive space
            { pos: [-7.5, 2.1, 1.2], rot: [0.04, 0.56, 0.012], w: 3.2, h: 2.3, r: 4.6, phase: 0.2 },
            { pos: [-6.9, -2.0, 2.1], rot: [-0.05, 0.46, -0.012], w: 2.75, h: 2.05, r: 4.2, phase: 1.9 },
            { pos: [7.5, 2.1, 1.2], rot: [0.04, -0.56, -0.012], w: 3.2, h: 2.3, r: 4.6, phase: 3.3 },
            { pos: [6.9, -2.0, 2.1], rot: [-0.05, -0.46, 0.012], w: 2.75, h: 2.05, r: 4.2, phase: 4.8 },
            { pos: [-8.7, 0.2, -3.3], rot: [0.02, 0.37, 0], w: 3.5, h: 2.5, r: 5.5, phase: 1.1 },
            { pos: [8.7, -0.2, -3.3], rot: [-0.02, -0.37, 0], w: 3.5, h: 2.5, r: 5.5, phase: 4.1 },
          ]
      : isContact
        ? [
            // Contact: calm wide horizontal curved glass panes framing an open horizon
            { pos: [-7.4, 1.55, 1.7], rot: [0.03, 0.48, 0.01], w: 3.1, h: 1.55, r: 4.9, phase: 0.5 },
            { pos: [-6.9, -1.75, 2.3], rot: [-0.04, 0.42, -0.01], w: 2.6, h: 1.4, r: 4.3, phase: 2.2 },
            { pos: [7.4, 1.55, 1.7], rot: [0.03, -0.48, -0.01], w: 3.1, h: 1.55, r: 4.9, phase: 3.7 },
            { pos: [6.9, -1.75, 2.3], rot: [-0.04, -0.42, 0.01], w: 2.6, h: 1.4, r: 4.3, phase: 5.1 },
            { pos: [-8.5, 0.0, -3.6], rot: [0.01, 0.34, 0], w: 3.4, h: 1.75, r: 5.8, phase: 1.4 },
            { pos: [8.5, 0.0, -3.6], rot: [-0.01, -0.34, 0], w: 3.4, h: 1.75, r: 5.8, phase: 4.4 },
          ]
        : [
            // Statement: taller, poised curved manuscript glass sheets
            { pos: [-7.3, 2.0, 1.6], rot: [0.04, 0.54, 0.015], w: 2.2, h: 3.0, r: 4.2, phase: 0.6 },
            { pos: [-6.7, -2.1, 2.4], rot: [-0.05, 0.45, -0.015], w: 2.05, h: 2.65, r: 3.9, phase: 2.1 },
            { pos: [7.3, 2.0, 1.6], rot: [0.04, -0.54, -0.015], w: 2.2, h: 3.0, r: 4.2, phase: 3.4 },
            { pos: [6.7, -2.1, 2.4], rot: [-0.05, -0.45, 0.015], w: 2.05, h: 2.65, r: 3.9, phase: 4.9 },
            { pos: [-8.5, 0.3, -3.2], rot: [0.02, 0.36, 0], w: 2.5, h: 3.2, r: 4.8, phase: 1.3 },
            { pos: [8.5, -0.3, -3.2], rot: [-0.02, -0.36, 0], w: 2.5, h: 3.2, r: 4.8, phase: 4.2 },
          ];

    for (const spec of wingSpecs) {
      const paneGroup = new THREE.Group();
      paneGroup.position.set(...spec.pos);
      paneGroup.rotation.set(...spec.rot);

      const geo = createCurvedWingGeometry(spec.w, spec.h, spec.r, 20);
      this.extraDisposables.push(geo);

      const mesh = new THREE.Mesh(geo, glassMat);
      mesh.renderOrder = 2;
      paneGroup.add(mesh);

      const edgesGeo = new THREE.EdgesGeometry(geo, 38);
      this.extraDisposables.push(edgesGeo);
      const edges = new THREE.LineSegments(edgesGeo, edgeMat);
      edges.renderOrder = 3;
      paneGroup.add(edges);

      this.wingGroup.add(paneGroup);
      this.wingPanes.push({
        group: paneGroup,
        basePos: new THREE.Vector3(...spec.pos),
        baseRot: new THREE.Euler(...spec.rot),
        phase: spec.phase,
        speed: 0.55 + (spec.phase % 0.4),
      });
    }

    // Sweeping architectural sky meridian arcs encircling the chamber
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      metalness: 0.8,
      roughness: 0.2,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.extraDisposables.push(ringMat);

    const ringA = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.012, 10, 128), ringMat);
    ringA.rotation.set(Math.PI * 0.46, isBio ? 0.14 : -0.16, 0);
    ringA.position.set(0, 0.2, -3.5);
    this.extraDisposables.push(ringA.geometry);
    this.scene.add(ringA);
    this.orbitalRings.push(ringA);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.009, 10, 112), ringMat);
    ringB.rotation.set(-Math.PI * 0.4, isBio ? -0.18 : 0.18, 0.08);
    ringB.position.set(0, -0.4, -2.5);
    this.extraDisposables.push(ringB.geometry);
    this.scene.add(ringB);
    this.orbitalRings.push(ringB);
  }

  public setScrollProgress(progress: number): void {
    this.scrollTarget = THREE.MathUtils.clamp(progress, 0, 1);
  }

  public setActiveSectionIndex(index: number): void {
    // Gently shift the chamber's orbital angle as the user jumps between sections
    this.sectionAngleTarget = ((index % 6) - 2.5) * 0.095;
  }

  private onPointerMove = (event: PointerEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.pointerNorm.set((event.clientX / w) * 2 - 1, -(event.clientY / h) * 2 + 1);
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.isContextLost = true;
  };

  private onContextRestored = (): void => {
    this.isContextLost = false;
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
          this.frameId = window.setTimeout(cb, 85);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 85);
    }
  }

  private updateScene(delta: number): void {
    const dt = Math.min(delta, 0.06);
    this.elapsed += dt;
    const motionScale = this.reducedMotion ? 0.15 : 1.0;

    this.skyDome.material.uniforms.uTime.value = this.elapsed * motionScale;

    this.smoothedPointer.x = THREE.MathUtils.damp(
      this.smoothedPointer.x,
      this.pointerNorm.x,
      4.0,
      dt,
    );
    this.smoothedPointer.y = THREE.MathUtils.damp(
      this.smoothedPointer.y,
      this.pointerNorm.y,
      4.0,
      dt,
    );
    this.smoothedScroll = THREE.MathUtils.damp(
      this.smoothedScroll,
      this.scrollTarget,
      4.5,
      dt,
    );
    this.smoothedSectionAngle = THREE.MathUtils.damp(
      this.smoothedSectionAngle,
      this.sectionAngleTarget,
      3.5,
      dt,
    );

    // Smooth camera parallax + gentle vertical descent & depth glide on page scroll
    const camX =
      this.smoothedPointer.x * 0.72 * motionScale +
      Math.sin(this.smoothedSectionAngle) * 1.4;
    const camY =
      0.45 -
      this.smoothedScroll * 2.4 * motionScale +
      this.smoothedPointer.y * 0.42 * motionScale;
    const camZ = 11.8 - this.smoothedScroll * 2.2 * motionScale;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(
      Math.sin(this.smoothedSectionAngle) * 0.6,
      -this.smoothedScroll * 1.3 * motionScale,
      -4.0,
    );

    // Flanking curved glass wings levitation
    for (let i = 0; i < this.wingPanes.length; i++) {
      const wing = this.wingPanes[i];
      wing.group.position.y =
        wing.basePos.y +
        Math.sin(this.elapsed * wing.speed + wing.phase) * 0.18 * motionScale -
        this.smoothedScroll * 1.1 * motionScale;
      wing.group.rotation.y =
        wing.baseRot.y +
        this.smoothedPointer.x * 0.08 * motionScale +
        this.smoothedSectionAngle * 0.35;
      wing.group.rotation.x =
        wing.baseRot.x - this.smoothedPointer.y * 0.05 * motionScale;
    }

    // Orbital rings subtle rotation
    if (this.orbitalRings[0]) {
      this.orbitalRings[0].rotation.z = this.elapsed * 0.06 * motionScale;
    }
    if (this.orbitalRings[1]) {
      this.orbitalRings[1].rotation.z = -this.elapsed * 0.08 * motionScale;
    }

    // Distant small curved windows drifting
    const distantItems = this.distantField.items;
    for (let i = 0; i < distantItems.length; i++) {
      const item = distantItems[i];
      const dy =
        Math.sin(this.elapsed * item.speed + item.phase) * item.amplitude * motionScale;
      const dx =
        Math.cos(this.elapsed * item.speed * 0.6 + item.phase) *
        item.amplitude *
        0.4 *
        motionScale;
      _instPos.set(
        item.basePosition.x + dx,
        item.basePosition.y + dy,
        item.basePosition.z,
      );
      _instEuler.set(
        item.baseRotation.x,
        item.baseRotation.y + Math.sin(this.elapsed * 0.22 + item.phase) * 0.04 * motionScale,
        item.baseRotation.z,
      );
      _instQuat.setFromEuler(_instEuler);
      _instMat.compose(_instPos, _instQuat, item.scale);
      this.distantField.paneMesh.setMatrixAt(i, _instMat);
      this.distantField.frameMesh.setMatrixAt(i, _instMat);
    }
    this.distantField.paneMesh.instanceMatrix.needsUpdate = true;
    this.distantField.frameMesh.instanceMatrix.needsUpdate = true;

    this.atmosphere.particles.rotation.y = this.elapsed * 0.015 * motionScale;
    this.atmosphere.horizonArcs.rotation.y = -this.elapsed * 0.025 * motionScale;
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

    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.skyDome.dispose();
    this.distantField.dispose();
    this.atmosphere.dispose();
    this.extraDisposables.forEach((d) => d.dispose());
    this.envRenderTarget.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
