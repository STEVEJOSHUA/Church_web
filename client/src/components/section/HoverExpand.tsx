import type { ReactNode } from "react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type ExpandPanel = {
  id: string;
  title: string;
  subtitle?: string;
  body?: string;
  footer?: ReactNode;
  onOpen?: () => void;
};

export function HoverExpand({
  items,
  className,
}: {
  items: ExpandPanel[];
  className?: string;
}) {
  const [active, setActive] = useState(0);
  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-2 sm:h-[260px] sm:flex-row sm:overflow-hidden",
        className
      )}
    >
      {items.map((item, index) => {
        const isActive = active === index;
        return (
          <button
            key={item.id}
            type="button"
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onClick={() => {
              setActive(index);
              item.onOpen?.();
            }}
            className={cn(
              "relative overflow-hidden rounded-2xl border text-left transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]",
              isActive
                ? "min-h-[9.5rem] flex-[1.8] bg-primary text-primary-foreground shadow-lg sm:min-h-0"
                : "min-h-[4.5rem] flex-[0.7] bg-card hover:bg-muted sm:min-h-0"
            )}
          >
            <div className="flex h-full flex-col justify-between p-4">
              <div>
                <p className={cn("font-display text-lg leading-tight", isActive ? "text-primary-foreground" : "text-foreground")}>
                  {item.title}
                </p>
                {item.subtitle ? (
                  <p className={cn("mt-1 text-xs", isActive ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    {item.subtitle}
                  </p>
                ) : null}
              </div>
              {isActive ? (
                <div className="mt-3 space-y-3 sm:mt-0">
                  {item.body ? <p className="line-clamp-3 text-sm text-primary-foreground/90">{item.body}</p> : null}
                  {item.footer}
                </div>
              ) : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}
