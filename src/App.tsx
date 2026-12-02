import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Maximize2 } from 'lucide-react';
import { ControlDock, type DockTab } from './components/ControlDock';
import { ALL_BODIES_CONFIG, type CelestialId } from './solar/planetData';
import {
  createDefaultParams,
  SolarSystemEngine,
  type LabelProjection,
  type SimulationParams,
  type TransformTelemetry,
} from './solar/SolarSystemEngine';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SolarSystemEngine | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [params, setParams] = useState<SimulationParams>(createDefaultParams);
  const [selectedBodyId, setSelectedBodyId] = useState<CelestialId | null>(null);
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('controls');
  const [webglError, setWebglError] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<TransformTelemetry>({
    id: 'sun',
    orbitNodeName: 'Solar System',
    objectName: 'Sun',
    position: { x: 0, y: 0, z: 0 },
    rotationYDeg: 0,
    orbitAngleDeg: 0,
    scaleFactor: 1.0,
    fps: 60,
  });

  const handleLabelProjections = useCallback((projections: LabelProjection[]) => {
    for (let i = 0; i < projections.length; i++) {
      const p = projections[i];
      const el = labelRefs.current[p.id];
      if (!el) continue;
      if (!p.visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
  }, []);

  // Initialize Three.js WebGL Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const engine = new SolarSystemEngine(mount, params, {
        onSelectBody: (id) => {
          setSelectedBodyId(id);
        },
        onTelemetryUpdate: (nextTelemetry) => {
          setTelemetry(nextTelemetry);
        },
        onLabelElementsUpdate: handleLabelProjections,
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'Gagal menginisialisasi WebGL untuk simulasi 3D.',
      );
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync simulation parameter updates to engine
  useEffect(() => {
    engineRef.current?.updateParams(params);
  }, [params]);

  // Keyboard shortcuts: Space (Play/Pause), H (Hide/Show Controls)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setParams((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
      } else if (e.key === 'h' || e.key === 'H') {
        setIsDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectBody = useCallback((id: CelestialId) => {
    setSelectedBodyId(id);
    engineRef.current?.focusBody(id);
  }, []);

  const handleResetCamera = useCallback(() => {
    setSelectedBodyId(null);
    engineRef.current?.resetOverviewCamera();
  }, []);

  const handleTopDownCamera = useCallback(() => {
    setSelectedBodyId(null);
    engineRef.current?.setTopDownCamera();
  }, []);

  const handleResetTransforms = useCallback(() => {
    engineRef.current?.resetTransforms();
    setParams((prev) => ({
      ...prev,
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
    }));
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#05070d]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Viewport Simulasi Tata Surya 3D"
      />

      {/* WebGL Error Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070d] p-6">
          <div className="max-w-md p-6 rounded-xl bg-[#0b101d] border border-slate-800 text-center">
            <h1 className="font-display text-lg font-bold text-white mb-2">
              WebGL Tidak Tersedia
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* 3D Projected Planet Labels (Zero React re-render per frame) */}
      {params.showLabels && (
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {ALL_BODIES_CONFIG.map((body) => {
            const isSelected = selectedBodyId === body.id;
            return (
              <button
                key={body.id}
                ref={(el) => {
                  labelRefs.current[body.id] = el;
                }}
                type="button"
                onClick={() => handleSelectBody(body.id)}
                className={`absolute top-0 left-0 px-2 py-0.5 rounded text-[11px] font-medium tracking-wide border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-sky-500/25 text-white border-sky-400'
                    : 'bg-[#090d18]/85 text-slate-200 border-slate-700/70 hover:border-sky-400/70 hover:text-white'
                }`}
                style={{ opacity: 0 }}
              >
                {body.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal Top Bar Header (Title Left, Camera Views Right) */}
      <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 px-5 py-3.5 pointer-events-none">
        <div className="pointer-events-auto flex items-baseline gap-3 px-3.5 py-2 rounded-xl bg-[#0b101d]/90 border border-slate-800/90">
          <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Interactive 3D Solar System Simulation
          </h1>
          <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap shrink-0">
            Grafika Komputer · WebGL & Three.js
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetCamera}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0b101d]/90 border border-slate-800 text-xs font-medium text-slate-200 hover:text-white hover:border-sky-500/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Tampilan Penuh</span>
          </button>

          <button
            type="button"
            onClick={handleTopDownCamera}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0b101d]/90 border border-slate-800 text-xs font-medium text-slate-200 hover:text-white hover:border-sky-500/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-sky-400" />
            <span>Tampak Atas</span>
          </button>
        </div>
      </header>

      {/* Collapsible Bottom Control Dock (Zero Center Viewport Occlusion) */}
      <ControlDock
        isCollapsed={isDockCollapsed}
        onToggleCollapse={() => setIsDockCollapsed((prev) => !prev)}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        params={params}
        onUpdateParams={setParams}
        selectedBodyId={selectedBodyId}
        onSelectBody={handleSelectBody}
        onResetTransforms={handleResetTransforms}
        onResetCamera={handleResetCamera}
        telemetry={telemetry}
      />
    </div>
  );
}
