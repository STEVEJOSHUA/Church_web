"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

export function MorphText({
  words = ["Gather", "Serve", "Belong"],
  interval = 3000,
  subtext,
  className,
  textClassName,
}: {
  words?: string[];
  interval?: number;
  subtext?: string;
  className?: string;
  textClassName?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const filterId = `morph-threshold-${uid}`;
  const totalDuration = (interval / 1000) * words.length;
  const wordDuration = interval / 1000;
  const wordStyles = words.map((_, i) => ({
    animationDelay: `${i * wordDuration - totalDuration * 0.1}s`,
    animationDuration: `${totalDuration}s`,
  }));

  return (
    <div className={cn("relative flex flex-col items-center", className)}>
      <svg aria-hidden style={{ position: "absolute", width: 0, height: 0, pointerEvents: "none" }}>
        <defs>
          <filter id={filterId}>
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div
        className={cn("relative select-none font-display font-bold", textClassName)}
        style={{ filter: `url(#${filterId})` }}
      >
        <div className="relative flex h-[1.2em] min-w-[8ch] items-center justify-center">
          {words.map((word, i) => (
            <span
              key={`${word}-${i}`}
              className="absolute whitespace-nowrap"
              style={{
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                opacity: 0,
                animationName: "morph-word-rotate",
                animationTimingFunction: "ease-in-out",
                animationIterationCount: "infinite",
                animationFillMode: "both",
                ...wordStyles[i],
              }}
            >
              {word}
            </span>
          ))}
        </div>
      </div>
      {subtext && (
        <p className="mt-6 text-sm uppercase tracking-[0.2em] text-white/70">{subtext}</p>
      )}
      <style>{`
        @keyframes morph-word-rotate {
          0% { opacity: 0; filter: blur(16px); transform: translate(-50%, -50%) scale(0.85); }
          8%, 28% { opacity: 1; filter: blur(0); transform: translate(-50%, -50%) scale(1); }
          38% { opacity: 0; filter: blur(16px); transform: translate(-50%, -50%) scale(1.15); }
          100% { opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .absolute.whitespace-nowrap { animation: none !important; opacity: 0; }
          .absolute.whitespace-nowrap:first-child { opacity: 1 !important; filter: none !important; }
        }
      `}</style>
    </div>
  );
}
