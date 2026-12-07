import { useEffect, useRef } from 'react';
import {
  SubpageBackdropEngine,
  SubpageVariant,
} from '../three/SubpageBackdropEngine';

interface SpatialBackdropProps {
  variant: SubpageVariant;
  scrollProgress: number;
  activeSectionIndex: number;
}

/**
 * Isolated WebGL backdrop wrapper so React state updates on Bio/Statement
 * never tear down or reset the live 3D sky chamber behind the floating glass windows.
 */
export function SpatialBackdrop({
  variant,
  scrollProgress,
  activeSectionIndex,
}: SpatialBackdropProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SubpageBackdropEngine | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let engine: SubpageBackdropEngine | null = null;
    try {
      engine = new SubpageBackdropEngine(container, variant);
      engineRef.current = engine;
    } catch {
      engineRef.current = null;
    }

    return () => {
      if (engine) {
        engine.dispose();
      }
      engineRef.current = null;
    };
  }, [variant]);

  useEffect(() => {
    engineRef.current?.setScrollProgress(scrollProgress);
  }, [scrollProgress]);

  useEffect(() => {
    engineRef.current?.setActiveSectionIndex(activeSectionIndex);
  }, [activeSectionIndex]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden"
      style={{
        background:
          'linear-gradient(180deg, #4fa8f0 0%, #9ad6ff 48%, #e4f5ff 100%)',
      }}
    >
      {/* Dedicated empty mount node for WebGLRenderer */}
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
}
