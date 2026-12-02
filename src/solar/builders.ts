import * as THREE from 'three';
import {
  PLANETS_CONFIG,
  SUN_CONFIG,
  type CelestialBodyConfig,
  type CelestialId,
} from './planetData';
import type { SolarMaterialLibrary } from './materials';

export interface PlanetRuntimeNode {
  config: CelestialBodyConfig;
  orbitGroup: THREE.Group;
  orbitLine: THREE.LineLoop;
  planetRoot: THREE.Group;
  axialTiltGroup: THREE.Group;
  planetMesh: THREE.Mesh;
  cloudsMesh?: THREE.Mesh;
  moonOrbitGroup?: THREE.Group;
  moonMesh?: THREE.Mesh;
  ringMesh?: THREE.Mesh;
  currentAngle: number;
  currentScale: number;
}

export interface SolarSystemSceneGraph {
  solarSystemGroup: THREE.Group;
  sunGroup: THREE.Group;
  sunCoreMesh: THREE.Mesh;
  sunCoronaMesh: THREE.Mesh;
  sunGlowSprite: THREE.Sprite;
  planets: Map<Exclude<CelestialId, 'sun'>, PlanetRuntimeNode>;
  starPoints: THREE.Points;
  brightStarsInstanced: THREE.InstancedMesh;
  asteroidBelt: THREE.InstancedMesh;
  asteroidBaseData: {
    angle: number;
    radius: number;
    yOffset: number;
    speed: number;
    rotX: number;
    rotY: number;
    scale: number;
  }[];
  geometriesToDispose: THREE.BufferGeometry[];
  extraMaterialsToDispose: THREE.Material[];
}

/**
 * Generates radial UV coordinates on RingGeometry so u=0 is innerRadius and u=1 is outerRadius.
 */
function createRadialRingGeometry(
  innerRadius: number,
  outerRadius: number,
  thetaSegments = 96,
): THREE.RingGeometry {
  const geometry = new THREE.RingGeometry(innerRadius, outerRadius, thetaSegments, 1);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const v3 = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const radius = v3.length();
    const u = (radius - innerRadius) / (outerRadius - innerRadius);
    const angle = (Math.atan2(v3.y, v3.x) + Math.PI) / (Math.PI * 2);
    uv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), angle);
  }
  uv.needsUpdate = true;
  return geometry;
}

export function createOrbitRing(
  orbitRadius: number,
  colorHex: string,
  segments = 160,
): { line: THREE.LineLoop; geometry: THREE.BufferGeometry; material: THREE.LineBasicMaterial } {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(theta) * orbitRadius, 0, Math.sin(theta) * orbitRadius));
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.34,
  });
  const line = new THREE.LineLoop(geometry, material);
  line.name = 'Orbit Path';
  return { line, geometry, material };
}

export function createSunNode(materials: SolarMaterialLibrary): {
  sunGroup: THREE.Group;
  sunCoreMesh: THREE.Mesh;
  sunCoronaMesh: THREE.Mesh;
  sunGlowSprite: THREE.Sprite;
  geometries: THREE.BufferGeometry[];
} {
  const sunGroup = new THREE.Group();
  sunGroup.name = 'Sun';

  const coreGeo = new THREE.SphereGeometry(SUN_CONFIG.radius, 64, 48);
  const sunCoreMesh = new THREE.Mesh(coreGeo, materials.sunCore);
  sunCoreMesh.name = 'Sun Surface';
  sunCoreMesh.userData.celestialId = 'sun';
  sunCoreMesh.layers.enable(1);
  sunGroup.add(sunCoreMesh);

  const coronaGeo = new THREE.SphereGeometry(SUN_CONFIG.radius * 1.14, 48, 36);
  const sunCoronaMesh = new THREE.Mesh(coronaGeo, materials.sunCoronaShader);
  sunCoronaMesh.name = 'Sun Corona';
  sunGroup.add(sunCoronaMesh);

  const sunGlowSprite = new THREE.Sprite(materials.sunGlowSprite);
  sunGlowSprite.name = 'Sun Glow Halo';
  sunGlowSprite.scale.set(SUN_CONFIG.radius * 4.4, SUN_CONFIG.radius * 4.4, 1);
  sunGroup.add(sunGlowSprite);

  return {
    sunGroup,
    sunCoreMesh,
    sunCoronaMesh,
    sunGlowSprite,
    geometries: [coreGeo, coronaGeo],
  };
}

