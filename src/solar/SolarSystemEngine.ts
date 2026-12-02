import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSolarSystemSceneGraph, type SolarSystemSceneGraph } from './builders';
import { createSolarMaterials, type SolarMaterialLibrary } from './materials';
import { ALL_BODIES_CONFIG, type CelestialId } from './planetData';
import { createSolarTextures, type ProceduralTextureSet } from './textures';

export interface SimulationParams {
  isPlaying: boolean;
  simulationSpeed: number;
  rotationSpeedMultiplier: number;
  revolutionSpeedMultiplier: number;
  globalPlanetScale: number;
  perPlanetScale: Record<CelestialId, number>;
  showOrbits: boolean;
  showLabels: boolean;
  showAsteroidBelt: boolean;
  followSelected: boolean;
}

export interface TransformTelemetry {
  id: CelestialId;
  orbitNodeName: string;
  objectName: string;
  position: { x: number; y: number; z: number };
  rotationYDeg: number;
  orbitAngleDeg: number;
  scaleFactor: number;
  fps: number;
}

export interface LabelProjection {
  id: CelestialId;
  x: number;
  y: number;
  visible: boolean;
}

export interface EngineCallbacks {
  onSelectBody: (id: CelestialId | null) => void;
  onTelemetryUpdate: (telemetry: TransformTelemetry) => void;
  onLabelElementsUpdate?: (projections: LabelProjection[]) => void;
}

// Reusable scratch math objects (zero GC in animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export function createDefaultParams(): SimulationParams {
  return {
    isPlaying: true,
    simulationSpeed: 1.0,
    rotationSpeedMultiplier: 1.0,
    revolutionSpeedMultiplier: 1.0,
    globalPlanetScale: 1.0,
    perPlanetScale: {
      sun: 1.0,
      mercury: 1.0,
      venus: 1.0,
      earth: 1.0,
      mars: 1.0,
      jupiter: 1.0,
      saturn: 1.0,
      uranus: 1.0,
      neptune: 1.0,
    },
    showOrbits: true,
    showLabels: true,
    showAsteroidBelt: true,
    followSelected: true,
  };
}

