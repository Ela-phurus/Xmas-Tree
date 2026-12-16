import { useCallback, useEffect, useRef, useState } from 'react';
import { TreeSceneManager } from './scene/TreeSceneManager';
import { ControlDock } from './components/ControlDock';
import {
  SHIMMER_THEMES,
  type FireworkPhase,
  type GalaxyPhase,
  type ShimmerMode,
} from './types/scene';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TreeSceneManager | null>(null);

  const [shimmerMode, setShimmerMode] = useState<ShimmerMode>('aurora');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [fireworkPhase, setFireworkPhase] = useState<FireworkPhase>('idle');
  const [galaxyPhase, setGalaxyPhase] = useState<GalaxyPhase>('tree');
  const [contextLost, setContextLost] = useState<boolean>(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const manager = new TreeSceneManager(container, {
      onFireworkPhaseChange: (phase) => setFireworkPhase(phase),
      onGalaxyPhaseChange: (phase) => setGalaxyPhase(phase),
      onContextLost: (lost) => setContextLost(lost),
    });
    sceneRef.current = manager;

    setAutoRotate(manager.getDefaultAutoRotate());

    return () => {
      manager.dispose();
      sceneRef.current = null;
    };
  }, []);

  const handleCyclePalette = useCallback(() => {
    setShimmerMode((prev) => {
      const idx = SHIMMER_THEMES.findIndex((t) => t.id === prev);
      const next = SHIMMER_THEMES[(idx + 1) % SHIMMER_THEMES.length].id;
      sceneRef.current?.setShimmerMode(next);
      return next;
    });
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      sceneRef.current?.setAutoRotate(next);
      return next;
    });
  }, []);

  const handleTriggerFireworks = useCallback(() => {
    sceneRef.current?.triggerFireworks();
  }, []);

  const handleTriggerSupernova = useCallback(() => {
    sceneRef.current?.triggerSupernova();
  }, []);

  const handleResetAll = useCallback(() => {
    const manager = sceneRef.current;
    if (!manager) return;
    manager.resetAll();
    setShimmerMode('aurora');
    setAutoRotate(manager.getDefaultAutoRotate());
    setFireworkPhase('idle');
  }, []);

  // Keyboard shortcuts: P (Cycle Palette), Space (Auto Orbit), F (Fireworks), G (Supernova), R (Reset All)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        handleCyclePalette();
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleToggleAutoRotate();
      } else if (e.key === 'f' || e.key === 'F') {
        handleTriggerFireworks();
      } else if (e.key === 'g' || e.key === 'G') {
        handleTriggerSupernova();
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCyclePalette,
    handleToggleAutoRotate,
    handleTriggerFireworks,
    handleTriggerSupernova,
    handleResetAll,
  ]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#010307]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D ASCII Christmas Tree Viewport"
      />

      {/* WebGL Context Recovery Notice */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#010307]/90 p-6 text-center"
        >
          <div className="max-w-sm rounded-xl border border-sky-200/20 bg-[#0b1629] p-6">
            <h2 className="font-display text-xl font-medium text-slate-100">
              Graphics Context Paused
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Your display driver briefly reset WebGL. The 3D scene will resume automatically.
            </p>
          </div>
        </div>
      )}

      {/* 5-Button Bottom Control Dock */}
      <ControlDock
        shimmerMode={shimmerMode}
        autoRotate={autoRotate}
        fireworkPhase={fireworkPhase}
        galaxyPhase={galaxyPhase}
        onCyclePalette={handleCyclePalette}
        onToggleAutoRotate={handleToggleAutoRotate}
        onTriggerFireworks={handleTriggerFireworks}
        onTriggerSupernova={handleTriggerSupernova}
        onResetAll={handleResetAll}
      />
    </main>
  );
}
