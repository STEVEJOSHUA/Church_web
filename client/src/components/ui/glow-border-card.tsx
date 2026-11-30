import React from "react";
import { cn } from "@/lib/utils";

export interface GlowBorderCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  width?: string;
  height?: string;
  aspectRatio?: string;
  borderRadius?: string;
  animationDuration?: number;
  gradientColors?: string[];
  borderWidth?: string;
  blurAmount?: string;
  inset?: string;
  colorPreset?: "nature" | "ocean" | "sunset" | "aurora" | "custom";
  paused?: boolean;
}

const colorPresets: Record<string, string[]> = {
  nature: ["#669900", "#88bb22", "#99cc33", "#aaddaa", "#ccee66", "#006699", "#228888", "#3399cc", "#55aacc", "#669900"],
  ocean: ["#006699", "#1177aa", "#2288bb", "#3399cc", "#44aadd", "#55bbee", "#66ccff", "#44bbee", "#2299cc", "#006699"],
  sunset: ["#ff6600", "#ff7711", "#ff8822", "#ff9900", "#ffaa22", "#ffbb44", "#ffcc00", "#ff9933", "#ff7722", "#ff6600"],
  aurora: ["#00ff87", "#22ffaa", "#44ffcc", "#60efff", "#88ddff", "#bb99ff", "#dd77ee", "#ff68f0", "#ff55cc", "#00ff87"],
  custom: ["#1e3a5f", "#c9a227", "#3d5a80", "#e9c46a", "#1e3a5f", "#c9a227", "#3d5a80", "#e9c46a", "#1e3a5f", "#c9a227"],
};

export const GlowBorderCard = React.forwardRef<HTMLDivElement, GlowBorderCardProps>(
  (
    {
      children,
      className,
      width,
      height,
      aspectRatio,
      borderRadius = "0.9rem",
      animationDuration = 6,
      gradientColors,
      borderWidth = "2px",
      blurAmount = "10px",
      inset = "-2px",
      colorPreset = "custom",
      paused = false,
      style,
      ...props
    },
    ref
  ) => {
    const colors = gradientColors || colorPresets[colorPreset] || colorPresets.custom;
    const colorVars: Record<string, string> = {};
    for (let i = 0; i < 10; i++) {
      colorVars[`--glow-color-${i + 1}`] = colors[i % colors.length];
    }

    return (
      <div
        ref={ref}
        className={cn("relative isolate overflow-hidden bg-card", className)}
        style={{
          width: width || "100%",
          height: height || "auto",
          aspectRatio: height ? undefined : aspectRatio,
          borderRadius,
          "--glow-animation-duration": `${animationDuration}s`,
          ...colorVars,
          ...style,
        } as React.CSSProperties}
        {...props}
      >
        <div
          className={cn("glow-conic pointer-events-none absolute -z-10 rounded-[inherit]", paused && "[animation-play-state:paused]")}
          style={{ inset, borderWidth, filter: `blur(${blurAmount})` }}
        />
        <div className="relative z-10 h-full w-full rounded-[inherit] bg-card">{children}</div>
      </div>
    );
  }
);

GlowBorderCard.displayName = "GlowBorderCard";
export default GlowBorderCard;