export class SolarSystemEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureSet;
  private materials: SolarMaterialLibrary;
  private graph: SolarSystemSceneGraph;
  private envRT: THREE.WebGLRenderTarget;
  private isSoftwareGl: boolean;

  private params: SimulationParams;
  private callbacks: EngineCallbacks;

  private selectedBodyId: CelestialId | null = null;
  private isTransitioningCamera = false;
  private cameraTargetGoal = new THREE.Vector3(0, 0, 0);
  private cameraPosGoal = new THREE.Vector3(0, 42, 82);

  private frameId = 0;
  private isDisposed = false;
  private clock = new THREE.Clock();
  private elapsedTime = 0;
  private lastTelemetryTime = 0;
  private fpsAccumulator = 0;
  private fpsFrames = 0;
  private currentFps = 60;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private clickableMeshes: THREE.Object3D[] = [];
  private lastHoverCheck = 0;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialParams: SimulationParams,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.params = { ...initialParams, perPlanetScale: { ...initialParams.perPlanetScale } };
    this.callbacks = callbacks;

    // 1. Software WebGL Detection (per Three.js skill standard)
    this.isSoftwareGl = (() => {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. WebGLRenderer setup
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = false;

    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070d);
    this.scene.fog = new THREE.FogExp2(0x05070d, 0.0018);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 900);
    this.camera.position.set(0, 44, 86);

    // 4. Studio Environment Map via RoomEnvironment (subtle cosmic ambient reflections)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    // 5. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 210;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.target.set(0, 0, 0);
    this.controls.addEventListener('start', this.handleControlsStart);

    // 6. Textures, Materials & Scene Graph
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createSolarTextures(maxAniso);
    this.materials = createSolarMaterials(this.textures);
    this.graph = createSolarSystemSceneGraph(this.materials);

    this.scene.add(this.graph.starPoints);
    this.scene.add(this.graph.brightStarsInstanced);
    this.scene.add(this.graph.solarSystemGroup);

    // 7. Lighting from the Sun + Cosmic Cool Fill
    const sunLight = new THREE.PointLight(0xfff4dc, 3.1, 0, 0);
    sunLight.position.set(0, 0, 0);
    this.graph.sunGroup.add(sunLight);

    const hemiLight = new THREE.HemisphereLight(0x8bb8ff, 0x0b1020, 0.36);
    this.scene.add(hemiLight);

    // 8. Raycasting Setup (Layer 1)
    this.raycaster.layers.set(1);
    this.clickableMeshes.push(this.graph.sunCoreMesh);
    this.graph.planets.forEach((p) => {
      this.clickableMeshes.push(p.planetMesh);
    });

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);

    // 9. Resize handling
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyVisibilityAndScale();
    this.tick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleControlsStart = () => {
    this.isTransitioningCamera = false;
  };

  private handleResize() {
    if (this.isDisposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Dragging camera, not clicking

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.celestialId as CelestialId | undefined;
      if (id) {
        this.focusBody(id);
        this.callbacks.onSelectBody(id);
      }
    }
  };

  public updateParams(next: SimulationParams) {
    this.params = { ...next, perPlanetScale: { ...next.perPlanetScale } };
    this.applyVisibilityAndScale();
  }

  private applyVisibilityAndScale() {
    // Sun scaling
    const sunScale = this.params.perPlanetScale.sun;
    this.graph.sunGroup.scale.setScalar(sunScale);

    // Planets visibility & scaling
    this.graph.planets.forEach((node, id) => {
      node.orbitLine.visible = this.params.showOrbits;
      const combinedScale = this.params.globalPlanetScale * this.params.perPlanetScale[id];
      node.currentScale = combinedScale;
      node.planetRoot.scale.setScalar(combinedScale);
    });

    this.graph.asteroidBelt.visible = this.params.showAsteroidBelt;
  }

  public focusBody(id: CelestialId) {
    this.selectedBodyId = id;
    this.isTransitioningCamera = true;
    this.computeFocusGoals(id);
  }

  public resetOverviewCamera() {
    this.selectedBodyId = null;
    this.isTransitioningCamera = true;
    this.cameraTargetGoal.set(0, 0, 0);
    this.cameraPosGoal.set(0, 44, 86);
  }

  public setTopDownCamera() {
    this.selectedBodyId = null;
    this.isTransitioningCamera = true;
    this.cameraTargetGoal.set(0, 0, 0);
    this.cameraPosGoal.set(0, 128, 6);
  }

  public resetTransforms() {
    this.graph.sunCoreMesh.rotation.set(0, 0, 0);
    this.graph.planets.forEach((node) => {
      node.currentAngle = node.config.initialAngle;
      const x = Math.cos(node.currentAngle) * node.config.orbitRadius;
      const z = Math.sin(node.currentAngle) * node.config.orbitRadius;
      node.planetRoot.position.set(x, 0, z);
      node.planetMesh.rotation.set(0, 0, 0);
      if (node.cloudsMesh) node.cloudsMesh.rotation.set(0, 0, 0);
      if (node.moonOrbitGroup) node.moonOrbitGroup.rotation.set(0, 0, 0);
    });
  }

  private computeFocusGoals(id: CelestialId) {
    if (id === 'sun') {
      this.cameraTargetGoal.set(0, 0, 0);
      const r = 5.2 * this.params.perPlanetScale.sun;
      this.cameraPosGoal.set(r * 2.4, r * 1.4, r * 3.1);
      return;
    }

    const node = this.graph.planets.get(id);
    if (!node) return;

    node.planetRoot.getWorldPosition(_vec3A);
    this.cameraTargetGoal.copy(_vec3A);

    const visualR = node.config.radius * node.currentScale;
    const dist = Math.max(visualR * 4.4, node.config.hasRings ? visualR * 5.6 : visualR * 4.2);

    // Offset camera radially outward + slightly above ecliptic
    _vec3B.copy(_vec3A).normalize();
    if (_vec3B.lengthSq() < 0.001) _vec3B.set(0, 0, 1);
    this.cameraPosGoal.set(
      _vec3A.x + _vec3B.x * dist * 0.75 + dist * 0.45,
      _vec3A.y + dist * 0.48,
      _vec3A.z + _vec3B.z * dist * 0.75 + dist * 0.45,
    );
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.isDisposed) return;

    const rawDelta = Math.min(this.clock.getDelta(), 0.1);
    const simDelta = this.params.isPlaying ? rawDelta * this.params.simulationSpeed : 0;
    this.elapsedTime += simDelta;

    // Update FPS estimate
    if (rawDelta > 0) {
      this.fpsAccumulator += rawDelta;
      this.fpsFrames += 1;
      if (this.fpsAccumulator >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccumulator);
        this.fpsAccumulator = 0;
        this.fpsFrames = 0;
      }
    }

    // 1. Update Sun shader & rotation
    this.materials.sunCoronaShader.uniforms.uTime.value = this.elapsedTime;
    if (simDelta > 0) {
      this.graph.sunCoreMesh.rotation.y +=
        0.14 * simDelta * this.params.rotationSpeedMultiplier;
    }

    // 2. Apply 3D Transformations (Translation along orbit + Rotation on axis)
    this.graph.planets.forEach((node) => {
      if (simDelta > 0) {
        // Translation (Revolusi)
        node.currentAngle +=
          node.config.orbitSpeed * simDelta * this.params.revolutionSpeedMultiplier;
        const x = Math.cos(node.currentAngle) * node.config.orbitRadius;
        const z = Math.sin(node.currentAngle) * node.config.orbitRadius;
        node.planetRoot.position.set(x, 0, z);

        // Rotation (Rotasi sumbu)
        node.planetMesh.rotation.y +=
          node.config.rotationSpeed * simDelta * this.params.rotationSpeedMultiplier;

        if (node.cloudsMesh) {
          node.cloudsMesh.rotation.y +=
            node.config.rotationSpeed * 1.18 * simDelta * this.params.rotationSpeedMultiplier;
        }
        if (node.moonOrbitGroup) {
          node.moonOrbitGroup.rotation.y +=
            2.1 * simDelta * this.params.revolutionSpeedMultiplier;
        }
      }
    });

    // 3. Update Asteroid Belt (InstancedMesh)
    if (simDelta > 0 && this.params.showAsteroidBelt) {
      const beltData = this.graph.asteroidBaseData;
      for (let i = 0; i < beltData.length; i++) {
        const a = beltData[i];
        a.angle += a.speed * simDelta * this.params.revolutionSpeedMultiplier;
        _dummy.position.set(Math.cos(a.angle) * a.radius, a.yOffset, Math.sin(a.angle) * a.radius);
        _dummy.rotation.set(a.rotX + this.elapsedTime * 0.25, a.rotY + this.elapsedTime * 0.35, 0);
        _dummy.scale.setScalar(a.scale);
        _dummy.updateMatrix();
        this.graph.asteroidBelt.setMatrixAt(i, _dummy.matrix);
      }
      this.graph.asteroidBelt.instanceMatrix.needsUpdate = true;
    }

    // 4. Smooth Camera Focus / Follow with Exponential Damping
    if (this.selectedBodyId && this.params.followSelected && this.selectedBodyId !== 'sun') {
      const node = this.graph.planets.get(this.selectedBodyId);
      if (node) {
        node.planetRoot.getWorldPosition(_vec3A);
        if (this.isTransitioningCamera) {
          this.computeFocusGoals(this.selectedBodyId);
        } else {
          // Keep offset relative to planet while letting user orbit freely
          _vec3B.subVectors(_vec3A, this.controls.target);
          this.controls.target.add(_vec3B);
          this.camera.position.add(_vec3B);
        }
      }
    }

    if (this.isTransitioningCamera) {
      const lambda = 4.2;
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.cameraTargetGoal.x,
        lambda,
        rawDelta,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.cameraTargetGoal.y,
        lambda,
        rawDelta,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.cameraTargetGoal.z,
        lambda,
        rawDelta,
      );

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.cameraPosGoal.x,
        lambda,
        rawDelta,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.cameraPosGoal.y,
        lambda,
        rawDelta,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.cameraPosGoal.z,
        lambda,
        rawDelta,
      );

      if (
        this.camera.position.distanceTo(this.cameraPosGoal) < 0.08 &&
        this.controls.target.distanceTo(this.cameraTargetGoal) < 0.05
      ) {
        this.isTransitioningCamera = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // 5. Project 3D Labels (60fps DOM direct update via callback)
    if (this.params.showLabels && this.callbacks.onLabelElementsUpdate) {
      const width = this.container.clientWidth;
      const height = this.container.clientHeight;
      const projections: LabelProjection[] = [];

      for (const cfg of ALL_BODIES_CONFIG) {
        if (cfg.id === 'sun') {
          _vec3C.set(0, cfg.radius * this.params.perPlanetScale.sun + 0.9, 0);
        } else {
          const node = this.graph.planets.get(cfg.id);
          if (!node) continue;
          node.planetRoot.getWorldPosition(_vec3C);
          _vec3C.y += cfg.radius * node.currentScale + 0.65;
        }
        _vec3C.project(this.camera);
        const visible = _vec3C.z > -1 && _vec3C.z < 1;
        projections.push({
          id: cfg.id,
          x: (_vec3C.x * 0.5 + 0.5) * width,
          y: (-_vec3C.y * 0.5 + 0.5) * height,
          visible,
        });
      }
      this.callbacks.onLabelElementsUpdate(projections);
    }

    // 6. Throttled Transform Telemetry (~10Hz) for UI Inspector
    const nowMs = performance.now();
    if (nowMs - this.lastTelemetryTime > 100) {
      this.lastTelemetryTime = nowMs;
      const activeId: CelestialId = this.selectedBodyId ?? 'sun';
      if (activeId === 'sun') {
        this.callbacks.onTelemetryUpdate({
          id: 'sun',
          orbitNodeName: 'Solar System',
          objectName: 'Sun',
          position: { x: 0, y: 0, z: 0 },
          rotationYDeg:
            ((THREE.MathUtils.radToDeg(this.graph.sunCoreMesh.rotation.y) % 360) + 360) % 360,
          orbitAngleDeg: 0,
          scaleFactor: this.params.perPlanetScale.sun,
          fps: this.currentFps,
        });
      } else {
        const node = this.graph.planets.get(activeId);
        if (node) {
          node.planetRoot.getWorldPosition(_vec3A);
          const rotDeg =
            ((THREE.MathUtils.radToDeg(node.planetMesh.rotation.y) % 360) + 360) % 360;
          const orbDeg = ((THREE.MathUtils.radToDeg(node.currentAngle) % 360) + 360) % 360;
          this.callbacks.onTelemetryUpdate({
            id: activeId,
            orbitNodeName: node.config.orbitNodeName,
            objectName: node.config.englishName,
            position: {
              x: Number(_vec3A.x.toFixed(2)),
              y: Number(_vec3A.y.toFixed(2)),
              z: Number(_vec3A.z.toFixed(2)),
            },
            rotationYDeg: Number(rotDeg.toFixed(1)),
            orbitAngleDeg: Number(orbDeg.toFixed(1)),
            scaleFactor: Number(node.currentScale.toFixed(2)),
            fps: this.currentFps,
          });
        }
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }

    this.graph.geometriesToDispose.forEach((g) => g.dispose());
    this.graph.extraMaterialsToDispose.forEach((m) => m.dispose());
    this.materials.disposeAll();
    this.textures.disposeAll();
    this.envRT.dispose();
    this.renderer.dispose();
  }
}
