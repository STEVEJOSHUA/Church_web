import React from "react";
import { cn } from "@/lib/utils";

export type PopButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

export function PopButton({ className, children = "Continue", ...props }: PopButtonProps) {
  return (
    <button
      className={cn(
        "group relative inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#8a6a2a] bg-[#fff6e8] px-6 py-3 text-sm font-semibold uppercase tracking-wide text-[#382b22]",
        "shadow-[0_8px_0_-2px_#f3d39a,0_8px_0_0_#8a6a2a]",
        "transition-all duration-150 ease-[cubic-bezier(0,0,0.58,1)]",
        "hover:translate-y-1 hover:bg-[#ffefd4] hover:shadow-[0_5px_0_-2px_#f3d39a,0_5px_0_0_#8a6a2a]",
        "active:translate-y-2 active:shadow-none",
        "disabled:pointer-events-none disabled:opacity-50",
        "dark:border-[#c9a227] dark:bg-[#2a2418] dark:text-[#f8e7c1] dark:shadow-[0_8px_0_-2px_#3d3420,0_8px_0_0_#c9a227]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export default PopButton;
