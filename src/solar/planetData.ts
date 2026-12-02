export type CelestialId =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export interface CelestialBodyConfig {
  id: CelestialId;
  name: string;
  englishName: string;
  orbitNodeName: string;
  category: 'Bintang' | 'Planet Terestrial' | 'Raksasa Gas' | 'Raksasa Es';
  radius: number;
  orbitRadius: number;
  orbitSpeed: number; // rad/s at 1x speed
  rotationSpeed: number; // rad/s at 1x speed
  axialTiltDeg: number;
  orbitInclinationDeg: number;
  initialAngle: number;
  accentColor: string;
  orbitColor: string;
  hasRings?: boolean;
  ringInnerRatio?: number;
  ringOuterRatio?: number;
  hasClouds?: boolean;
  hasMoon?: boolean;
  textureMethod: string;
  realStats: {
    diameterKm: string;
    distanceAU: string;
    orbitalPeriod: string;
    rotationPeriod: string;
    moonsCount: string;
    surfaceTemp: string;
  };
  description: string;
}

export const SUN_CONFIG: CelestialBodyConfig = {
  id: 'sun',
  name: 'Matahari',
  englishName: 'Sun',
  orbitNodeName: 'SolarSystem',
  category: 'Bintang',
  radius: 5.2,
  orbitRadius: 0,
  orbitSpeed: 0,
  rotationSpeed: 0.14,
  axialTiltDeg: 7.25,
  orbitInclinationDeg: 0,
  initialAngle: 0,
  accentColor: '#fbbf24',
  orbitColor: '#fbbf24',
  textureMethod: 'Procedural Solar Granulation & Corona Glow',
  realStats: {
    diameterKm: '1.392.700 km',
    distanceAU: '0,00 AU (Pusat)',
    orbitalPeriod: '230 Juta Tahun (Galaksi)',
    rotationPeriod: '25,4 Hari (Ekuator)',
    moonsCount: '8 Planet',
    surfaceTemp: '5.500 °C (Fotosfer)',
  },
  description:
    'Bintang katai kuning di pusat tata surya yang memancarkan energi cahaya dan panas melalui fusi nuklir hidrogen. Menjadi pusat gravitasi dan sumber pencahayaan utama (PointLight) seluruh planet.',
};

