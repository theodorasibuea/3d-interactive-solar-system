import * as THREE from 'three';
import type { CelestialId } from './planetData';
import type { ProceduralTextureSet } from './textures';

export interface SolarMaterialLibrary {
  sunCore: THREE.MeshBasicMaterial;
  sunCoronaShader: THREE.ShaderMaterial;
  sunGlowSprite: THREE.SpriteMaterial;
  planetMaterials: Record<Exclude<CelestialId, 'sun'>, THREE.MeshStandardMaterial>;
  earthClouds: THREE.MeshStandardMaterial;
  moon: THREE.MeshStandardMaterial;
  saturnRing: THREE.MeshStandardMaterial;
  uranusRing: THREE.MeshStandardMaterial;
  disposeAll: () => void;
}

export function createSolarMaterials(textures: ProceduralTextureSet): SolarMaterialLibrary {
  // Sun surface uses MeshBasicMaterial so it radiates self-lit plasma regardless of PointLight position
  const sunCore = new THREE.MeshBasicMaterial({
    map: textures.sun,
    color: 0xffffff,
    toneMapped: false,
  });

  // Fresnel corona shell around the Sun for realistic atmospheric limb glow
  const sunCoronaShader = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uInnerColor: { value: new THREE.Color(0xffb74d) },
      uOuterColor: { value: new THREE.Color(0xff5722) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      uniform float uTime;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      void main() {
        vec3 viewDir = normalize(vViewPosition);
        float ndotv = clamp(dot(normalize(vNormal), viewDir), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.2);
        float shimmer = 0.92 + 0.08 * sin(uTime * 1.8 + vNormal.x * 6.0 + vNormal.y * 5.0);
        vec3 col = mix(uOuterColor, uInnerColor, ndotv) * shimmer;
        gl_FragColor = vec4(col, rim * 0.72);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });

  const sunGlowSprite = new THREE.SpriteMaterial({
    map: textures.sunGlow,
    color: 0xffd180,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const planetMaterials: Record<Exclude<CelestialId, 'sun'>, THREE.MeshStandardMaterial> = {
    mercury: new THREE.MeshStandardMaterial({
      map: textures.mercury.map,
      bumpMap: textures.mercury.bumpMap,
      bumpScale: 0.035,
      roughness: 0.88,
      metalness: 0.08,
    }),
    venus: new THREE.MeshStandardMaterial({
      map: textures.venus.map,
      roughness: 0.65,
      metalness: 0.04,
    }),
    earth: new THREE.MeshStandardMaterial({
      map: textures.earth.map,
      bumpMap: textures.earth.bumpMap,
      bumpScale: 0.03,
      roughness: 0.56,
      metalness: 0.08,
    }),
    mars: new THREE.MeshStandardMaterial({
      map: textures.mars.map,
      bumpMap: textures.mars.bumpMap,
      bumpScale: 0.04,
      roughness: 0.85,
      metalness: 0.05,
    }),
    jupiter: new THREE.MeshStandardMaterial({
      map: textures.jupiter.map,
      roughness: 0.62,
      metalness: 0.02,
    }),
    saturn: new THREE.MeshStandardMaterial({
      map: textures.saturn.map,
      roughness: 0.64,
      metalness: 0.02,
    }),
    uranus: new THREE.MeshStandardMaterial({
      map: textures.uranus.map,
      roughness: 0.58,
      metalness: 0.04,
    }),
    neptune: new THREE.MeshStandardMaterial({
      map: textures.neptune.map,
      roughness: 0.56,
      metalness: 0.05,
    }),
  };

  const earthClouds = new THREE.MeshStandardMaterial({
    map: textures.earth.clouds,
    transparent: true,
    opacity: 0.88,
    roughness: 0.9,
    metalness: 0,
    depthWrite: false,
  });

  const moon = new THREE.MeshStandardMaterial({
    map: textures.moon.map,
    bumpMap: textures.moon.bumpMap,
    bumpScale: 0.03,
    roughness: 0.92,
    metalness: 0.04,
  });

  const saturnRing = new THREE.MeshStandardMaterial({
    map: textures.saturn.ring,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.04,
    depthWrite: false,
  });

  const uranusRing = new THREE.MeshStandardMaterial({
    map: textures.uranus.ring,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.75,
    metalness: 0.05,
    depthWrite: false,
  });

  const allMaterials: THREE.Material[] = [
    sunCore,
    sunCoronaShader,
    sunGlowSprite,
    earthClouds,
    moon,
    saturnRing,
    uranusRing,
    ...Object.values(planetMaterials),
  ];

  return {
    sunCore,
    sunCoronaShader,
    sunGlowSprite,
    planetMaterials,
    earthClouds,
    moon,
    saturnRing,
    uranusRing,
    disposeAll: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
