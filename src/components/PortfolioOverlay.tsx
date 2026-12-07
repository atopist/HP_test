import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, ArrowUpRight, X } from 'lucide-react';
import { MenuWindowId, SPATIAL_MENU_WINDOWS } from '../types/portfolio';

interface PortfolioOverlayProps {
  hoveredWindow: MenuWindowId | null;
  selectedWindow: MenuWindowId | null;
  onSelectWindow: (id: MenuWindowId | null) => void;
  onResetView: () => void;
}

export function PortfolioOverlay({
  hoveredWindow,
  selectedWindow,
  onSelectWindow,
  onResetView,
}: PortfolioOverlayProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const activeConfig = selectedWindow
    ? SPATIAL_MENU_WINDOWS.find((w) => w.id === selectedWindow) ?? null
    : null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (event.key === 'Escape') {
        onResetView();
      } else if (event.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (event.key === '1') {
        onSelectWindow('bio');
      } else if (event.key === '2') {
        onSelectWindow('works');
      } else if (event.key === '3') {
        onSelectWindow('statement');
      } else if (event.key === '4') {
        onSelectWindow('contact');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onResetView, onSelectWindow]);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-end">
      {/* Bottom Spatial Area: Selected Window Gateway Card + Collapsible Unified Bottom Dock */}
      <div className="relative flex flex-col items-center px-4 pb-5">
        {/* Focused Window Gateway Card (positioned low, never obstructing the central 3D window) */}
        {activeConfig && (
          <section
            aria-live="polite"
            className="pointer-events-auto mb-3 w-full max-w-xl rounded-2xl border border-white/85 bg-[#f2f9ff]/92 px-6 py-4 shadow-[0_14px_40px_rgba(11,68,125,0.14)] transition-all duration-200"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-medium text-[#0f5291]/80">
                  <span className="tabular-nums">{activeConfig.index}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeConfig.koreanLabel}</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-geometric">{activeConfig.routePath}</span>
                </div>
                <h2 className="mt-0.5 font-editorial text-2xl font-medium text-[#072b4e]">
                  {activeConfig.label}
                </h2>
              </div>

              <button
                type="button"
                onClick={onResetView}
                aria-label="전체 공간으로 돌아가기"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#0b3c6b]/75 hover:bg-[#d8eeff] hover:text-[#072b4e] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0d5ca6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#14436e]/85">
              {activeConfig.previewSummary}
            </p>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#9bd0fa]/40 pt-3">
              <span className="text-xs text-[#154c7e]/75">
                다음 단계에서 <strong className="font-medium text-[#083056]">{activeConfig.label}</strong> 상세 페이지와 연결됩니다
              </span>
              <button
                type="button"
                onClick={onResetView}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5ca6] px-4 py-2 text-xs font-medium text-white hover:bg-[#094884] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d5ca6]"
              >
                <span>메인 공간으로</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

        {/* Collapsible Unified Bottom Spatial Dock */}
        <div className="pointer-events-auto flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            aria-expanded={!dockCollapsed}
            className="mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/80 bg-[#f0f8ff]/88 px-3.5 py-1 text-[11px] font-medium text-[#0c4275] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0d5ca6]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>메뉴 열기</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>메뉴 숨기기</span>
              </>
            )}
          </button>

          <nav
            aria-label="공간 포트폴리오 메뉴"
            className={`transition-all duration-200 ease-out ${
              dockCollapsed
                ? 'pointer-events-none translate-y-6 opacity-0 h-0 overflow-hidden'
                : 'translate-y-0 opacity-100'
            }`}
          >
            <div className="flex items-center gap-1.5 rounded-2xl border border-white/85 bg-[#f2f9ff]/90 p-1.5 shadow-[0_10px_32px_rgba(12,68,125,0.13)] max-w-[94vw] overflow-x-auto">
              <button
                type="button"
                onClick={onResetView}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0d5ca6] ${
                  selectedWindow === null
                    ? 'bg-[#0d5ca6] text-white'
                    : 'text-[#0b3b68] hover:bg-[#d8eeff]/80'
                }`}
              >
                Overview
              </button>

              <div className="h-4 w-px bg-[#9bcff8]/55 mx-0.5 shrink-0" aria-hidden="true" />

              {SPATIAL_MENU_WINDOWS.map((item) => {
                const isSelected = selectedWindow === item.id;
                const isHovered = hoveredWindow === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectWindow(item.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0d5ca6] ${
                      isSelected
                        ? 'bg-[#0d5ca6] text-white'
                        : isHovered
                          ? 'bg-[#cbe7ff] text-[#072b4e]'
                          : 'text-[#0b3b68] hover:bg-[#dcefff]'
                    }`}
                  >
                    <span className="mr-1.5 opacity-65 tabular-nums">{item.index}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="h-4 w-px bg-[#9bcff8]/55 mx-0.5 shrink-0" aria-hidden="true" />

              <button
                type="button"
                onClick={onResetView}
                title="시점 초기화"
                aria-label="시점 초기화"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#0b3b68] hover:bg-[#dcefff] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0d5ca6]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
