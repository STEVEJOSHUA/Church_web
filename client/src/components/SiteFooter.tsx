import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const LEGAL_LINKS = [
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/terms", label: "Terms of Use" },
  { to: "/data-protection", label: "Data Protection" },
  { to: "/cookies", label: "Cookies & Storage" },
  { to: "/accessibility", label: "Accessibility" },
];

export function SiteFooter({ tone = "default", className }: { tone?: "default" | "inverse"; className?: string }) {
  const inverse = tone === "inverse";
  return (
    <footer
      className={cn(
        "w-full border-t pb-[max(1rem,env(safe-area-inset-bottom))] pt-4",
        inverse ? "border-white/15 bg-transparent" : "bg-background/80",
        className
      )}
    >
      <div className="mx-auto flex max-w-6xl justify-center px-4">
        <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
          {LEGAL_LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={cn(
                "rounded underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                inverse ? "text-white/75 hover:text-white" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
