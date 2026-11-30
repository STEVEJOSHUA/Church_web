import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface LightLinesProps {
  className?: string;
  linesOpacity?: number;
  lightsOpacity?: number;
  speedMultiplier?: number;
  gradientFrom?: string;
  gradientTo?: string;
  lightColor?: string;
  lineColor?: string;
  children?: React.ReactNode;
}

export function LightLines({
  className,
  linesOpacity = 0.08,
  lightsOpacity = 0.55,
  speedMultiplier = 1,
  gradientFrom = "hsl(222 47% 16%)",
  gradientTo = "hsl(222 40% 10%)",
  lightColor = "#fff8e7",
  lineColor = "rgba(255,255,255,0.35)",
  children,
}: LightLinesProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const lights = Array.from(container.querySelectorAll<SVGPathElement>(".light"));
    const state = lights.map(() => ({
      start: performance.now() - Math.random() * 4000,
      duration: (2.5 + Math.random() * 4) / speedMultiplier,
      from: -400,
      to: 400,
    }));
    let visible = true;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(container);
    const tick = (time: number) => {
      if (visible) {
        lights.forEach((el, i) => {
          const s = state[i];
          const progress = ((time - s.start) / 1000 / s.duration) % 1;
          el.style.transform = `translateY(${s.from + (s.to - s.from) * progress}px)`;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [speedMultiplier]);

  return (
    <div
      ref={containerRef}
      className={cn("absolute inset-0 overflow-hidden", className)}
      style={{ background: `linear-gradient(180deg, ${gradientFrom} 0%, ${gradientTo} 100%)` }}
    >
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1920 400" preserveAspectRatio="none" aria-hidden>
        <g opacity={linesOpacity}>
          {[180, 420, 760, 980, 1240, 1510, 1740].map((x) => (
            <rect key={x} x={x} width="2" height="400" fill={lineColor} />
          ))}
        </g>
        <g opacity={lightsOpacity} fill={lightColor}>
          <rect className="light" x="178" width="6" height="48" />
          <rect className="light" x="418" width="6" height="36" />
          <rect className="light" x="758" width="6" height="52" />
          <rect className="light" x="978" width="6" height="28" />
          <rect className="light" x="1238" width="6" height="44" />
          <rect className="light" x="1508" width="6" height="38" />
          <rect className="light" x="1738" width="6" height="50" />
        </g>
      </svg>
      {children}
    </div>
  );
}

export default LightLines;
