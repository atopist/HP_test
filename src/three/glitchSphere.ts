import * as THREE from 'three';

/**
 * Draws a 2048x1024 spherical digital interface map with "LEE TAE YONG"
 * centered at the front equator (u = 0.5, v = 0.5) and subtle back-hemisphere telemetry.
 */
export function drawGlitchSphereCanvas(canvas: HTMLCanvasElement): void {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  // Deep luminous cerulean-sapphire spherical digital surface base
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#072a4f');
  bg.addColorStop(0.28, '#0b3f73');
  bg.addColorStop(0.5, '#0f5696');
  bg.addColorStop(0.72, '#0b3f73');
  bg.addColorStop(1, '#062445');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Equator radial bright cyan data bloom behind the centerpiece name
  const eqGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    24,
    width * 0.5,
    height * 0.5,
    width * 0.3,
  );
  eqGlow.addColorStop(0, 'rgba(118, 224, 255, 0.42)');
  eqGlow.addColorStop(0.45, 'rgba(56, 178, 255, 0.16)');
  eqGlow.addColorStop(1, 'rgba(10, 60, 115, 0)');
  ctx.fillStyle = eqGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle longitude & latitude digital coordinate grid
  ctx.strokeStyle = 'rgba(130, 222, 255, 0.14)';
  ctx.lineWidth = 1.5;
  const lonCount = 24;
  for (let i = 0; i <= lonCount; i++) {
    const x = (i / lonCount) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  const latCount = 12;
  for (let j = 1; j < latCount; j++) {
    const y = (j / latCount) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Fine horizontal scanline micro-texture baked into the map
  ctx.fillStyle = 'rgba(215, 245, 255, 0.05)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  // Crisp double equatorial telemetry tracks framing "LEE TAE YONG"
  ctx.strokeStyle = 'rgba(148, 232, 255, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.37);
  ctx.lineTo(width, height * 0.37);
  ctx.moveTo(0, height * 0.63);
  ctx.lineTo(width, height * 0.63);
  ctx.stroke();

  // Digital tick marks along the equatorial bands
  ctx.strokeStyle = 'rgba(180, 240, 255, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 64; i++) {
    const x = (i / 64) * width;
    const tickH = i % 4 === 0 ? 14 : 6;
    ctx.beginPath();
    ctx.moveTo(x, height * 0.37 - tickH);
    ctx.lineTo(x, height * 0.37);
    ctx.moveTo(x, height * 0.63);
    ctx.lineTo(x, height * 0.63 + tickH);
    ctx.stroke();
  }

  // Helper to stamp the front-facing (and fainter rear-facing) identity band
  const drawIdentityStamp = (centerX: number, primary: boolean) => {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Top small signal telemetry label
    ctx.font = '600 20px "Outfit", "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
    ctx.letterSpacing = '6px';
    ctx.fillStyle = primary
      ? 'rgba(165, 238, 255, 0.88)'
      : 'rgba(145, 224, 255, 0.38)';
    ctx.fillText('SPATIAL ARCHIVE // CORE 00', centerX, height * 0.415);

    // Primary Gothic nameplate: LEE TAE YONG
    ctx.font = '700 84px "Outfit", "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
    ctx.letterSpacing = '10px';

    if (primary) {
      // Subtle cyan/magenta micro-chromatic base aura
      ctx.fillStyle = 'rgba(0, 224, 255, 0.55)';
      ctx.fillText('LEE TAE YONG', centerX - 3, height * 0.502);
      ctx.fillStyle = 'rgba(255, 88, 175, 0.35)';
      ctx.fillText('LEE TAE YONG', centerX + 3, height * 0.498);

      // Luminous crisp ice-white main ink
      ctx.shadowColor = 'rgba(130, 232, 255, 0.95)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('LEE TAE YONG', centerX, height * 0.5);
      ctx.shadowBlur = 0;
      ctx.fillText('LEE TAE YONG', centerX, height * 0.5);
    } else {
      ctx.fillStyle = 'rgba(205, 242, 255, 0.34)';
      ctx.fillText('LEE TAE YONG', centerX, height * 0.5);
    }

    // Bottom subtle sub-label
    ctx.font = '500 18px "Outfit", "Noto Sans KR", sans-serif';
    ctx.letterSpacing = '5px';
    ctx.fillStyle = primary
      ? 'rgba(170, 234, 255, 0.80)'
      : 'rgba(140, 215, 255, 0.32)';
    ctx.fillText('ARTIST PORTFOLIO', centerX, height * 0.582);

    // Corner framing brackets around the nameplate
    if (primary) {
      const bx = width * 0.22;
      const byTop = height * 0.39;
      const byBot = height * 0.61;
      const len = 24;
      ctx.strokeStyle = 'rgba(130, 238, 255, 0.92)';
      ctx.lineWidth = 3;
      const bracket = (x: number, y: number, dx: number, dy: number) => {
        ctx.beginPath();
        ctx.moveTo(x + dx * len, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + dy * len);
        ctx.stroke();
      };
      bracket(centerX - bx, byTop, 1, 1);
      bracket(centerX + bx, byTop, -1, 1);
      bracket(centerX - bx, byBot, 1, -1);
      bracket(centerX + bx, byBot, -1, -1);
    }

    ctx.restore();
  };

  // Primary front-facing nameplate at u = 0.5
  drawIdentityStamp(width * 0.5, true);
  // Subtle mirrored back-hemisphere stamp across the seam (u = 0 & u = 1)
  drawIdentityStamp(0, false);
  drawIdentityStamp(width, false);
}

