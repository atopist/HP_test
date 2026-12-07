import { ReactNode } from 'react';

interface SpatialGlassPanelProps {
  id?: string;
  indexLabel?: string;
  headerRight?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Unified Minority Report–inspired floating spatial glass window container
 * matching the 3D curved glass panels on the main homepage:
 * - Translucent sky-white crystalline surface (zero backdrop-filter over WebGL)
 * - Double-pane rear depth plate echoing the 3D parallax backing sheet
 * - Precision optical corner registration ticks
 * - Brushed silver-ice top & bottom architectural edge rails
 * - Subtle curved optical specular highlight arc across the upper glass
 */
export function SpatialGlassPanel({
  id,
  indexLabel,
  headerRight,
  children,
  className = '',
}: SpatialGlassPanelProps) {
  return (
    <div
      id={id}
      className={`group relative transition-transform duration-200 ease-out ${className}`}
    >
      {/* Offset rear parallax glass depth plate */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-2 inset-y-2.5 -z-10 rounded-[22px] border border-white/55 bg-[#bfe4ff]/28 shadow-[0_22px_50px_rgba(10,64,122,0.12)] print:hidden"
      />

      {/* Primary luminous floating glass surface */}
      <div className="relative overflow-hidden rounded-[20px] border border-white/90 bg-[#f4faff]/88 shadow-[0_14px_40px_rgba(11,68,125,0.13),inset_0_1px_0_rgba(255,255,255,0.95)] print:border-[#c8e0f4] print:bg-white print:shadow-none">
        {/* Brushed silver-ice metallic top suspension rail */}
        <div
          aria-hidden="true"
          className="h-[2.5px] w-full bg-gradient-to-r from-[#a6d4fa]/50 via-white to-[#a6d4fa]/50 print:hidden"
        />

        {/* Subtle curved optical glass highlight dome across upper edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_85%_70%_at_50%_-15%,rgba(255,255,255,0.78),rgba(196,232,255,0.14)_65%,transparent_100%)] print:hidden"
        />

        {/* Precision optical corner registration brackets (matching 3D main windows) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 border-t-[1.5px] border-l-[1.5px] border-[#0d5ca6]/45 print:hidden"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-3 h-3.5 w-3.5 border-t-[1.5px] border-r-[1.5px] border-[#0d5ca6]/45 print:hidden"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-3 h-3.5 w-3.5 border-b-[1.5px] border-l-[1.5px] border-[#0d5ca6]/45 print:hidden"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 h-3.5 w-3.5 border-b-[1.5px] border-r-[1.5px] border-[#0d5ca6]/45 print:hidden"
        />

        {/* Optional frosted window header strip */}
        {(indexLabel || headerRight) && (
          <div className="relative flex items-center justify-between gap-4 border-b border-[#b9defb]/65 bg-white/50 px-7 py-3 text-xs text-[#255785]">
            <span className="font-geometric font-medium tabular-nums tracking-wide">
              {indexLabel}
            </span>
            {headerRight && (
              <span className="font-geometric text-[#3e6d99]/80 truncate">
                {headerRight}
              </span>
            )}
          </div>
        )}

        {/* Inner Content */}
        <div className="relative px-6 py-7 sm:px-8 sm:py-9">{children}</div>

        {/* Brushed silver-ice metallic bottom suspension rail */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-[#a6d4fa]/40 via-white/95 to-[#a6d4fa]/40 print:hidden"
        />
      </div>
    </div>
  );
}
