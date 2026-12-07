import { useEffect, useRef, useState } from 'react';
import { SpatialPortfolioEngine } from '../three/SpatialPortfolioEngine';
import { MenuWindowId, SPATIAL_MENU_WINDOWS } from '../types/portfolio';

interface SpatialCanvasProps {
  selectedWindow: MenuWindowId | null;
  resetSignal: number;
  onHoverChange: (id: MenuWindowId | null) => void;
  onSelectWindow: (id: MenuWindowId | null) => void;
}

export function SpatialCanvas({
  selectedWindow,
  resetSignal,
  onHoverChange,
  onSelectWindow,
}: SpatialCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpatialPortfolioEngine | null>(null);
  const callbacksRef = useRef({ onHoverChange, onSelectWindow });

  const [webglUnavailable, setWebglUnavailable] = useState(false);

  callbacksRef.current = { onHoverChange, onSelectWindow };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let engine: SpatialPortfolioEngine | null = null;
    try {
      engine = new SpatialPortfolioEngine(container, {
        onHoverChange: (id) => callbacksRef.current.onHoverChange(id),
        onSelectWindow: (id) => callbacksRef.current.onSelectWindow(id),
        onContextLostChange: (lost) => setWebglUnavailable(lost),
      });
      engineRef.current = engine;
    } catch {
      setWebglUnavailable(true);
    }

    return () => {
      if (engine) {
        engine.dispose();
      }
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.focusWindow(selectedWindow);
  }, [selectedWindow]);

  useEffect(() => {
    if (resetSignal === 0 || !engineRef.current) return;
    engineRef.current.resetCamera();
  }, [resetSignal]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Isolated WebGL mount container: kept completely empty of React children */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Lee Tae Yong 3D Spatial Portfolio Canvas"
      />

      {/* Graceful 2D sky-gradient fallback if WebGL is unavailable or context is lost */}
      {webglUnavailable && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center p-8 text-center"
          style={{
            background:
              'linear-gradient(180deg, #3c98e8 0%, #8cd0ff 48%, #e4f5ff 100%)',
          }}
        >
          <p className="text-xs tracking-[0.26em] text-[#0c3f70]/80 mb-3">
            ARTIST PORTFOLIO
          </p>
          <h1 className="font-editorial text-5xl md:text-6xl font-medium tracking-wide text-[#082d52] mb-8">
            LEE TAE YONG
          </h1>
          <div className="grid grid-cols-2 gap-4 max-w-xl w-full">
            {SPATIAL_MENU_WINDOWS.map((win) => (
              <button
                key={win.id}
                type="button"
                onClick={() => onSelectWindow(win.id)}
                className="text-left p-5 rounded-xl bg-white/75 border border-white/80 hover:bg-white/95 transition-colors"
              >
                <div className="text-xs text-[#0e4d88]/70 mb-1">
                  {win.index} · {win.koreanLabel}
                </div>
                <div className="font-editorial text-2xl text-[#082d52]">
                  {win.label}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