export const PLANETS_CONFIG: CelestialBodyConfig[] = [
  {
    id: 'mercury',
    name: 'Merkurius',
    englishName: 'Mercury',
    orbitNodeName: 'Mercury Orbit',
    category: 'Planet Terestrial',
    radius: 0.72,
    orbitRadius: 9.5,
    orbitSpeed: 0.78,
    rotationSpeed: 0.18,
    axialTiltDeg: 0.03,
    orbitInclinationDeg: 3.2,
    initialAngle: 0.4,
    accentColor: '#a8a29e',
    orbitColor: '#78716c',
    textureMethod: 'UV Sphere + Procedural Cratered Silicate Map',
    realStats: {
      diameterKm: '4.879 km',
      distanceAU: '0,39 AU',
      orbitalPeriod: '88 Hari',
      rotationPeriod: '58,6 Hari',
      moonsCount: '0',
      surfaceTemp: '-180 s/d 430 °C',
    },
    description:
      'Planet terkecil dan terdekat dengan Matahari. Permukaan berbatu penuh kawah tumbukan meteorit dengan rotasi lambat dan revolusi tercepat di tata surya.',
  },
  {
    id: 'venus',
    name: 'Venus',
    englishName: 'Venus',
    orbitNodeName: 'Venus Orbit',
    category: 'Planet Terestrial',
    radius: 1.12,
    orbitRadius: 13.5,
    orbitSpeed: 0.56,
    rotationSpeed: -0.1, // Retrograde rotation
    axialTiltDeg: 177.4,
    orbitInclinationDeg: 1.8,
    initialAngle: 1.9,
    accentColor: '#eab308',
    orbitColor: '#ca8a04',
    textureMethod: 'UV Sphere + Procedural Sulfuric Cloud Bands',
    realStats: {
      diameterKm: '12.104 km',
      distanceAU: '0,72 AU',
      orbitalPeriod: '225 Hari',
      rotationPeriod: '243 Hari (Retrograde)',
      moonsCount: '0',
      surfaceTemp: '465 °C',
    },
    description:
      'Planet terpanas akibat efek rumah kaca ekstrem dari atmosfer karbon dioksida tebal. Berotasi berlawanan arah jarum jam (retrograde) dibanding sebagian besar planet.',
  },
  {
    id: 'earth',
    name: 'Bumi',
    englishName: 'Earth',
    orbitNodeName: 'Earth Orbit',
    category: 'Planet Terestrial',
    radius: 1.24,
    orbitRadius: 18.2,
    orbitSpeed: 0.43,
    rotationSpeed: 0.95,
    axialTiltDeg: 23.44,
    orbitInclinationDeg: 0.0,
    initialAngle: 3.1,
    accentColor: '#38bdf8',
    orbitColor: '#0284c7',
    hasClouds: true,
    hasMoon: true,
    textureMethod: 'UV Sphere + Ocean/Continent Map + Cloud Layer',
    realStats: {
      diameterKm: '12.742 km',
      distanceAU: '1,00 AU',
      orbitalPeriod: '365,25 Hari',
      rotationPeriod: '23 Jam 56 Menit',
      moonsCount: '1 (Bulan)',
      surfaceTemp: '15 °C (Rata-rata)',
    },
    description:
      'Planet dengan perairan cair di permukaan (lautan biru) dan daratan benua hijau, diselimuti atmosfer awan dinamis serta memiliki satu satelit alami yaitu Bulan.',
  },
  {
    id: 'mars',
    name: 'Mars',
    englishName: 'Mars',
    orbitNodeName: 'Mars Orbit',
    category: 'Planet Terestrial',
    radius: 0.88,
    orbitRadius: 23.2,
    orbitSpeed: 0.34,
    rotationSpeed: 0.9,
    axialTiltDeg: 25.19,
    orbitInclinationDeg: 1.4,
    initialAngle: 4.5,
    accentColor: '#f97316',
    orbitColor: '#c2410c',
    textureMethod: 'UV Sphere + Iron-Oxide Regolith & Ice Caps',
    realStats: {
      diameterKm: '6.779 km',
      distanceAU: '1,52 AU',
      orbitalPeriod: '687 Hari',
      rotationPeriod: '24 Jam 37 Menit',
      moonsCount: '2 (Phobos, Deimos)',
      surfaceTemp: '-65 °C',
    },
    description:
      'Dijuluki Planet Merah karena kandungan besi oksida di permukaannya. Memiliki gunung berapi tertinggi Olympus Mons serta lapisan es di kutub utara dan selatan.',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    englishName: 'Jupiter',
    orbitNodeName: 'Jupiter Orbit',
    category: 'Raksasa Gas',
    radius: 2.85,
    orbitRadius: 31.8,
    orbitSpeed: 0.21,
    rotationSpeed: 1.65,
    axialTiltDeg: 3.13,
    orbitInclinationDeg: 0.9,
    initialAngle: 0.95,
    accentColor: '#fdba74',
    orbitColor: '#b45309',
    textureMethod: 'UV Sphere + Zonal Gas Bands & Great Red Spot',
    realStats: {
      diameterKm: '139.820 km',
      distanceAU: '5,20 AU',
      orbitalPeriod: '11,86 Tahun',
      rotationPeriod: '9 Jam 55 Menit',
      moonsCount: '95',
      surfaceTemp: '-110 °C (Puncak Awan)',
    },
    description:
      'Planet terbesar di tata surya dengan pita awan amonia berpola garis horizontal dan badai raksasa Great Red Spot. Memiliki laju rotasi sumbu tercepat.',
  },
  {
    id: 'saturn',
    name: 'Saturnus',
    englishName: 'Saturn',
    orbitNodeName: 'Saturn Orbit',
    category: 'Raksasa Gas',
    radius: 2.38,
    orbitRadius: 42.5,
    orbitSpeed: 0.145,
    rotationSpeed: 1.45,
    axialTiltDeg: 26.73,
    orbitInclinationDeg: 1.9,
    initialAngle: 2.45,
    accentColor: '#fde047',
    orbitColor: '#a16207',
    hasRings: true,
    ringInnerRatio: 1.38,
    ringOuterRatio: 2.35,
    textureMethod: 'UV Sphere + RingGeometry Radial Band Texture',
    realStats: {
      diameterKm: '116.460 km',
      distanceAU: '9,58 AU',
      orbitalPeriod: '29,45 Tahun',
      rotationPeriod: '10 Jam 33 Menit',
      moonsCount: '146',
      surfaceTemp: '-140 °C',
    },
    description:
      'Raksasa gas keemasan yang terkenal dengan sistem cincin es dan batuan paling spektakuler (dibangun dengan RingGeometry dan pemetaan UV radial termasuk Celah Cassini).',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    englishName: 'Uranus',
    orbitNodeName: 'Uranus Orbit',
    category: 'Raksasa Es',
    radius: 1.68,
    orbitRadius: 52.8,
    orbitSpeed: 0.1,
    rotationSpeed: -1.05,
    axialTiltDeg: 97.77,
    orbitInclinationDeg: 0.7,
    initialAngle: 5.2,
    accentColor: '#67e8f9',
    orbitColor: '#0e7490',
    hasRings: true,
    ringInnerRatio: 1.35,
    ringOuterRatio: 1.62,
    textureMethod: 'UV Sphere + Methane Cyan Banding & Tilted Ring',
    realStats: {
      diameterKm: '50.724 km',
      distanceAU: '19,22 AU',
      orbitalPeriod: '84 Tahun',
      rotationPeriod: '17 Jam 14 Menit',
      moonsCount: '28',
      surfaceTemp: '-195 °C',
    },
    description:
      'Raksasa es berwarna biru-sian akibat gas metana di atmosfer. Keunikan utamanya adalah kemiringan sumbu rotasi ekstrem sebesar 97,8° sehingga tampak menggelinding.',
  },
  {
    id: 'neptune',
    name: 'Neptunus',
    englishName: 'Neptune',
    orbitNodeName: 'Neptune Orbit',
    category: 'Raksasa Es',
    radius: 1.62,
    orbitRadius: 61.5,
    orbitSpeed: 0.075,
    rotationSpeed: 1.12,
    axialTiltDeg: 28.32,
    orbitInclinationDeg: 1.3,
    initialAngle: 3.9,
    accentColor: '#60a5fa',
    orbitColor: '#1d4ed8',
    textureMethod: 'UV Sphere + Deep Cobalt Bands & Cirrus Streaks',
    realStats: {
      diameterKm: '49.244 km',
      distanceAU: '30,05 AU',
      orbitalPeriod: '164,8 Tahun',
      rotationPeriod: '16 Jam 6 Menit',
      moonsCount: '16',
      surfaceTemp: '-200 °C',
    },
    description:
      'Planet terjauh dari Matahari dengan angin supersonik terkuat di tata surya, badai gelap raksasa, dan awan metana putih yang kontras di atas atmosfer biru kobalt.',
  },
];

export const ALL_BODIES_CONFIG: CelestialBodyConfig[] = [SUN_CONFIG, ...PLANETS_CONFIG];
