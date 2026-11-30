"use client";

import React, { memo, forwardRef, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface LiquidMetalProps {
  colorBack?: string;
  colorTint?: string;
  speed?: number;
  repetition?: number;
  distortion?: number;
  scale?: number;
  className?: string;
  style?: React.CSSProperties;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function FallbackMetal({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={cn("absolute inset-0 z-0 overflow-hidden", className)}
      style={{
        ...style,
        background:
          "linear-gradient(135deg, #6b7280 0%, #e5e7eb 35%, #9ca3af 55%, #f9fafb 75%, #4b5563 100%)",
        backgroundSize: "200% 200%",
      }}
    />
  );
}

export const LiquidMetal = memo(function LiquidMetal({
  colorBack = "#aaaaac",
  colorTint = "#ffffff",
  speed = 0.5,
  repetition = 4,
  distortion = 0.1,
  scale = 1,
  className,
  style,
}: LiquidMetalProps) {
  const reduced = usePrefersReducedMotion();
  const [Shader, setShader] = useState<React.ComponentType<Record<string, unknown>> | null>(null);

  useEffect(() => {
    if (reduced) return;
    let cancelled = false;
    import("@paper-design/shaders-react")
      .then((mod) => {
        if (!cancelled && mod.LiquidMetal) setShader(() => mod.LiquidMetal as React.ComponentType<Record<string, unknown>>);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [reduced]);

  if (reduced || !Shader) {
    return <FallbackMetal className={className} style={style} />;
  }

  return (
    <div className={cn("absolute inset-0 z-0 overflow-hidden", className)} style={style}>
      <Shader
        colorBack={colorBack}
        colorTint={colorTint}
        speed={speed}
        repetition={repetition}
        distortion={distortion}
        softness={0}
        shiftRed={0.3}
        shiftBlue={-0.3}
        angle={45}
        shape="none"
        scale={scale}
        fit="cover"
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
});

LiquidMetal.displayName = "LiquidMetal";

export interface LiquidMetalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  icon?: React.ReactNode;
  borderWidth?: number;
  metalConfig?: Omit<LiquidMetalProps, "className" | "style">;
  size?: "sm" | "md" | "lg";
}

export const LiquidMetalButton = forwardRef<HTMLButtonElement, LiquidMetalButtonProps>(
  (
    {
      children,
      icon,
      borderWidth = 3,
      metalConfig,
      size = "md",
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    const sizeStyles = {
      sm: "py-2 pl-2 pr-6 gap-3 text-sm",
      md: "py-3 pl-3 pr-8 gap-4 text-base",
      lg: "py-4 pl-4 pr-10 gap-6 text-lg",
    };
    const iconSizes = {
      sm: "w-8 h-8",
      md: "w-10 h-10",
      lg: "w-12 h-12",
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(
          "relative group cursor-pointer border-none bg-transparent p-0 outline-none transition-transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none",
          className
        )}
        {...props}
      >
        <div
          className="relative overflow-hidden rounded-full shadow-[0_20px_50px_-12px_rgba(0,0,0,0.25)]"
          style={{ padding: borderWidth }}
        >
          <LiquidMetal
            colorBack={metalConfig?.colorBack ?? "#888888"}
            colorTint={metalConfig?.colorTint ?? "#ffffff"}
            speed={metalConfig?.speed ?? 0.4}
            repetition={metalConfig?.repetition ?? 4}
            distortion={metalConfig?.distortion ?? 0.15}
            scale={metalConfig?.scale ?? 1}
            className="absolute inset-0 z-0 rounded-full"
          />
          <div
            className={cn(
              "relative z-10 flex items-center rounded-full bg-white dark:bg-black",
              "transition-colors duration-200 group-hover:bg-neutral-50 dark:group-hover:bg-neutral-900",
              sizeStyles[size]
            )}
          >
            {icon && (
              <div
                className={cn(
                  "flex items-center justify-center rounded-full bg-neutral-100 dark:bg-neutral-800",
                  iconSizes[size]
                )}
              >
                <span className="text-neutral-700 dark:text-neutral-300">{icon}</span>
              </div>
            )}
            <span className="font-medium tracking-tight text-neutral-900 dark:text-white">{children}</span>
          </div>
        </div>
      </button>
    );
  }
);

LiquidMetalButton.displayName = "LiquidMetalButton";

export default LiquidMetalButton;

export function BrandBackdrop() {
  return (
    <>
      <LiquidMetal colorBack="#3d5a8c" colorTint="#f3d39a" speed={0.3} repetition={3} distortion={0.12} className="opacity-95" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0f1d36]/70 via-[#152238]/55 to-[#0f1d36]/80" />
    </>
  );
}
