import * as THREE from 'three';

// Deterministic 3D hash & value noise so equirectangular sphere textures have zero seam
function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let n = ix * 374761393 + iy * 668265263 + iz * 1274126177 + seed * 1597334677;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function noise3(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);

  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);

  const nxy0 = lerp(nx00, nx10, fy);
  const nxy1 = lerp(nx01, nx11, fy);

  return lerp(nxy0, nxy1, fz);
}

function fbm3(x: number, y: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise3(x * freq, y * freq, z * freq, seed + i * 31);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

function configureColorTexture(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createSphereTexture(
  width: number,
  height: number,
  anisotropy: number,
  pixelFn: (
    nx: number,
    ny: number,
    nz: number,
    lat: number,
    lon: number,
    u: number,
    v: number,
  ) => [number, number, number, number, number?],
  generateBump = false,
): { map: THREE.CanvasTexture; bumpMap?: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  let bumpCanvas: HTMLCanvasElement | undefined;
  let bumpImgData: ImageData | undefined;
  let bumpData: Uint8ClampedArray | undefined;

  if (generateBump) {
    bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = width;
    bumpCanvas.height = height;
    const bCtx = bumpCanvas.getContext('2d')!;
    bumpImgData = bCtx.createImageData(width, height);
    bumpData = bumpImgData.data;
  }

  for (let py = 0; py < height; py++) {
    const v = py / (height - 1);
    const theta = v * Math.PI; // 0 (north) .. PI (south)
    const lat = Math.PI * 0.5 - theta; // +PI/2 .. -PI/2
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let px = 0; px < width; px++) {
      const u = px / width;
      const lon = u * Math.PI * 2; // 0 .. 2*PI
      const nx = Math.cos(lon) * sinTheta;
      const ny = cosTheta;
      const nz = Math.sin(lon) * sinTheta;

      const [r, g, b, a, bumpVal] = pixelFn(nx, ny, nz, lat, lon, u, v);
      const idx = (py * width + px) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = clamp(Math.round(a), 0, 255);

      if (bumpData) {
        const bv = clamp(Math.round((bumpVal ?? 0.5) * 255), 0, 255);
        bumpData[idx] = bv;
        bumpData[idx + 1] = bv;
        bumpData[idx + 2] = bv;
        bumpData[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const map = configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);

  let bumpMap: THREE.CanvasTexture | undefined;
  if (bumpCanvas && bumpImgData) {
    const bCtx = bumpCanvas.getContext('2d')!;
    bCtx.putImageData(bumpImgData, 0, 0);
    bumpMap = configureDataTexture(new THREE.CanvasTexture(bumpCanvas), anisotropy);
  }

  return { map, bumpMap };
}

interface Crater {
  x: number;
  y: number;
  z: number;
  radius: number;
}

function generateCraters(count: number, seed: number, minR: number, maxR: number): Crater[] {
  const craters: Crater[] = [];
  for (let i = 0; i < count; i++) {
    const u = hash3(i, 1, 2, seed);
    const v = hash3(i, 3, 4, seed);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = lerp(minR, maxR, hash3(i, 5, 6, seed) ** 2);
    craters.push({
      x: Math.sin(phi) * Math.cos(theta),
      y: Math.cos(phi),
      z: Math.sin(phi) * Math.sin(theta),
      radius: r,
    });
  }
  return craters;
}

export interface ProceduralTextureSet {
  sun: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  mercury: { map: THREE.CanvasTexture; bumpMap?: THREE.CanvasTexture };
  venus: { map: THREE.CanvasTexture };
  earth: { map: THREE.CanvasTexture; bumpMap?: THREE.CanvasTexture; clouds: THREE.CanvasTexture };
  moon: { map: THREE.CanvasTexture; bumpMap?: THREE.CanvasTexture };
  mars: { map: THREE.CanvasTexture; bumpMap?: THREE.CanvasTexture };
  jupiter: { map: THREE.CanvasTexture };
  saturn: { map: THREE.CanvasTexture; ring: THREE.CanvasTexture };
  uranus: { map: THREE.CanvasTexture; ring: THREE.CanvasTexture };
  neptune: { map: THREE.CanvasTexture };
  disposeAll: () => void;
}

export function createSolarTextures(maxAnisotropy: number): ProceduralTextureSet {
  const ani = Math.min(maxAnisotropy || 4, 8);

  // 1. Sun Texture (Granulation & Sunspots)
  const sun = createSphereTexture(512, 256, ani, (nx, ny, nz) => {
    const gran = fbm3(nx * 10, ny * 10, nz * 10, 101, 4);
    const flare = fbm3(nx * 4.2, ny * 4.2, nz * 4.2, 107, 3);
    const spotRaw = fbm3(nx * 6.5, ny * 6.5, nz * 6.5, 113, 3);
    const spotMask = smoothstep(clamp((spotRaw - 0.68) / 0.14, 0, 1));

    let r = lerp(225, 255, gran);
    let g = lerp(95, 215, gran * 0.7 + flare * 0.3);
    let b = lerp(12, 95, Math.max(0, gran - 0.45) * 1.8);

    // Sunspots slightly darker amber
    r = lerp(r, 145, spotMask * 0.75);
    g = lerp(g, 42, spotMask * 0.85);
    b = lerp(b, 8, spotMask * 0.85);

    return [r, g, b, 255];
  }).map;

  // 2. Radial Glow Texture for Sun Corona Sprite
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const gCtx = glowCanvas.getContext('2d')!;
  const grad = gCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0.0, 'rgba(255, 248, 210, 1.0)');
  grad.addColorStop(0.2, 'rgba(255, 200, 90, 0.88)');
  grad.addColorStop(0.45, 'rgba(251, 140, 36, 0.42)');
  grad.addColorStop(0.72, 'rgba(234, 88, 12, 0.14)');
  grad.addColorStop(1.0, 'rgba(234, 88, 12, 0.0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 256, 256);
  const sunGlow = new THREE.CanvasTexture(glowCanvas);
  sunGlow.colorSpace = THREE.SRGBColorSpace;
  sunGlow.needsUpdate = true;

  // 3. Mercury (Cratered Silicate Surface)
  const mercuryCraters = generateCraters(48, 202, 0.05, 0.22);
  const mercury = createSphereTexture(
    512,
    256,
    ani,
    (nx, ny, nz) => {
      const base = fbm3(nx * 5.2, ny * 5.2, nz * 5.2, 201, 4);
      const detail = fbm3(nx * 14, ny * 14, nz * 14, 209, 3);
      let height = base * 0.65 + detail * 0.35;

      for (let i = 0; i < mercuryCraters.length; i++) {
        const c = mercuryCraters[i];
        const dx = nx - c.x;
        const dy = ny - c.y;
        const dz = nz - c.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < c.radius) {
          const t = d / c.radius;
          if (t < 0.76) {
            height -= (1 - t / 0.76) * 0.28;
          } else {
            height += Math.sin(((t - 0.76) / 0.24) * Math.PI) * 0.14;
          }
        }
      }

      const h = clamp(height, 0, 1);
      const r = lerp(96, 178, h);
      const g = lerp(90, 168, h);
      const b = lerp(86, 158, h);
      return [r, g, b, 255, h];
    },
    true,
  );

  // 4. Venus (Swirling Sulfuric Clouds)
  const venus = createSphereTexture(512, 256, ani, (nx, ny, nz, lat) => {
    const swirl = fbm3(nx * 3.5, ny * 7.5, nz * 3.5, 301, 4);
    const band = Math.sin(lat * 9 + swirl * 4.5) * 0.5 + 0.5;
    const fine = fbm3(nx * 9, ny * 14, nz * 9, 307, 3);
    const t = clamp(band * 0.55 + fine * 0.45, 0, 1);

    const r = lerp(186, 244, t);
    const g = lerp(136, 208, t);
    const b = lerp(72, 134, t);
    return [r, g, b, 255];
  });

  // 5. Earth (Oceans, Continents, Polar Ice, Bump)
  const earth = createSphereTexture(
    768,
    384,
    ani,
    (nx, ny, nz, lat) => {
      const continent = fbm3(nx * 2.5 + 1.3, ny * 2.5 - 0.7, nz * 2.5 + 0.4, 401, 5);
      const detail = fbm3(nx * 8.5, ny * 8.5, nz * 8.5, 419, 3);
      const elevation = continent * 0.8 + detail * 0.2;
      const absLat = Math.abs(lat) / (Math.PI * 0.5); // 0 equator .. 1 pole

      // Polar ice cap
      const iceThreshold = 0.8 + (detail - 0.5) * 0.14;
      if (absLat > iceThreshold) {
        return [238, 245, 252, 255, 0.75];
      }

      if (elevation < 0.495) {
        // Ocean depth gradient
        const depth = clamp(elevation / 0.495, 0, 1);
        const shelf = smoothstep(clamp((elevation - 0.44) / 0.055, 0, 1));
        const r = lerp(10, 28, depth) + shelf * 24;
        const g = lerp(42, 108, depth) + shelf * 46;
        const b = lerp(105, 178, depth) + shelf * 28;
        return [r, g, b, 255, 0.25];
      }

      // Land biomes: coastal green -> forest -> arid / mountain
      const landH = clamp((elevation - 0.495) / 0.45, 0, 1);
      const moisture = fbm3(nx * 4.2, ny * 4.2, nz * 4.2, 433, 3);
      const desertFactor = clamp((1 - absLat * 1.7) * (1 - moisture * 1.4), 0, 1);

      let r = lerp(42, 74, landH);
      let g = lerp(128, 158, landH);
      let b = lerp(52, 64, landH);

      // Arid/savannah tint
      r = lerp(r, 176, desertFactor * 0.75);
      g = lerp(g, 152, desertFactor * 0.65);
      b = lerp(b, 102, desertFactor * 0.5);

      // High mountain rock & snow
      if (landH > 0.58) {
        const m = smoothstep((landH - 0.58) / 0.42);
        r = lerp(r, 155, m * 0.8);
        g = lerp(g, 148, m * 0.8);
        b = lerp(b, 142, m * 0.8);
      }

      return [r, g, b, 255, 0.55 + landH * 0.45];
    },
    true,
  );

  // Earth Clouds Layer
  const earthClouds = createSphereTexture(512, 256, ani, (nx, ny, nz) => {
    const c1 = fbm3(nx * 3.8, ny * 4.8, nz * 3.8, 451, 4);
    const c2 = fbm3(nx * 9.5, ny * 11, nz * 9.5, 457, 3);
    const cloud = clamp((c1 * 0.7 + c2 * 0.3 - 0.48) / 0.28, 0, 1);
    return [248, 252, 255, cloud * 215];
  }).map;

  // 6. Earth's Moon
  const moonCraters = generateCraters(36, 488, 0.06, 0.24);
  const moon = createSphereTexture(
    256,
    128,
    ani,
    (nx, ny, nz) => {
      const base = fbm3(nx * 4.5, ny * 4.5, nz * 4.5, 491, 4);
      let h = base;
      for (let i = 0; i < moonCraters.length; i++) {
        const c = moonCraters[i];
        const dx = nx - c.x;
        const dy = ny - c.y;
        const dz = nz - c.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < c.radius) {
          h -= (1 - d / c.radius) * 0.26;
        }
      }
      const v = clamp(h, 0, 1);
      const val = lerp(115, 208, v);
      return [val, val, val - 4, 255, v];
    },
    true,
  );

  // 7. Mars (Iron Oxide Red/Brown + Basalt Plains + Polar Ice Caps)
  const marsCraters = generateCraters(28, 509, 0.05, 0.18);
  const mars = createSphereTexture(
    512,
    256,
    ani,
    (nx, ny, nz, lat) => {
      const base = fbm3(nx * 3.2, ny * 3.2, nz * 3.2, 501, 4);
      const fine = fbm3(nx * 10, ny * 10, nz * 10, 503, 3);
      const absLat = Math.abs(lat) / (Math.PI * 0.5);

      if (absLat > 0.87 + (fine - 0.5) * 0.06) {
        return [240, 236, 232, 255, 0.72];
      }

      let h = base * 0.72 + fine * 0.28;
      for (let i = 0; i < marsCraters.length; i++) {
        const c = marsCraters[i];
        const dx = nx - c.x;
        const dy = ny - c.y;
        const dz = nz - c.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < c.radius) {
          h -= (1 - d / c.radius) * 0.22;
        }
      }
      h = clamp(h, 0, 1);

      // Dark basalt regions vs rusty highlands
      const r = lerp(118, 218, h);
      const g = lerp(46, 108, h);
      const b = lerp(30, 62, h);
      return [r, g, b, 255, h];
    },
    true,
  );

  // 8. Jupiter (Banded Gas Giant + Great Red Spot)
  const jupiter = createSphereTexture(768, 384, ani, (nx, ny, nz, lat, lon) => {
    const turb = fbm3(nx * 5.2, ny * 10.5, nz * 5.2, 601, 4);
    const fine = fbm3(nx * 12, ny * 22, nz * 12, 607, 3);
    const yWarp = lat + (turb - 0.5) * 0.22;

    // Multi-frequency zonal bands
    const bandA = Math.sin(yWarp * 16) * 0.5 + 0.5;
    const bandB = Math.cos(yWarp * 28 + 1.1) * 0.5 + 0.5;
    const bandVal = clamp(bandA * 0.6 + bandB * 0.25 + fine * 0.15, 0, 1);

    let r = lerp(164, 236, bandVal);
    let g = lerp(108, 212, bandVal);
    let b = lerp(74, 174, bandVal);

    // Subtle bluish/slate equatorial belt accents
    const beltMask = Math.exp(-((yWarp - 0.18) ** 2) / 0.012);
    r = lerp(r, 152, beltMask * 0.45);
    g = lerp(g, 92, beltMask * 0.55);
    b = lerp(b, 68, beltMask * 0.5);

    // Great Red Spot around lat = -0.38 rad (~22 deg S), lon = 2.2 rad
    let dLon = Math.abs(lon - 2.2);
    if (dLon > Math.PI) dLon = Math.PI * 2 - dLon;
    const dLat = lat + 0.38;
    const spotDist = Math.sqrt((dLon / 0.32) ** 2 + (dLat / 0.16) ** 2);
    if (spotDist < 1.0) {
      const spotFactor = smoothstep(1 - spotDist);
      const swirlRing = Math.sin(spotDist * 10 + turb * 3) * 0.5 + 0.5;
      r = lerp(r, lerp(196, 224, swirlRing), spotFactor * 0.9);
      g = lerp(g, lerp(78, 112, swirlRing), spotFactor * 0.9);
      b = lerp(b, lerp(52, 74, swirlRing), spotFactor * 0.9);
    }

    return [r, g, b, 255];
  }).map;

  // 9. Saturn (Smooth Pale Gold / Butterscotch Bands)
  const saturn = createSphereTexture(512, 256, ani, (nx, ny, nz, lat) => {
    const turb = fbm3(nx * 3.5, ny * 9, nz * 3.5, 701, 3);
    const band = Math.sin(lat * 18 + (turb - 0.5) * 0.8) * 0.5 + 0.5;
    const soft = Math.cos(lat * 32) * 0.5 + 0.5;
    const t = clamp(band * 0.65 + soft * 0.2 + turb * 0.15, 0, 1);

    const r = lerp(196, 240, t);
    const g = lerp(168, 218, t);
    const b = lerp(118, 168, t);
    return [r, g, b, 255];
  }).map;

  // Saturn Ring Texture (Radial UV: u = 0 inner -> u = 1 outer)
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = 512;
  ringCanvas.height = 32;
  const rCtx = ringCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(512, 32);
  for (let x = 0; x < 512; x++) {
    const t = x / 511; // 0 inner edge .. 1 outer edge
    let alpha = 0;
    let r = 215;
    let g = 195;
    let b = 158;

    const ripple = Math.sin(t * 140) * 0.08 + Math.cos(t * 310) * 0.05;

    if (t < 0.06) {
      alpha = 0;
    } else if (t < 0.22) {
      // C Ring (faint dusty inner)
      alpha = lerp(0.12, 0.32, (t - 0.06) / 0.16) + ripple * 0.4;
      r = 175;
      g = 158;
      b = 132;
    } else if (t < 0.6) {
      // B Ring (bright & dense)
      alpha = 0.84 + ripple;
      r = 232;
      g = 212;
      b = 174;
    } else if (t < 0.675) {
      // Cassini Division (dark gap)
      alpha = 0.06;
      r = 90;
      g = 82;
      b = 70;
    } else if (t < 0.94) {
      // A Ring (medium dense with Encke gap at ~0.86)
      const encke = Math.abs(t - 0.86) < 0.012 ? 0.14 : 1.0;
      alpha = (0.64 + ripple * 0.8) * encke;
      r = 212;
      g = 194;
      b = 160;
    } else {
      // F Ring fade
      alpha = Math.max(0, (1 - (t - 0.94) / 0.06) * 0.35);
    }

    const aByte = clamp(Math.round(alpha * 255), 0, 255);
    for (let y = 0; y < 32; y++) {
      const idx = (y * 512 + x) * 4;
      rImg.data[idx] = r;
      rImg.data[idx + 1] = g;
      rImg.data[idx + 2] = b;
      rImg.data[idx + 3] = aByte;
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  const saturnRing = new THREE.CanvasTexture(ringCanvas);
  saturnRing.colorSpace = THREE.SRGBColorSpace;
  saturnRing.wrapS = THREE.ClampToEdgeWrapping;
  saturnRing.wrapT = THREE.ClampToEdgeWrapping;
  saturnRing.anisotropy = ani;
  saturnRing.needsUpdate = true;

  // 10. Uranus (Pale Cyan Aquamarine + Faint Ring)
  const uranus = createSphereTexture(512, 256, ani, (nx, ny, nz, lat) => {
    const turb = fbm3(nx * 3, ny * 6, nz * 3, 801, 3);
    const band = Math.sin(lat * 10 + turb * 0.6) * 0.5 + 0.5;
    const t = clamp(band * 0.65 + turb * 0.35, 0, 1);

    const r = lerp(110, 178, t);
    const g = lerp(206, 236, t);
    const b = lerp(220, 242, t);
    return [r, g, b, 255];
  }).map;

  const uRingCanvas = document.createElement('canvas');
  uRingCanvas.width = 256;
  uRingCanvas.height = 16;
  const uCtx = uRingCanvas.getContext('2d')!;
  const uImg = uCtx.createImageData(256, 16);
  for (let x = 0; x < 256; x++) {
    const t = x / 255;
    const band = Math.sin(t * 45) * 0.5 + 0.5;
    const edgeFade = Math.sin(t * Math.PI);
    const aByte = clamp(Math.round(band * edgeFade * 95), 0, 255);
    for (let y = 0; y < 16; y++) {
      const idx = (y * 256 + x) * 4;
      uImg.data[idx] = 175;
      uImg.data[idx + 1] = 225;
      uImg.data[idx + 2] = 235;
      uImg.data[idx + 3] = aByte;
    }
  }
  uCtx.putImageData(uImg, 0, 0);
  const uranusRing = new THREE.CanvasTexture(uRingCanvas);
  uranusRing.colorSpace = THREE.SRGBColorSpace;
  uranusRing.needsUpdate = true;

  // 11. Neptune (Cobalt Blue + White Cirrus Streaks + Dark Spot)
  const neptune = createSphereTexture(512, 256, ani, (nx, ny, nz, lat, lon) => {
    const turb = fbm3(nx * 4.5, ny * 9, nz * 4.5, 901, 4);
    const cirrus = fbm3(nx * 6, ny * 18, nz * 6, 907, 3);
    const band = Math.sin(lat * 14 + turb * 1.4) * 0.5 + 0.5;

    let r = lerp(34, 72, band);
    let g = lerp(74, 138, band);
    let b = lerp(188, 242, band);

    // Bright methane cirrus streaks
    const streak = smoothstep(clamp((cirrus - 0.64) / 0.14, 0, 1));
    r = lerp(r, 215, streak * 0.72);
    g = lerp(g, 232, streak * 0.75);
    b = lerp(b, 255, streak * 0.8);

    // Great Dark Spot
    let dLon = Math.abs(lon - 1.4);
    if (dLon > Math.PI) dLon = Math.PI * 2 - dLon;
    const dLat = lat + 0.34;
    const spotDist = Math.sqrt((dLon / 0.25) ** 2 + (dLat / 0.14) ** 2);
    if (spotDist < 1.0) {
      const f = smoothstep(1 - spotDist);
      r = lerp(r, 20, f * 0.7);
      g = lerp(g, 42, f * 0.7);
      b = lerp(b, 128, f * 0.7);
    }

    return [r, g, b, 255];
  }).map;

  const rawTextures: (THREE.Texture | undefined)[] = [
    sun,
    sunGlow,
    mercury.map,
    mercury.bumpMap,
    venus.map,
    earth.map,
    earth.bumpMap,
    earthClouds,
    moon.map,
    moon.bumpMap,
    mars.map,
    mars.bumpMap,
    jupiter,
    saturn,
    saturnRing,
    uranus,
    uranusRing,
    neptune,
  ];
  const allTextures = rawTextures.filter((t): t is THREE.Texture => Boolean(t));

  return {
    sun,
    sunGlow,
    mercury,
    venus,
    earth: { ...earth, clouds: earthClouds },
    moon,
    mars,
    jupiter: { map: jupiter },
    saturn: { map: saturn, ring: saturnRing },
    uranus: { map: uranus, ring: uranusRing },
    neptune: { map: neptune },
    disposeAll: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