export function createPlanetNode(
  config: CelestialBodyConfig,
  materials: SolarMaterialLibrary,
): {
  node: PlanetRuntimeNode;
  geometries: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
} {
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  // 1. Orbit Group: e.g. "Earth Orbit"
  const orbitGroup = new THREE.Group();
  orbitGroup.name = config.orbitNodeName;
  orbitGroup.rotation.x = THREE.MathUtils.degToRad(config.orbitInclinationDeg);

  // Orbit circle line inside Orbit Group
  const orbitRing = createOrbitRing(config.orbitRadius, config.orbitColor);
  orbitGroup.add(orbitRing.line);
  geometries.push(orbitRing.geometry);
  extraMaterials.push(orbitRing.material);

  // 2. Planet Root Group: e.g. "Earth" (Translation & Scaling applied here)
  const planetRoot = new THREE.Group();
  planetRoot.name = config.englishName;
  const initialX = Math.cos(config.initialAngle) * config.orbitRadius;
  const initialZ = Math.sin(config.initialAngle) * config.orbitRadius;
  planetRoot.position.set(initialX, 0, initialZ);
  orbitGroup.add(planetRoot);

  // 3. Axial Tilt Container
  const axialTiltGroup = new THREE.Group();
  axialTiltGroup.name = `${config.englishName} Axial Tilt`;
  axialTiltGroup.rotation.z = THREE.MathUtils.degToRad(config.axialTiltDeg);
  planetRoot.add(axialTiltGroup);

  // 4. Primary Planet SphereGeometry Mesh (Rotation applied here)
  const sphereGeo = new THREE.SphereGeometry(config.radius, 48, 36);
  geometries.push(sphereGeo);

  const planetId = config.id as Exclude<CelestialId, 'sun'>;
  const planetMesh = new THREE.Mesh(sphereGeo, materials.planetMaterials[planetId]);
  planetMesh.name = `${config.englishName} Surface`;
  planetMesh.userData.celestialId = config.id;
  planetMesh.layers.enable(1);
  axialTiltGroup.add(planetMesh);

  let cloudsMesh: THREE.Mesh | undefined;
  if (config.hasClouds) {
    const cloudGeo = new THREE.SphereGeometry(config.radius * 1.022, 48, 36);
    geometries.push(cloudGeo);
    cloudsMesh = new THREE.Mesh(cloudGeo, materials.earthClouds);
    cloudsMesh.name = `${config.englishName} Clouds`;
    axialTiltGroup.add(cloudsMesh);
  }

  let moonOrbitGroup: THREE.Group | undefined;
  let moonMesh: THREE.Mesh | undefined;
  if (config.hasMoon) {
    moonOrbitGroup = new THREE.Group();
    moonOrbitGroup.name = 'Moon Orbit';
    moonOrbitGroup.rotation.z = THREE.MathUtils.degToRad(5.1);
    planetRoot.add(moonOrbitGroup);

    const moonGeo = new THREE.SphereGeometry(config.radius * 0.27, 28, 20);
    geometries.push(moonGeo);
    moonMesh = new THREE.Mesh(moonGeo, materials.moon);
    moonMesh.name = 'Moon';
    moonMesh.position.set(config.radius * 2.15, 0, 0);
    moonOrbitGroup.add(moonMesh);
  }

  let ringMesh: THREE.Mesh | undefined;
  if (config.hasRings && config.ringInnerRatio && config.ringOuterRatio) {
    const innerR = config.radius * config.ringInnerRatio;
    const outerR = config.radius * config.ringOuterRatio;
    const ringGeo = createRadialRingGeometry(innerR, outerR, 112);
    geometries.push(ringGeo);

    const ringMat = config.id === 'saturn' ? materials.saturnRing : materials.uranusRing;
    ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.name = `${config.englishName} Rings`;
    ringMesh.rotation.x = -Math.PI / 2;
    axialTiltGroup.add(ringMesh);
  }

  const node: PlanetRuntimeNode = {
    config,
    orbitGroup,
    orbitLine: orbitRing.line,
    planetRoot,
    axialTiltGroup,
    planetMesh,
    cloudsMesh,
    moonOrbitGroup,
    moonMesh,
    ringMesh,
    currentAngle: config.initialAngle,
    currentScale: 1,
  };

  return { node, geometries, extraMaterials };
}

export function createStarfield(): {
  starPoints: THREE.Points;
  brightStarsInstanced: THREE.InstancedMesh;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
} {
  // Background distant star points (2,600 stars on spherical shell r = 230..390)
  const starCount = 2600;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const color = new THREE.Color();

  const spectralPalette = [0xcbd5e1, 0xe0f2fe, 0xfef3c7, 0xfde68a, 0xbfdbfe];

  for (let i = 0; i < starCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const radius = 230 + Math.random() * 160;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const hex = spectralPalette[Math.floor(Math.random() * spectralPalette.length)];
    color.setHex(hex);
    const brightness = 0.55 + Math.random() * 0.45;
    colors[i * 3] = color.r * brightness;
    colors[i * 3 + 1] = color.g * brightness;
    colors[i * 3 + 2] = color.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 0.72,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.name = 'Background Starfield';

  // Bright foreground stars using InstancedMesh
  const brightCount = 140;
  const brightGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const brightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const brightStarsInstanced = new THREE.InstancedMesh(brightGeo, brightMat, brightCount);
  brightStarsInstanced.name = 'Bright Stars Instanced';

  const dummy = new THREE.Object3D();
  for (let i = 0; i < brightCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const radius = 155 + Math.random() * 110;

    dummy.position.set(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta),
    );
    dummy.scale.setScalar(0.55 + Math.random() * 1.15);
    dummy.updateMatrix();
    brightStarsInstanced.setMatrixAt(i, dummy.matrix);

    const hex = spectralPalette[Math.floor(Math.random() * spectralPalette.length)];
    color.setHex(hex);
    brightStarsInstanced.setColorAt(i, color);
  }
  brightStarsInstanced.instanceMatrix.needsUpdate = true;
  if (brightStarsInstanced.instanceColor) {
    brightStarsInstanced.instanceColor.needsUpdate = true;
  }
  brightStarsInstanced.computeBoundingSphere();

  return {
    starPoints,
    brightStarsInstanced,
    geometries: [starGeo, brightGeo],
    materials: [starMat, brightMat],
  };
}

