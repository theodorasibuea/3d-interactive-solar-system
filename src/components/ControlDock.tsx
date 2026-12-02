import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  FolderTree,
  Info,
  Pause,
  Play,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  ALL_BODIES_CONFIG,
  PLANETS_CONFIG,
  type CelestialBodyConfig,
  type CelestialId,
} from '../solar/planetData';
import type { SimulationParams, TransformTelemetry } from '../solar/SolarSystemEngine';

export type DockTab = 'controls' | 'planets' | 'info' | 'scenegraph';

interface ControlDockProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activeTab: DockTab;
  onChangeTab: (tab: DockTab) => void;
  params: SimulationParams;
  onUpdateParams: (updater: (prev: SimulationParams) => SimulationParams) => void;
  selectedBodyId: CelestialId | null;
  onSelectBody: (id: CelestialId) => void;
  onResetTransforms: () => void;
  onResetCamera: () => void;
  telemetry: TransformTelemetry;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  isCollapsed,
  onToggleCollapse,
  activeTab,
  onChangeTab,
  params,
  onUpdateParams,
  selectedBodyId,
  onSelectBody,
  onResetTransforms,
  onResetCamera,
  telemetry,
}) => {
  const activeBodyConfig: CelestialBodyConfig =
    ALL_BODIES_CONFIG.find((b) => b.id === (selectedBodyId ?? 'sun')) ?? ALL_BODIES_CONFIG[0];

  const selectedIndividualScale = params.perPlanetScale[activeBodyConfig.id] ?? 1.0;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
      style={{ width: 'min(940px, 95vw)' }}
    >
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!isCollapsed}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg bg-[#0b101d] border border-slate-700/80 text-xs font-medium text-slate-200 hover:text-white hover:border-sky-500/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {isCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
            <span>Tampilkan Kontrol (H)</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-sky-400" />
            <span>Sembunyikan Kontrol (H)</span>
          </>
        )}
      </button>

      {/* Main Dock Container */}
      <div
        className={`pointer-events-auto w-full rounded-xl bg-[#0b101d]/95 border border-slate-800 shadow-2xl transition-all duration-200 ease-out overflow-hidden ${
          isCollapsed ? 'max-h-0 opacity-0 border-0 pointer-events-none' : 'max-h-[380px] opacity-100'
        }`}
      >
        {/* Top Row: Play/Pause, Tabs, and Live Transform Readout */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-800/90 bg-[#080c17]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateParams((prev) => ({ ...prev, isPlaying: !prev.isPlaying }))
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                params.isPlaying
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
              }`}
            >
              {params.isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Jeda</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Putar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onResetTransforms}
              title="Reset posisi orbit dan rotasi awal"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800/80 text-slate-200 border border-slate-700/80 hover:bg-slate-700/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Reset Orbit</span>
            </button>
          </div>

          {/* Segmented Tab Bar */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05070d] border border-slate-800">
            <button
              type="button"
              onClick={() => onChangeTab('controls')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'controls'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Transformasi 3D</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('planets')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'planets'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Objek & Tampilan</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('info')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'info'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>Info Planet</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('scenegraph')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'scenegraph'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" />
              <span>Scene Graph</span>
            </button>
          </div>

          {/* Live Compact Telemetry (Unboxed Text) */}
          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 font-mono-tabular">
            <span className="text-slate-200 font-medium">{activeBodyConfig.name}</span>
            <span aria-hidden="true">·</span>
            <span>
              T({telemetry.position.x.toFixed(1)}, {telemetry.position.z.toFixed(1)})
            </span>
            <span aria-hidden="true">·</span>
            <span>R {telemetry.rotationYDeg.toFixed(0)}°</span>
            <span aria-hidden="true">·</span>
            <span>S {telemetry.scaleFactor.toFixed(2)}x</span>
          </div>
        </div>

        {/* Tab Content Body */}
        <div className="p-4">
          {activeTab === 'controls' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Simulation Speed */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sim-speed" className="text-slate-300 font-medium">
                    Kecepatan Simulasi
                  </label>
                  <span className="font-mono-tabular text-sky-300">
                    {params.simulationSpeed.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="sim-speed"
                  type="range"
                  min={0.1}
                  max={5.0}
                  step={0.05}
                  value={params.simulationSpeed}
                  onChange={(e) =>
                    onUpdateParams((prev) => ({
                      ...prev,
                      simulationSpeed: parseFloat(e.target.value),
                    }))
                  }
                  className="solar-slider w-full"
                />
                <span className="text-[11px] text-slate-500">Pengali waktu global</span>
              </div>

              {/* 2. Revolution Speed (Translation) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="rev-speed" className="text-slate-300 font-medium">
                    Kecepatan Revolusi
                  </label>
                  <span className="font-mono-tabular text-sky-300">
                    {params.revolutionSpeedMultiplier.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="rev-speed"
                  type="range"
                  min={0}
                  max={4.0}
                  step={0.05}
                  value={params.revolutionSpeedMultiplier}
                  onChange={(e) =>
                    onUpdateParams((prev) => ({
                      ...prev,
                      revolutionSpeedMultiplier: parseFloat(e.target.value),
                    }))
                  }
                  className="solar-slider w-full"
                />
                <span className="text-[11px] text-slate-500">Transformasi Translasi orbit</span>
              </div>

              {/* 3. Axis Rotation Speed (Rotation) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="rot-speed" className="text-slate-300 font-medium">
                    Kecepatan Rotasi
                  </label>
                  <span className="font-mono-tabular text-sky-300">
                    {params.rotationSpeedMultiplier.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="rot-speed"
                  type="range"
                  min={0}
                  max={4.0}
                  step={0.05}
                  value={params.rotationSpeedMultiplier}
                  onChange={(e) =>
                    onUpdateParams((prev) => ({
                      ...prev,
                      rotationSpeedMultiplier: parseFloat(e.target.value),
                    }))
                  }
                  className="solar-slider w-full"
                />
                <span className="text-[11px] text-slate-500">Transformasi Rotasi sumbu Y</span>
              </div>

              {/* 4. Visual Planet Scale (Scaling) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="planet-scale" className="text-slate-300 font-medium">
                    Ukuran Visual Planet
                  </label>
                  <span className="font-mono-tabular text-sky-300">
                    {params.globalPlanetScale.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="planet-scale"
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.05}
                  value={params.globalPlanetScale}
                  onChange={(e) =>
                    onUpdateParams((prev) => ({
                      ...prev,
                      globalPlanetScale: parseFloat(e.target.value),
                    }))
                  }
                  className="solar-slider w-full"
                />
                <span className="text-[11px] text-slate-500">Transformasi Scaling seragam</span>
              </div>
            </div>
          )}

          {activeTab === 'planets' && (
            <div className="flex flex-col gap-3">
              {/* Celestial Body Selector Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onResetCamera}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedBodyId === null
                      ? 'bg-sky-500/20 text-sky-200 border-sky-500/50'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  Semua Tata Surya
                </button>
                {ALL_BODIES_CONFIG.map((body) => {
                  const isSelected = selectedBodyId === body.id;
                  return (
                    <button
                      key={body.id}
                      type="button"
                      onClick={() => onSelectBody(body.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-sky-500/20 text-white border-sky-400'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: body.accentColor }}
                      />
                      <span>{body.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Layer Visibility & Camera Follow Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateParams((prev) => ({ ...prev, showOrbits: !prev.showOrbits }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      params.showOrbits
                        ? 'bg-slate-800 text-sky-300 border-sky-500/40'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    Garis Orbit: {params.showOrbits ? 'Aktif' : 'Nonaktif'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateParams((prev) => ({ ...prev, showLabels: !prev.showLabels }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      params.showLabels
                        ? 'bg-slate-800 text-sky-300 border-sky-500/40'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    Label Planet: {params.showLabels ? 'Aktif' : 'Nonaktif'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateParams((prev) => ({
                        ...prev,
                        showAsteroidBelt: !prev.showAsteroidBelt,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      params.showAsteroidBelt
                        ? 'bg-slate-800 text-sky-300 border-sky-500/40'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    Sabuk Asteroid: {params.showAsteroidBelt ? 'Aktif' : 'Nonaktif'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateParams((prev) => ({
                        ...prev,
                        followSelected: !prev.followSelected,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      params.followSelected
                        ? 'bg-slate-800 text-sky-300 border-sky-500/40'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    Kamera Mengikuti: {params.followSelected ? 'Aktif' : 'Bebas'}
                  </button>
                </div>

                {/* Individual Selected Body Scale Slider */}
                <div className="flex items-center gap-3 min-w-[230px]">
                  <label
                    htmlFor="individual-scale"
                    className="text-xs text-slate-300 whitespace-nowrap"
                  >
                    Skala {activeBodyConfig.name}:
                  </label>
                  <input
                    id="individual-scale"
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={selectedIndividualScale}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      const id = activeBodyConfig.id;
                      onUpdateParams((prev) => ({
                        ...prev,
                        perPlanetScale: {
                          ...prev.perPlanetScale,
                          [id]: val,
                        },
                      }));
                    }}
                    className="solar-slider flex-1"
                  />
                  <span className="font-mono-tabular text-xs text-sky-300 w-10 text-right">
                    {selectedIndividualScale.toFixed(2)}x
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5 flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeBodyConfig.accentColor }}
                  />
                  <h2 className="font-display text-base font-bold text-white">
                    {activeBodyConfig.name}
                  </h2>
                  <span className="text-xs text-slate-400">
                    {activeBodyConfig.englishName} · {activeBodyConfig.category}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {activeBodyConfig.description}
                </p>
                <div className="text-[11px] text-slate-400 pt-1">
                  Metode Tekstur: <span className="text-sky-300">{activeBodyConfig.textureMethod}</span>
                </div>
              </div>

              <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-2 rounded-lg bg-[#070a13] border border-slate-800/90">
                  <div className="text-[11px] text-slate-400">Diameter</div>
                  <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5">
                    {activeBodyConfig.realStats.diameterKm}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#070a13] border border-slate-800/90">
                  <div className="text-[11px] text-slate-400">Jarak Orbit</div>
                  <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5">
                    {activeBodyConfig.realStats.distanceAU}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#070a13] border border-slate-800/90">
                  <div className="text-[11px] text-slate-400">Periode Revolusi</div>
                  <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5">
                    {activeBodyConfig.realStats.orbitalPeriod}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#070a13] border border-slate-800/90">
                  <div className="text-[11px] text-slate-400">Periode Rotasi</div>
                  <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5">
                    {activeBodyConfig.realStats.rotationPeriod}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#070a13] border border-slate-800/90">
                  <div className="text-[11px] text-slate-400">Kemiringan Sumbu</div>
                  <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5">
                    {activeBodyConfig.axialTiltDeg}°
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#070a13] border border-slate-800/90">
                  <div className="text-[11px] text-slate-400">Suhu / Satelit</div>
                  <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5 truncate">
                    {activeBodyConfig.realStats.surfaceTemp} · {activeBodyConfig.realStats.moonsCount}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'scenegraph' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Left: Scene Graph Tree Hierarchy */}
              <div className="md:col-span-7 max-h-[168px] overflow-y-auto solar-scroll pr-2 border border-slate-800/80 rounded-lg bg-[#070a13] p-2.5">
                <div className="text-xs font-semibold text-slate-200 mb-1.5">
                  THREE.Group Hierarchy — Solar System
                </div>
                <div className="flex flex-col gap-1 text-xs font-mono-tabular">
                  <button
                    type="button"
                    onClick={() => onSelectBody('sun')}
                    className={`flex items-center justify-between px-2 py-1 rounded text-left cursor-pointer transition-colors ${
                      selectedBodyId === 'sun'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'text-slate-300 hover:bg-slate-800/70'
                    }`}
                  >
                    <span>├─ Sun (Group + PointLight + Corona)</span>
                    <span className="text-[11px] text-slate-500">SphereGeometry</span>
                  </button>

                  {PLANETS_CONFIG.map((p, idx) => {
                    const isLast = idx === PLANETS_CONFIG.length - 1;
                    const branch = isLast ? '└─' : '├─';
                    const subBranch = isLast ? '   └─' : '│  └─';
                    const isSelected = selectedBodyId === p.id;
                    return (
                      <div key={p.id} className="flex flex-col">
                        <div className="text-slate-500 px-2 py-0.5">
                          {branch} {p.orbitNodeName} (THREE.Group)
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectBody(p.id)}
                          className={`flex items-center justify-between px-2 py-1 rounded text-left cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'text-slate-200 hover:bg-slate-800/70'
                          }`}
                        >
                          <span>
                            {subBranch} {p.englishName}
                            {p.hasRings ? ' (+ RingGeometry)' : ''}
                            {p.hasMoon ? ' (+ Moon Orbit)' : ''}
                          </span>
                          <span className="text-[11px] text-slate-500">{p.name}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Live 3D Geometric Transformation Matrices / Values */}
              <div className="md:col-span-5 flex flex-col justify-between gap-2 p-3 rounded-lg bg-[#070a13] border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    Transformasi Aktif: {activeBodyConfig.name}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    {telemetry.fps} FPS
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1.5 text-xs font-mono-tabular">
                  <div className="flex items-center justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">1. Translation (Position)</span>
                    <span className="text-emerald-300">
                      ({telemetry.position.x.toFixed(2)}, {telemetry.position.y.toFixed(2)},{' '}
                      {telemetry.position.z.toFixed(2)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">2. Rotation (Axis Y / Orbit)</span>
                    <span className="text-amber-300">
                      {telemetry.rotationYDeg.toFixed(1)}° / {telemetry.orbitAngleDeg.toFixed(1)}°
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-400">3. Scaling (XYZ Factor)</span>
                    <span className="text-sky-300">
                      ({telemetry.scaleFactor.toFixed(2)}, {telemetry.scaleFactor.toFixed(2)},{' '}
                      {telemetry.scaleFactor.toFixed(2)})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
