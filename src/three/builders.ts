import * as THREE from 'three';
import { SpatialWindowConfig } from '../types/portfolio';
import {
  createCenterTitleTexture,
  createDistantWindowTexture,
  createMenuWindowTexture,
  createSoftParticleTexture,
  drawCenterTitleCanvas,
  drawMenuWindowCanvas,
} from './proceduralTextures';

/**
 * Computes a point (x, z) along a concave cylindrical arc facing +Z (wrapping gently toward the viewer).
 * At u = 0.5 (center), x = 0 and z = zOffset.
 * Toward the left/right edges (u = 0 or u = 1), z curves forward toward +Z.
 */
function sampleCurveXZ(
  arcWidth: number,
  radius: number,
  tCentered: number, // -0.5 to +0.5
  radialOffset = 0,
): { x: number; z: number; angle: number } {
  const arcAngle = arcWidth / radius;
  const angle = tCentered * arcAngle;
  const r = radius - radialOffset;
  const x = Math.sin(angle) * r;
  const z = radius - Math.cos(angle) * r;
  return { x, z, angle };
}

/**
 * Builds a smooth concave curved PlaneGeometry with clean UVs and outward (+Z) normals.
 */
function createCurvedSurfaceGeometry(
  arcWidth: number,
  height: number,
  radius: number,
  radialOffset = 0,
  segmentsX = 32,
  segmentsY = 6,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(arcWidth, height, segmentsX, segmentsY);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const tCentered = px / arcWidth;
    const { x, z } = sampleCurveXZ(arcWidth, radius, tCentered, radialOffset);
    pos.setXYZ(i, x, py, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a true 3D curved optical glass slab with front curved face, back curved face,
 * and closed top, bottom, left, and right perimeter walls.
 */
function createCurvedSlabGeometry(
  arcWidth: number,
  height: number,
  thickness: number,
  radius: number,
  segmentsX = 32,
): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const halfT = thickness * 0.5;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushVertex = (x: number, y: number, z: number, u: number, v: number) => {
    positions.push(x, y, z);
    uvs.push(u, v);
    return positions.length / 3 - 1;
  };

  // Helper to build a curved quad strip between two rings of (segmentsX + 1) points
  const addStrip = (
    topRow: Array<[number, number, number]>,
    botRow: Array<[number, number, number]>,
    flip = false,
  ) => {
    const startIdx = positions.length / 3;
    for (let i = 0; i <= segmentsX; i++) {
      const u = i / segmentsX;
      pushVertex(topRow[i][0], topRow[i][1], topRow[i][2], u, 1);
      pushVertex(botRow[i][0], botRow[i][1], botRow[i][2], u, 0);
    }
    for (let i = 0; i < segmentsX; i++) {
      const a = startIdx + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (!flip) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  };

  const frontTop: Array<[number, number, number]> = [];
  const frontBot: Array<[number, number, number]> = [];
  const backTop: Array<[number, number, number]> = [];
  const backBot: Array<[number, number, number]> = [];

  for (let i = 0; i <= segmentsX; i++) {
    const t = i / segmentsX - 0.5;
    const f = sampleCurveXZ(arcWidth, radius, t, halfT);
    const b = sampleCurveXZ(arcWidth, radius, t, -halfT);
    frontTop.push([f.x, halfH, f.z]);
    frontBot.push([f.x, -halfH, f.z]);
    backTop.push([b.x, halfH, b.z]);
    backBot.push([b.x, -halfH, b.z]);
  }

  // Front face (+Z inward concave), Back face (-Z), Top rim, Bottom rim
  addStrip(frontTop, frontBot, false);
  addStrip(backTop, backBot, true);
  addStrip(backTop, frontTop, false);
  addStrip(frontBot, backBot, false);

  // Left cap (i = 0)
  const l0 = pushVertex(...backTop[0], 0, 1);
  const l1 = pushVertex(...backBot[0], 0, 0);
  const l2 = pushVertex(...frontTop[0], 1, 1);
  const l3 = pushVertex(...frontBot[0], 1, 0);
  indices.push(l0, l1, l2, l1, l3, l2);

  // Right cap (i = segmentsX)
  const last = segmentsX;
  const r0 = pushVertex(...frontTop[last], 0, 1);
  const r1 = pushVertex(...frontBot[last], 0, 0);
  const r2 = pushVertex(...backTop[last], 1, 1);
  const r3 = pushVertex(...backBot[last], 1, 0);
  indices.push(r0, r1, r2, r1, r3, r2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek curved cylindrical tube rail matching the window's exact arc.
 */
function createCurvedRailGeometry(
  arcWidth: number,
  radius: number,
  tubeRadius: number,
  yPos: number,
  radialOffset = 0,
  segments = 32,
): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments - 0.5;
    const { x, z } = sampleCurveXZ(arcWidth, radius, t, radialOffset);
    points.push(new THREE.Vector3(x, yPos, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, segments, tubeRadius, 10, false);
}

/**
 * Builds a crisp glowing curved border outline around a curved window face.
 */
function createCurvedOutlineGeometry(
  arcWidth: number,
  height: number,
  radius: number,
  radialOffset = 0,
  segments = 32,
): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const pts: number[] = [];

  // Top curved edge (left -> right)
  for (let i = 0; i < segments; i++) {
    const a = sampleCurveXZ(arcWidth, radius, i / segments - 0.5, radialOffset);
    const b = sampleCurveXZ(arcWidth, radius, (i + 1) / segments - 0.5, radialOffset);
    pts.push(a.x, halfH, a.z, b.x, halfH, b.z);
  }
  // Bottom curved edge (left -> right)
  for (let i = 0; i < segments; i++) {
    const a = sampleCurveXZ(arcWidth, radius, i / segments - 0.5, radialOffset);
    const b = sampleCurveXZ(arcWidth, radius, (i + 1) / segments - 0.5, radialOffset);
    pts.push(a.x, -halfH, a.z, b.x, -halfH, b.z);
  }
  // Left & Right vertical edges
  const left = sampleCurveXZ(arcWidth, radius, -0.5, radialOffset);
  const right = sampleCurveXZ(arcWidth, radius, 0.5, radialOffset);
  pts.push(left.x, -halfH, left.z, left.x, halfH, left.z);
  pts.push(right.x, -halfH, right.z, right.x, halfH, right.z);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

export interface CenterpieceHandle {
  group: THREE.Group;
  orbitRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  refreshTypography: () => void;
  dispose: () => void;
}

/**
 * Multi-part sculptural curved 3D crystal monolith displaying "LEE TAE YONG" at the center of the space.
 */
export function buildCenterpieceMonolith(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): CenterpieceHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const width = 5.5;
  const height = 1.72;
  const depth = 0.085;
  const curveRadius = 11.2;

  // 1. Primary curved optical crystal glass slab
  const slabGeo = createCurvedSlabGeometry(width, height, depth, curveRadius, 40);
  disposables.push(slabGeo);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dff3ff'),
    metalness: 0.05,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.92,
    ior: 1.48,
    thickness: 0.65,
    attenuationColor: new THREE.Color('#8cd2ff'),
    attenuationDistance: 4.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.32,
    iridescenceIOR: 1.3,
    envMapIntensity: 1.35,
    depthWrite: false,
  });
  disposables.push(glassMat);

  const slabMesh = new THREE.Mesh(slabGeo, glassMat);
  slabMesh.renderOrder = 2;
  group.add(slabMesh);

  // 2. Curved high-DPI engraved Gothic typography surface on the front face
  const { canvas, texture } = createCenterTitleTexture(maxAnisotropy);
  disposables.push(texture);

  const faceGeo = createCurvedSurfaceGeometry(
    width - 0.06,
    height - 0.06,
    curveRadius,
    depth * 0.5 + 0.014,
    40,
    4,
  );
  disposables.push(faceGeo);

  const faceMat = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    opacity: 0.98,
    roughness: 0.18,
    metalness: 0.12,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    depthWrite: false,
  });
  disposables.push(faceMat);

  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.renderOrder = 4;
  group.add(frontFace);

  // 3. Curved depth-offset backing glass echo plane (reveals 3D curved depth during orbit)
  const backGeo = createCurvedSurfaceGeometry(
    width + 0.22,
    height + 0.18,
    curveRadius,
    -0.18,
    36,
    4,
  );
  disposables.push(backGeo);

  const backMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b6e2ff'),
    transparent: true,
    opacity: 0.22,
    roughness: 0.24,
    metalness: 0.15,
    clearcoat: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(backMat);

  const backPane = new THREE.Mesh(backGeo, backMat);
  backPane.renderOrder = 1;
  group.add(backPane);

  // 4. Precision-machined curved brushed platinum top & bottom architectural rails
  const railMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eef7ff'),
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.4,
  });
  disposables.push(railMat);

  const topRailGeo = createCurvedRailGeometry(
    width + 0.26,
    curveRadius,
    0.018,
    height * 0.5 + 0.042,
    0,
    40,
  );
  disposables.push(topRailGeo);
  group.add(new THREE.Mesh(topRailGeo, railMat));

  const bottomRailGeo = createCurvedRailGeometry(
    width + 0.26,
    curveRadius,
    0.018,
    -height * 0.5 - 0.042,
    0,
    40,
  );
  disposables.push(bottomRailGeo);
  group.add(new THREE.Mesh(bottomRailGeo, railMat));

  // 5. Four anodized corner clasp prisms aligned to the curved corners
  const claspMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#95c8f0'),
    metalness: 0.86,
    roughness: 0.24,
    envMapIntensity: 1.25,
  });
  disposables.push(claspMat);

  const claspGeo = new THREE.BoxGeometry(0.1, 0.1, 0.16);
  disposables.push(claspGeo);

  const cornerT: Array<[number, number]> = [
    [-0.5, height * 0.5 + 0.042],
    [0.5, height * 0.5 + 0.042],
    [-0.5, -height * 0.5 - 0.042],
    [0.5, -height * 0.5 - 0.042],
  ];
  for (const [t, cy] of cornerT) {
    const pt = sampleCurveXZ(width + 0.06, curveRadius, t, 0);
    const clasp = new THREE.Mesh(claspGeo, claspMat);
    clasp.position.set(pt.x, cy, pt.z);
    clasp.rotation.y = -pt.angle;
    group.add(clasp);
  }

  // 6. Luminous curved perimeter outline
  const edgeGeo = createCurvedOutlineGeometry(
    width,
    height,
    curveRadius,
    depth * 0.5 + 0.018,
    40,
  );
  disposables.push(edgeGeo);
  const edgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#ffffff'),
    transparent: true,
    opacity: 0.65,
  });
  disposables.push(edgeMat);
  const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
  edgeLines.renderOrder = 5;
  group.add(edgeLines);

  // 7. Delicate orbital gallery meridian rings framing the centerpiece
  const outerRingGeo = new THREE.TorusGeometry(3.45, 0.008, 12, 128);
  disposables.push(outerRingGeo);
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.78,
    roughness: 0.2,
    transparent: true,
    opacity: 0.42,
  });
  disposables.push(outerRingMat);
  const orbitRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  orbitRing.rotation.set(Math.PI * 0.44, 0.12, 0);
  orbitRing.position.z = -0.35;
  group.add(orbitRing);

  const innerRingGeo = new THREE.TorusGeometry(2.75, 0.006, 12, 112);
  disposables.push(innerRingGeo);
  const innerRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c7eaff'),
    metalness: 0.82,
    roughness: 0.22,
    transparent: true,
    opacity: 0.34,
  });
  disposables.push(innerRingMat);
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.rotation.set(-Math.PI * 0.38, -0.22, 0.1);
  innerRing.position.z = -0.45;
  group.add(innerRing);

  return {
    group,
    orbitRing,
    innerRing,
    refreshTypography: () => {
      drawCenterTitleCanvas(canvas);
      texture.needsUpdate = true;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface MenuWindowHandle {
  config: SpatialWindowConfig;
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  edgeMaterial: THREE.LineBasicMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
  setHighlighted: (highlighted: boolean) => void;
  refreshTypography: () => void;
  dispose: () => void;
}

/**
 * Multi-part Minority Report–inspired CURVED floating spatial glass window
 * for Bio / Works / Statement / Contact.
 */
export function buildFloatingMenuWindow(
  config: SpatialWindowConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): MenuWindowHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const [w, h] = config.size;
  const thickness = 0.06;
  // Pronounced, graceful concave Minority Report glass curvature
  const curveRadius = 4.35;

  group.position.set(...config.position);
  group.rotation.set(...config.rotation);

  // 1. Primary 3D curved sky-glass pane
  const paneGeo = createCurvedSlabGeometry(w, h, thickness, curveRadius, 32);
  disposables.push(paneGeo);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c447a').lerp(new THREE.Color(config.tintHex), 0.25),
    metalness: 0.12,
    roughness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.42,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 0.84,
    ior: 1.48,
    thickness: 0.45,
    attenuationColor: new THREE.Color('#1988e0'),
    attenuationDistance: 3.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: 0.42,
    iridescenceIOR: 1.36,
    envMapIntensity: 1.3,
    depthWrite: false,
  });
  disposables.push(glassMaterial);

  const glassMesh = new THREE.Mesh(paneGeo, glassMaterial);
  glassMesh.renderOrder = 3;
  group.add(glassMesh);

  // 2. Curved high-DPI self-illuminated digital HUD interface surface
  const { canvas, texture } = createMenuWindowTexture(config, maxAnisotropy);
  disposables.push(texture);

  const faceGeo = createCurvedSurfaceGeometry(
    w - 0.04,
    h - 0.04,
    curveRadius,
    thickness * 0.5 + 0.014,
    32,
    4,
  );
  disposables.push(faceGeo);

  const faceMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color('#c8f2ff'),
    emissiveIntensity: 0.48,
    transparent: true,
    opacity: 0.96,
    roughness: 0.16,
    metalness: 0.15,
    envMapIntensity: 0.75,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    depthWrite: false,
  });
  disposables.push(faceMat);

  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.renderOrder = 6;
  group.add(frontFace);

  // 3. Curved offset rear holographic projection echo sheet
  const backSheetGeo = createCurvedSurfaceGeometry(
    w + 0.1,
    h + 0.08,
    curveRadius,
    -0.14,
    28,
    4,
  );
  disposables.push(backSheetGeo);

  const backSheetMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#28a8ff'),
    emissive: new THREE.Color('#0c5ca8'),
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.18,
    roughness: 0.22,
    metalness: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(backSheetMat);

  const backSheet = new THREE.Mesh(backSheetGeo, backSheetMat);
  backSheet.renderOrder = 2;
  group.add(backSheet);

  // 4. Curved anodized dark-titanium top & bottom digital frame rails
  const barMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#173f69'),
    emissive: new THREE.Color('#0c4f8a'),
    emissiveIntensity: 0.22,
    metalness: 0.88,
    roughness: 0.22,
    envMapIntensity: 1.4,
  });
  disposables.push(barMat);

  const topRailGeo = createCurvedRailGeometry(
    w + 0.09,
    curveRadius,
    0.016,
    h * 0.5 + 0.024,
    0,
    32,
  );
  disposables.push(topRailGeo);
  group.add(new THREE.Mesh(topRailGeo, barMat));

  const bottomRailGeo = createCurvedRailGeometry(
    w + 0.09,
    curveRadius,
    0.016,
    -h * 0.5 - 0.024,
    0,
    32,
  );
  disposables.push(bottomRailGeo);
  group.add(new THREE.Mesh(bottomRailGeo, barMat));

  // 5. Four glowing cyan emitter corner nodes tangent to the curved window edges
  const nodeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5ce0ff'),
    emissive: new THREE.Color('#25b7ff'),
    emissiveIntensity: 0.72,
    metalness: 0.65,
    roughness: 0.2,
  });
  disposables.push(nodeMat);

  const nodeGeo = new THREE.BoxGeometry(0.068, 0.068, 0.1);
  disposables.push(nodeGeo);

  const cornerT: Array<[number, number]> = [
    [-0.5, h * 0.5 + 0.024],
    [0.5, h * 0.5 + 0.024],
    [-0.5, -h * 0.5 - 0.024],
    [0.5, -h * 0.5 - 0.024],
  ];
  for (const [t, cy] of cornerT) {
    const pt = sampleCurveXZ(w + 0.04, curveRadius, t, 0);
    const node = new THREE.Mesh(nodeGeo, nodeMat);
    node.position.set(pt.x, cy, pt.z);
    node.rotation.y = -pt.angle;
    group.add(node);
  }

  // 6. Luminous electric-cyan curved perimeter outline that brightens on hover / focus
  const edgeGeo = createCurvedOutlineGeometry(
    w,
    h,
    curveRadius,
    thickness * 0.5 + 0.018,
    32,
  );
  disposables.push(edgeGeo);

  const edgeMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color('#7eeaff'),
    transparent: true,
    opacity: 0.68,
  });
  disposables.push(edgeMaterial);
  const edgeMesh = new THREE.LineSegments(edgeGeo, edgeMaterial);
  edgeMesh.renderOrder = 7;
  group.add(edgeMesh);

  // 7. Curved invisible raycast proxy on layer 1 for accurate hover & click picking
  const hitGeo = createCurvedSlabGeometry(w + 0.14, h + 0.14, 0.26, curveRadius, 12);
  disposables.push(hitGeo);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hitMat);
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.layers.set(1);
  hitProxy.userData.menuId = config.id;
  group.add(hitProxy);

  let currentHighlighted = false;

  return {
    config,
    group,
    hitProxy,
    edgeMaterial,
    glassMaterial,
    setHighlighted: (highlighted: boolean) => {
      if (currentHighlighted === highlighted) return;
      currentHighlighted = highlighted;
      drawMenuWindowCanvas(canvas, config, highlighted);
      texture.needsUpdate = true;
    },
    refreshTypography: () => {
      drawMenuWindowCanvas(canvas, config, currentHighlighted);
      texture.needsUpdate = true;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface DistantWindowDatum {
  basePosition: THREE.Vector3;
  baseRotation: THREE.Euler;
  scale: THREE.Vector3;
  phase: number;
  speed: number;
  amplitude: number;
}

export interface DistantWindowFieldHandle {
  group: THREE.Group;
  paneMesh: THREE.InstancedMesh;
  frameMesh: THREE.InstancedMesh;
  items: DistantWindowDatum[];
  dispose: () => void;
}

/**
 * Deterministic pseudo-random helper so the distant architectural window field
 * has a thoughtfully balanced, repeatable spatial composition.
 */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds 44 distant small CURVED floating spatial windows receding into the sky-blue horizon fog
 * using InstancedMesh for optimal draw-call performance.
 */
export function buildDistantWindowField(maxAnisotropy: number): DistantWindowFieldHandle {
  const count = 44;
  const rand = seededRandom(202607);
  const group = new THREE.Group();

  // Subtly curved unit window geometry echoed across all 44 distant panes
  const distantRadius = 2.1;
  const paneGeo = createCurvedSurfaceGeometry(1, 1, distantRadius, 0.012, 12, 2);
  const paneTex = createDistantWindowTexture(maxAnisotropy);
  const paneMat = new THREE.MeshStandardMaterial({
    map: paneTex,
    emissiveMap: paneTex,
    emissive: new THREE.Color('#78dcff'),
    emissiveIntensity: 0.36,
    transparent: true,
    opacity: 0.62,
    roughness: 0.18,
    metalness: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Matching curved digital frame thickness silhouette
  const frameGeo = createCurvedSlabGeometry(1.03, 1.03, 0.022, distantRadius, 12);
  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2c8ed6'),
    emissive: new THREE.Color('#135896'),
    emissiveIntensity: 0.25,
    metalness: 0.78,
    roughness: 0.22,
    transparent: true,
    opacity: 0.32,
  });

  const paneMesh = new THREE.InstancedMesh(paneGeo, paneMat, count);
  const frameMesh = new THREE.InstancedMesh(frameGeo, frameMat, count);
  paneMesh.frustumCulled = false;
  frameMesh.frustumCulled = false;
  paneMesh.renderOrder = 1;
  frameMesh.renderOrder = 1;

  const items: DistantWindowDatum[] = [];
  const dummyMatrix = new THREE.Matrix4();
  const dummyQuat = new THREE.Quaternion();
  const dummyColor = new THREE.Color();

  const palette = ['#b8f0ff', '#7ce0ff', '#5bc7ff', '#9ce8ff', '#45b2f8'];

  for (let i = 0; i < count; i++) {
    const layerT = i / count;
    const z = -6.5 - layerT * 34 - rand() * 5;
    const spreadX = 11 + Math.abs(z) * 0.72;
    const spreadY = 6.5 + Math.abs(z) * 0.42;

    let x = (rand() - 0.5) * 2 * spreadX;
    let y = (rand() - 0.5) * 2 * spreadY;

    if (Math.abs(x) < 4.2 && Math.abs(y) < 2.2 && z > -16) {
      x += x >= 0 ? 4.8 : -4.8;
    }

    const widthScale = 0.65 + rand() * 1.15;
    const aspect = 0.58 + rand() * 0.65;
    const heightScale = widthScale * aspect;

    const yaw = -Math.atan2(x, Math.abs(z) + 12) * 0.55 + (rand() - 0.5) * 0.28;
    const pitch = (rand() - 0.5) * 0.16;
    const roll = (rand() - 0.5) * 0.08;

    const basePosition = new THREE.Vector3(x, y, z);
    const baseRotation = new THREE.Euler(pitch, yaw, roll);
    const scale = new THREE.Vector3(widthScale, heightScale, 1);

    items.push({
      basePosition,
      baseRotation,
      scale,
      phase: rand() * Math.PI * 2,
      speed: 0.35 + rand() * 0.45,
      amplitude: 0.12 + rand() * 0.24,
    });

    dummyQuat.setFromEuler(baseRotation);
    dummyMatrix.compose(basePosition, dummyQuat, scale);
    paneMesh.setMatrixAt(i, dummyMatrix);
    frameMesh.setMatrixAt(i, dummyMatrix);

    dummyColor.set(palette[i % palette.length]);
    paneMesh.setColorAt(i, dummyColor);
    frameMesh.setColorAt(i, dummyColor);
  }

  paneMesh.instanceMatrix.needsUpdate = true;
  frameMesh.instanceMatrix.needsUpdate = true;
  if (paneMesh.instanceColor) paneMesh.instanceColor.needsUpdate = true;
  if (frameMesh.instanceColor) frameMesh.instanceColor.needsUpdate = true;

  paneMesh.computeBoundingSphere();
  frameMesh.computeBoundingSphere();

  group.add(frameMesh);
  group.add(paneMesh);

  return {
    group,
    paneMesh,
    frameMesh,
    items,
    dispose: () => {
      paneGeo.dispose();
      paneTex.dispose();
      paneMat.dispose();
      frameGeo.dispose();
      frameMat.dispose();
    },
  };
}

export interface AtmosphericElementsHandle {
  group: THREE.Group;
  particles: THREE.Points;
  horizonArcs: THREE.Group;
  dispose: () => void;
}

/**
 * Floating sunlit atmospheric sky motes and subtle spatial horizon arcs for depth perception.
 */
export function buildAtmosphericSpaceElements(): AtmosphericElementsHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const particleCount = 190;
  const rand = seededRandom(88421);
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (rand() - 0.5) * 44;
    positions[i * 3 + 1] = (rand() - 0.5) * 24;
    positions[i * 3 + 2] = 6 - rand() * 44;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  disposables.push(particleGeo);

  const spriteTex = createSoftParticleTexture();
  disposables.push(spriteTex);

  const particleMat = new THREE.PointsMaterial({
    map: spriteTex,
    color: new THREE.Color('#ffffff'),
    size: 0.24,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  disposables.push(particleMat);

  const particles = new THREE.Points(particleGeo, particleMat);
  particles.renderOrder = 0;
  group.add(particles);

  const horizonArcs = new THREE.Group();
  horizonArcs.position.set(0, -4.4, -1.5);

  const ringRadii = [5.8, 9.6, 14.8];
  ringRadii.forEach((radius, idx) => {
    const ringGeo = new THREE.TorusGeometry(radius, 0.008, 8, 128);
    ringGeo.rotateX(Math.PI / 2);
    disposables.push(ringGeo);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.26 - idx * 0.06,
      depthWrite: false,
    });
    disposables.push(ringMat);

    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    horizonArcs.add(ringMesh);
  });

  group.add(horizonArcs);

  return {
    group,
    particles,
    horizonArcs,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