export function createAsteroidBelt(): {
  asteroidBelt: THREE.InstancedMesh;
  asteroidBaseData: SolarSystemSceneGraph['asteroidBaseData'];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
} {
  const count = 260;
  const geometry = new THREE.DodecahedronGeometry(0.14, 0);
  const material = new THREE.MeshStandardMaterial({
    color: 0x948979,
    roughness: 0.92,
    metalness: 0.08,
  });

  const asteroidBelt = new THREE.InstancedMesh(geometry, material, count);
  asteroidBelt.name = 'Main Asteroid Belt';
  asteroidBelt.frustumCulled = false;

  const asteroidBaseData: SolarSystemSceneGraph['asteroidBaseData'] = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 26.2 + Math.random() * 2.7; // Between Mars (23.2) and Jupiter (31.8)
    const yOffset = (Math.random() - 0.5) * 0.85;
    const speed = 0.24 + Math.random() * 0.06;
    const scale = 0.5 + Math.random() * 1.1;
    const rotX = Math.random() * Math.PI;
    const rotY = Math.random() * Math.PI;

    asteroidBaseData.push({ angle, radius, yOffset, speed, rotX, rotY, scale });

    dummy.position.set(Math.cos(angle) * radius, yOffset, Math.sin(angle) * radius);
    dummy.rotation.set(rotX, rotY, 0);
    dummy.scale.set(scale, scale * (0.7 + Math.random() * 0.5), scale);
    dummy.updateMatrix();
    asteroidBelt.setMatrixAt(i, dummy.matrix);

    const shade = 0.65 + Math.random() * 0.35;
    color.setRGB(0.62 * shade, 0.56 * shade, 0.5 * shade);
    asteroidBelt.setColorAt(i, color);
  }
  asteroidBelt.instanceMatrix.needsUpdate = true;
  if (asteroidBelt.instanceColor) {
    asteroidBelt.instanceColor.needsUpdate = true;
  }
  asteroidBelt.computeBoundingSphere();

  return { asteroidBelt, asteroidBaseData, geometry, material };
}

export function createSolarSystemSceneGraph(materials: SolarMaterialLibrary): SolarSystemSceneGraph {
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const extraMaterialsToDispose: THREE.Material[] = [];

  // Root Group: Solar System
  const solarSystemGroup = new THREE.Group();
  solarSystemGroup.name = 'Solar System';

  // Sun Node
  const sunResult = createSunNode(materials);
  solarSystemGroup.add(sunResult.sunGroup);
  geometriesToDispose.push(...sunResult.geometries);

  // Planets Nodes
  const planets = new Map<Exclude<CelestialId, 'sun'>, PlanetRuntimeNode>();
  for (const config of PLANETS_CONFIG) {
    const { node, geometries, extraMaterials } = createPlanetNode(config, materials);
    solarSystemGroup.add(node.orbitGroup);
    planets.set(config.id as Exclude<CelestialId, 'sun'>, node);
    geometriesToDispose.push(...geometries);
    extraMaterialsToDispose.push(...extraMaterials);
  }

  // Starfield & Asteroid Belt
  const stars = createStarfield();
  geometriesToDispose.push(...stars.geometries);
  extraMaterialsToDispose.push(...stars.materials);

  const belt = createAsteroidBelt();
  geometriesToDispose.push(belt.geometry);
  extraMaterialsToDispose.push(belt.material);
  solarSystemGroup.add(belt.asteroidBelt);

  return {
    solarSystemGroup,
    sunGroup: sunResult.sunGroup,
    sunCoreMesh: sunResult.sunCoreMesh,
    sunCoronaMesh: sunResult.sunCoronaMesh,
    sunGlowSprite: sunResult.sunGlowSprite,
    planets,
    starPoints: stars.starPoints,
    brightStarsInstanced: stars.brightStarsInstanced,
    asteroidBelt: belt.asteroidBelt,
    asteroidBaseData: belt.asteroidBaseData,
    geometriesToDispose,
    extraMaterialsToDispose,
  };
}
