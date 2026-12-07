import * as THREE from 'three';

export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

/**
 * Builds a luminous 3D sky-blue gradient atmosphere sphere with smooth zenith-to-horizon-to-nadir
 * transitions, gentle sunlit scattering, and subtle drifting atmospheric light veils.
 */
export function createSkyGradientDome(): SkyDomeHandle {
  const geometry = new THREE.SphereGeometry(95, 48, 32);

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color('#2784dd') },
      uMidSkyColor: { value: new THREE.Color('#74c4fb') },
      uHorizonColor: { value: new THREE.Color('#e6f6ff') },
      uLowerSkyColor: { value: new THREE.Color('#9ad4fa') },
      uNadirColor: { value: new THREE.Color('#53a7e8') },
      uSunDir: { value: new THREE.Vector3(0.32, 0.48, -0.82).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDirection;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDirection = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uLowerSkyColor;
      uniform vec3 uNadirColor;
      uniform vec3 uSunDir;

      varying vec3 vWorldDirection;

      void main() {
        vec3 dir = normalize(vWorldDirection);
        float y = dir.y;

        // Multi-stop vertical 3D sky-blue gradient
        vec3 upper = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.42, max(y, 0.0)));
        upper = mix(upper, uZenithColor, smoothstep(0.32, 0.92, max(y, 0.0)));

        vec3 lower = mix(uHorizonColor, uLowerSkyColor, smoothstep(0.0, 0.36, max(-y, 0.0)));
        lower = mix(lower, uNadirColor, smoothstep(0.28, 0.88, max(-y, 0.0)));

        vec3 skyColor = y >= 0.0 ? upper : lower;

        // Soft volumetric sunlit glow in the deep sky backdrop
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunHalo = pow(sunDot, 4.0) * 0.24 + pow(sunDot, 18.0) * 0.22;
        skyColor += vec3(0.95, 0.99, 1.0) * sunHalo;

        // Subtle sweeping atmospheric light ribbons in 3D space
        float waveA = sin(dir.x * 3.2 + dir.z * 2.1 + uTime * 0.14) * 0.5 + 0.5;
        float waveB = cos(dir.z * 2.8 - dir.y * 4.0 - uTime * 0.10) * 0.5 + 0.5;
        float horizonBand = exp(-abs(y - 0.04) * 5.2);
        skyColor += vec3(0.86, 0.96, 1.0) * (waveA * waveB) * horizonBand * 0.11;

        gl_FragColor = vec4(skyColor, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return {
    mesh,
    material,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
