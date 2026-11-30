import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface HighlightItem {
  label: string;
  color?: string;
  href?: string;
  onSelect?: () => void;
}

export interface HighlightGridProps {
  rows?: HighlightItem[][];
  colors?: string[];
  transitionDuration?: number;
  highlightFirst?: boolean;
  className?: string;
}

const DEFAULT_COLORS = ["#1e3a5f", "#c9a227", "#3d5a80", "#04A777", "#E24E1B", "#2176FF", "#5B8C5A", "#22AAA1"];

export function HighlightGrid({
  rows = [[{ label: "People" }, { label: "Events" }, { label: "Groups" }]],
  colors = DEFAULT_COLORS,
  transitionDuration = 250,
  highlightFirst = true,
  className,
}: HighlightGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<number, HTMLElement>>(new Map());
  const activeRef = useRef<{ gi: number; color: string } | null>(null);
  const [active, setActive] = useState<number | null>(highlightFirst ? 0 : null);

  const gridRows = useMemo(() => {
    let gi = 0;
    return rows.map((row) =>
      row.map((item) => {
        const idx = gi++;
        return { ...item, color: item.color ?? colors[idx % colors.length], gi: idx };
      })
    );
  }, [rows, colors]);

  const moveTo = useCallback((gi: number, color: string) => {
    const grid = gridRef.current;
    const highlight = highlightRef.current;
    const el = cellRefs.current.get(gi);
    if (!grid || !highlight || !el) return;
    const rect = el.getBoundingClientRect();
    const crect = grid.getBoundingClientRect();
    highlight.style.transform = `translate(${rect.left - crect.left}px, ${rect.top - crect.top}px)`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
    highlight.style.backgroundColor = color;
    activeRef.current = { gi, color };
  }, []);

  useEffect(() => {
    if (highlightFirst && gridRows[0]?.[0]) {
      const first = gridRows[0][0];
      const h = highlightRef.current;
      if (h) {
        h.style.transitionDuration = "0s";
        moveTo(first.gi, first.color);
        requestAnimationFrame(() => {
          if (h) h.style.transitionDuration = `${transitionDuration}ms`;
        });
      }
    }
    const onResize = () => {
      if (activeRef.current) moveTo(activeRef.current.gi, activeRef.current.color);
    };
    const grid = gridRef.current;
    const ro = grid ? new ResizeObserver(onResize) : null;
    if (grid && ro) ro.observe(grid);
    window.addEventListener("resize", onResize);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [gridRows, highlightFirst, moveTo, transitionDuration]);

  return (
    <div className={cn("relative flex h-full w-full items-center justify-center overflow-hidden", className)}>
      <div ref={gridRef} className="relative mx-auto flex min-h-[9rem] w-full flex-col overflow-hidden rounded-2xl border border-black/10 dark:border-white/15">
        <div
          ref={highlightRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-0"
          style={{
            backgroundImage:
              "radial-gradient(120% 120% at 50% 0%, rgba(255,255,255,0.28), rgba(255,255,255,0) 52%), linear-gradient(180deg, rgba(255,255,255,0) 55%, rgba(0,0,0,0.22))",
            transitionProperty: "transform, width, height, background-color",
            transitionDuration: `${transitionDuration}ms`,
            transitionTimingFunction: "ease",
          }}
        />
        {gridRows.map((row, r) => (
          <div key={r} className={cn("grid flex-1 grid-cols-2 sm:flex", r < gridRows.length - 1 && "border-b border-black/10 dark:border-white/15")}>
            {row.map((cell, c) => {
              const isActive = active === cell.gi;
              return (
                <button
                  key={cell.gi}
                  type="button"
                  ref={(el) => {
                    if (el) cellRefs.current.set(cell.gi, el);
                    else cellRefs.current.delete(cell.gi);
                  }}
                  onMouseEnter={() => {
                    setActive(cell.gi);
                    moveTo(cell.gi, cell.color);
                  }}
                  onFocus={() => {
                    setActive(cell.gi);
                    moveTo(cell.gi, cell.color);
                  }}
                  onClick={() => cell.onSelect?.()}
                  className={cn(
                    "flex h-full min-h-[3.75rem] flex-1 items-center justify-center px-2 sm:min-h-[4.5rem]",
                    c < row.length - 1 && "border-r border-black/10 dark:border-white/15",
                    c === row.length - 1 && row.length % 2 === 1 && "col-span-2 border-r-0 sm:col-span-1"
                  )}
                >
                  <span
                    className={cn(
                      "relative z-[2] px-1 text-center font-mono text-[11px] font-medium uppercase tracking-wide transition-colors duration-200 sm:text-[13px]",
                      isActive ? "text-white" : "text-foreground/70"
                    )}
                  >
                    {cell.label}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default HighlightGrid;
