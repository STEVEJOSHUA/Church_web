"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function ElasticStack({
  items,
  itemSize = 40,
  overlap = 14,
  className,
}: {
  items: { id: string; image?: string; name?: string; subtitle?: string }[];
  itemSize?: number;
  overlap?: number;
  className?: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <div
      className={cn("flex items-center", className)}
      onMouseLeave={() => setHoveredIndex(null)}
    >
      {items.map((item, i) => {
        const isHovered = hoveredIndex === i;
        let translateX = 0;
        if (hoveredIndex !== null && i !== hoveredIndex) {
          translateX = i > hoveredIndex ? 8 : -8;
        }
        const label = [item.name, item.subtitle].filter(Boolean).join(" · ");
        return (
          <Tooltip key={item.id} delayDuration={100}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onMouseEnter={() => setHoveredIndex(i)}
                onFocus={() => setHoveredIndex(i)}
                aria-label={label || "Birthday"}
                title={label || "Birthday"}
                className={cn(
                  "relative isolate overflow-hidden rounded-full border-2 border-background bg-muted transition-transform duration-300",
                  isHovered && "z-10 scale-110"
                )}
                style={{
                  width: itemSize,
                  height: itemSize,
                  marginLeft: i === 0 ? 0 : -overlap,
                  transform: `translateX(${translateX}px)`,
                }}
              >
                {item.image ? (
                  <img src={item.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-xs font-semibold text-muted-foreground">
                    {(item.name || "?").charAt(0)}
                  </span>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-[14rem] text-center">
              <p className="font-medium">{item.name || "Member"}</p>
              {item.subtitle ? <p className="text-xs text-muted-foreground">{item.subtitle}</p> : null}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
