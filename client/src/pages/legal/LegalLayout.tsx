import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Church } from "lucide-react";
import { LEGAL_LAST_UPDATED, useLegalInfo } from "./legalInfo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SiteFooter } from "@/components/SiteFooter";

export function ContactBlock() {
  const { churchName, contactEmail, phone, address } = useLegalInfo();
  return (
    <div className="not-prose mt-3 rounded-xl border bg-muted/40 p-4 text-sm leading-relaxed">
      <p className="font-semibold text-foreground">{churchName} – Church Office</p>
      {address && <p className="text-muted-foreground">{address}</p>}
      {contactEmail && (
        <p>
          Email:{" "}
          <a className="font-medium text-primary underline-offset-4 hover:underline" href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
        </p>
      )}
      {phone && (
        <p>
          Phone:{" "}
          <a className="font-medium text-primary underline-offset-4 hover:underline" href={`tel:${phone}`}>
            {phone}
          </a>
        </p>
      )}
      {!contactEmail && !phone && !address && <p className="text-muted-foreground">Please contact the church office in person.</p>}
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">{title}</h2>
      <div className="space-y-3 text-[15px] leading-7 text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-foreground">{children}</div>
    </section>
  );
}

export function LegalLayout({ title, intro, children, showUpdated = true }: { title: string; intro?: string; children: ReactNode; showUpdated?: boolean }) {
  const { churchName } = useLegalInfo();
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-20 border-b church-glass pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
          <Link to="/" className="inline-flex min-w-0 items-center gap-2 rounded-md px-1 text-sm font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <Church className="h-4 w-4 shrink-0 text-secondary" />
            <span className="truncate">{churchName}</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
        {showUpdated && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary">Last updated {LEGAL_LAST_UPDATED}</p>}
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h1>
        {intro && <p className="mt-4 text-base leading-7 text-muted-foreground">{intro}</p>}
        <div className="mt-8 space-y-10">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
