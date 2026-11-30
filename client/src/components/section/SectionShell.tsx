import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { LightLines } from "@/components/ui/light-lines";

export type SectionTone =
  | "overview"
  | "directory"
  | "calendar"
  | "mosaic"
  | "board"
  | "inbox"
  | "editorial"
  | "session"
  | "family"
  | "home";

const TONE_LABEL: Record<SectionTone, string> = {
  overview: "Command",
  directory: "Ledger",
  calendar: "Timeline",
  mosaic: "Mosaic",
  board: "Board",
  inbox: "Inbox",
  editorial: "Bulletin",
  session: "Check-in",
  family: "Household",
  home: "Today",
};

type SectionShellProps = {
  tone: SectionTone;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function SectionShell({ tone, title, description, action, children, className }: SectionShellProps) {
  return (
    <div data-section={tone} className={cn("section-shell space-y-6", className)}>
      <div className="section-hero relative overflow-hidden rounded-2xl">
        {tone === "overview" || tone === "home" ? (
          <LightLines className="opacity-90" />
        ) : null}
        <div className="section-hero-inner relative z-10 p-4 sm:p-6">
          <PageHeader
            eyebrow={TONE_LABEL[tone]}
            title={title}
            description={description}
            action={action}
            className={tone === "overview" || tone === "home" ? "text-white [&_p]:text-white/70 [&_h1]:text-white" : undefined}
          />
        </div>
      </div>
      {children}
    </div>
  );
}