const GLITCH_SPHERE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uGlitch;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying float vSliceGlitch;
  varying float vLocalY;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  void main() {
    vUv = uv;
    vLocalY = position.y;
    vec3 pos = position;

    // Quantized time clock for crisp digital error stepping
    float tStep = floor(uTime * 18.0);
    float bandIdx = floor((pos.y + 2.0) * 9.5 + hash11(tStep) * 3.0);
    float bandRnd = hash11(bandIdx + tStep * 0.37);

    // Horizontal slice displacement strictly during active glitch bursts
    float sliceMask = step(0.76 - uGlitch * 0.34, bandRnd) * uGlitch;
    float shiftSign = (hash11(bandIdx * 3.1 + tStep) - 0.5) * 2.0;
    float shiftAmt = sliceMask * shiftSign * (0.09 + 0.18 * uGlitch);

    pos.x += shiftAmt;
    pos.z += shiftAmt * 0.45 * (hash11(bandIdx + tStep * 1.7) - 0.5);

    // Localized jagged vertex spike glitches on strong error bursts
    float spikeRnd = hash11(floor(pos.x * 8.0) * 13.7 + floor(pos.y * 8.0) * 7.3 + tStep);
    float spikeMask = step(0.955 - uGlitch * 0.055, spikeRnd) * uGlitch;
    pos += normal * spikeMask * 0.16;

    vSliceGlitch = sliceMask + spikeMask * 0.7;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const GLITCH_SPHERE_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uGlitch;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying float vSliceGlitch;
  varying float vLocalY;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    float tFast = floor(uTime * 22.0);
    float tMed = floor(uTime * 9.0);

    // Horizontal scanline tearing bands
    float rowId = floor(vUv.y * 54.0);
    float rowRnd = hash12(vec2(rowId, tFast));
    float tearTrigger = step(0.84 - uGlitch * 0.42, rowRnd) * uGlitch;
    float tearShift = (hash12(vec2(rowId + 7.1, tFast)) - 0.5) * 0.075 * tearTrigger;

    // Digital block corruption cells
    vec2 blockCell = floor(vUv * vec2(26.0, 16.0));
    float blockRnd = hash12(blockCell + vec2(tMed * 0.73, tFast * 0.19));
    float blockTear = step(0.935 - uGlitch * 0.14, blockRnd) * uGlitch;
    vec2 blockShift = vec2(
      (hash12(blockCell + tFast) - 0.5) * 0.09,
      (hash12(blockCell + tMed + 11.0) - 0.5) * 0.03
    ) * blockTear;

    vec2 baseUv = vUv + vec2(tearShift, 0.0) + blockShift;
    baseUv.x = fract(baseUv.x);
    baseUv.y = clamp(baseUv.y, 0.002, 0.998);

    // Chromatic RGB channel separation (subtle ambient + sharp glitch split)
    float chromaOffset = (0.0018 + uGlitch * 0.015 + vSliceGlitch * 0.014);
    vec2 uvR = vec2(fract(baseUv.x + chromaOffset), baseUv.y);
    vec2 uvG = baseUv;
    vec2 uvB = vec2(fract(baseUv.x - chromaOffset), baseUv.y);

    vec3 texColor;
    texColor.r = texture2D(uMap, uvR).r;
    texColor.g = texture2D(uMap, uvG).g;
    texColor.b = texture2D(uMap, uvB).b;

    // Moving digital scanline & high-frequency interference bars
    float scanline = sin(vUv.y * 260.0 + uTime * 9.0) * 0.5 + 0.5;
    float scanMod = mix(0.90, 1.07, scanline);
    texColor *= scanMod;

    // Occasional bright cyan/magenta corrupted data block flash
    if (blockTear > 0.25) {
      float flashPick = hash12(blockCell + tFast * 1.3);
      vec3 errTint = flashPick > 0.5
        ? vec3(0.32, 0.94, 1.0)
        : vec3(1.0, 0.28, 0.64);
      texColor = mix(texColor, errTint, 0.45 * blockTear);
    }

    // Crisp signal drop / flicker horizontal line
    float barY = fract(uTime * 0.42);
    float scanSweep = exp(-abs(vUv.y - barY) * 58.0) * (0.28 + uGlitch * 0.55);
    texColor += vec3(0.36, 0.88, 1.0) * scanSweep;

    // 3D volumetric glass-orb Fresnel rim & top-right sunlit specular
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.35);

    vec3 lightDir = normalize(vec3(0.55, 0.72, 0.65));
    vec3 halfVec = normalize(lightDir + V);
    float spec = pow(max(dot(N, halfVec), 0.0), 42.0);

    vec3 rimColor = mix(vec3(0.45, 0.90, 1.0), vec3(0.95, 0.38, 0.74), uGlitch * 0.35);
    vec3 finalColor = texColor + rimColor * fresnel * 0.78 + vec3(0.88, 0.97, 1.0) * spec * 0.48;

    // Subtle glitch static grain strictly on the sphere surface
    float staticNoise = (hash12(vUv * 420.0 + tFast) - 0.5) * (0.04 + uGlitch * 0.16);
    finalColor += staticNoise;

    // High-clarity digital holographic alpha (opaque enough for crisp text, luminous at edges)
    float alpha = mix(0.92, 0.99, fresnel);
    // Tiny alpha dropout strips during heavy error spikes for authentic glitch feel
    float dropStrip = step(0.94, hash12(vec2(floor(vUv.y * 36.0), tFast))) * uGlitch;
    alpha *= (1.0 - dropStrip * 0.38);

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const WIRE_GLITCH_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uGlitch;
  varying float vNoise;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  void main() {
    vec3 pos = position;
    float tStep = floor(uTime * 16.0);
    float band = floor((pos.y + 2.0) * 6.0);
    float rnd = hash11(band + tStep * 0.53);
    float burst = step(0.72 - uGlitch * 0.38, rnd) * uGlitch;
    float shift = (hash11(band * 2.7 + tStep) - 0.5) * 0.32 * burst;
    pos.x += shift;
    pos += normalize(position) * burst * 0.08;
    vNoise = burst;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const WIRE_GLITCH_FRAGMENT = /* glsl */ `
  uniform float uGlitch;
  varying float vNoise;

  void main() {
    vec3 col = mix(vec3(0.42, 0.88, 1.0), vec3(1.0, 0.35, 0.72), vNoise * 0.65);
    float alpha = 0.16 + uGlitch * 0.24 + vNoise * 0.32;
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface GlitchSphereHandle {
  group: THREE.Group;
  orbitRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  update: (elapsed: number, motionScale: number) => void;
  refreshTypography: () => void;
  dispose: () => void;
}

/**
 * Multi-part 3D Glitching Digital Sphere centerpiece ("LEE TAE YONG").
 * Glitch shader and vertex-error bursts are isolated exclusively to this sphere assembly.
 */
export function buildGlitchCenterpieceSphere(
  maxAnisotropy: number,
): GlitchSphereHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const radius = 1.52;

  // High-DPI equirectangular canvas texture with "LEE TAE YONG" centered on front equator
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  drawGlitchSphereCanvas(canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  disposables.push(texture);

  // 1. Primary 3D Glitching Sphere (phiStart = -PI/2 puts u = 0.5 directly facing +Z camera)
  const sphereGeo = new THREE.SphereGeometry(
    radius,
    64,
    48,
    -Math.PI * 0.5,
    Math.PI * 2,
  );
  disposables.push(sphereGeo);

  const sphereMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uGlitch: { value: 0 },
    },
    vertexShader: GLITCH_SPHERE_VERTEX,
    fragmentShader: GLITCH_SPHERE_FRAGMENT,
    transparent: true,
    depthWrite: true,
  });
  disposables.push(sphereMat);

  const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
  sphereMesh.renderOrder = 3;
  group.add(sphereMesh);

  // 2. Inner glowing luminous core visible subtly when glitch alpha-strips open up
  const coreGeo = new THREE.SphereGeometry(radius * 0.86, 24, 18);
  disposables.push(coreGeo);
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#27b4ff'),
    transparent: true,
    opacity: 0.32,
    wireframe: true,
  });
  disposables.push(coreMat);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 2;
  group.add(coreMesh);

  // 3. Outer glitching geodesic wireframe error cage
  const cageGeo = new THREE.IcosahedronGeometry(radius + 0.13, 2);
  disposables.push(cageGeo);
  const cageMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uGlitch: { value: 0 },
    },
    vertexShader: WIRE_GLITCH_VERTEX,
    fragmentShader: WIRE_GLITCH_FRAGMENT,
    wireframe: true,
    transparent: true,
    depthWrite: false,
  });
  disposables.push(cageMat);
  const cageMesh = new THREE.Mesh(cageGeo, cageMat);
  cageMesh.renderOrder = 4;
  group.add(cageMesh);

  // 4. Precision metallic-cyan orbital meridian rings framing the glitch sphere
  const outerRingGeo = new THREE.TorusGeometry(2.24, 0.012, 12, 128);
  disposables.push(outerRingGeo);
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7de0ff'),
    emissive: new THREE.Color('#1982d1'),
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  disposables.push(outerRingMat);
  const orbitRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  orbitRing.rotation.set(Math.PI * 0.43, 0.18, 0);
  group.add(orbitRing);

  const innerRingGeo = new THREE.TorusGeometry(1.92, 0.009, 12, 112);
  disposables.push(innerRingGeo);
  const innerRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8f2ff'),
    emissive: new THREE.Color('#2ca8ff'),
    emissiveIntensity: 0.35,
    metalness: 0.82,
    roughness: 0.24,
    transparent: true,
    opacity: 0.5,
  });
  disposables.push(innerRingMat);
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.rotation.set(-Math.PI * 0.37, -0.24, 0.15);
  group.add(innerRing);

  // 5. Partial broken error-arc ring that snaps erratically on glitch bursts
  const arcGeo = new THREE.TorusGeometry(1.76, 0.015, 8, 48, Math.PI * 0.68);
  disposables.push(arcGeo);
  const arcMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#5ef0ff'),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  disposables.push(arcMat);
  const errorArc = new THREE.Mesh(arcGeo, arcMat);
  errorArc.rotation.set(0.32, 0.4, 0.2);
  group.add(errorArc);

  return {
    group,
    orbitRing,
    innerRing,
    update: (elapsed: number, motionScale: number) => {
      // Rhythmic + erratic error burst envelope so the sphere alternates between
      // calm crisp readability and unmistakable digital signal-error glitches
      const cycleA = Math.sin(elapsed * 2.1) * Math.sin(elapsed * 5.7 + 0.8);
      const cycleB = Math.sin(elapsed * 11.3 + 2.4);
      const burstA = Math.max(0, cycleA - 0.36) * 2.1;
      const burstB = Math.max(0, cycleB - 0.72) * 1.9;
      const microFlicker =
        Math.sin(elapsed * 37.0) > 0.86 ? 0.22 : 0.03;

      const glitchIntensity =
        Math.min(1.0, burstA + burstB + microFlicker) * motionScale;

      sphereMat.uniforms.uTime.value = elapsed;
      sphereMat.uniforms.uGlitch.value = glitchIntensity;

      cageMat.uniforms.uTime.value = elapsed;
      cageMat.uniforms.uGlitch.value = glitchIntensity;

      // Subtle core & error-arc digital rotation/jitter
      coreMesh.rotation.y = elapsed * 0.22 * motionScale;
      coreMesh.rotation.x = Math.sin(elapsed * 0.4) * 0.2 * motionScale;

      cageMesh.rotation.y = -elapsed * 0.14 * motionScale;
      if (glitchIntensity > 0.32) {
        const snap = Math.sin(Math.floor(elapsed * 24.0) * 19.3);
        sphereMesh.position.x = snap * 0.045 * glitchIntensity;
        cageMesh.rotation.z = snap * 0.12 * glitchIntensity;
        errorArc.rotation.z = elapsed * 0.9 + snap * 0.7;
        arcMat.opacity = 0.85;
      } else {
        sphereMesh.position.x = 0;
        cageMesh.rotation.z = 0;
        errorArc.rotation.z = elapsed * 0.38 * motionScale;
        arcMat.opacity = 0.32;
      }
    },
    refreshTypography: () => {
      drawGlitchSphereCanvas(canvas);
      texture.needsUpdate = true;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
