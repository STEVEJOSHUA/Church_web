"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function FeatCard({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "group relative flex flex-col gap-2 overflow-hidden rounded-[20px] border bg-card p-4 shadow-sm",
        className
      )}
    >
      <div className="z-10 flex flex-col gap-1">
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        {description && <p className="max-w-[90%] text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="relative mt-1 min-h-0 flex-1 overflow-hidden rounded-[14px]">{children}</div>
    </motion.div>
  );
}
