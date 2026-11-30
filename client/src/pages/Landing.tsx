import { Link, Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Church, Clock, HandHeart, ShieldCheck, Users } from "lucide-react";
import { BrandBackdrop } from "@/components/effects/liquid-metal";
import { MorphText } from "@/components/effects/morph-text";
import { ThemeToggle } from "@/components/ThemeToggle";
import { InstallAppButton } from "@/components/AppControls";
import { LoadingScreen } from "@/components/QueryState";
import { useAuth } from "@/hooks/useAuth";
import { useChurchName } from "@/hooks/useChurchName";
import { settingsAPI } from "@/api/settings";
import { SiteFooter } from "@/components/SiteFooter";

const PORTALS = [
  {
    to: "/user/login",
    title: "Members",
    body: "Your family, events, groups, tasks and prayer requests.",
    icon: Users,
    accent: "from-amber-400/30 to-amber-200/5",
  },
  {
    to: "/volunteer/login",
    title: "Volunteers",
    body: "Check people in at services and manage the ministries you serve.",
    icon: HandHeart,
    accent: "from-sky-400/30 to-sky-200/5",
  },
  {
    to: "/admin/login",
    title: "Church Office",
    body: "Administer members, households, volunteers and communications.",
    icon: ShieldCheck,
    accent: "from-emerald-400/30 to-emerald-200/5",
  },
];

function formatTime(value: string) {
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h)) return value;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${suffix}`;
}

export default function Landing() {
  const { user, loading } = useAuth();
  const churchName = useChurchName();
  const { data } = useQuery({ queryKey: ["settings", "public"], queryFn: () => settingsAPI.getPublic(), staleTime: 5 * 60_000, retry: false });
  const serviceTimes = data?.data?.serviceTimes ?? [];

  if (loading) return <LoadingScreen label="Loading" />;
  if (user?.admin) return <Navigate to="/admin/dashboard" replace />;
  if (user?.volunteer) return <Navigate to="/volunteer" replace />;
  if (user?.personId) return <Navigate to="/user/dashboard" replace />;

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <BrandBackdrop />
      <div className="relative z-10 mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between gap-3 py-2">
          <div className="flex min-w-0 items-center gap-2 text-white">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <Church className="h-5 w-5" />
            </span>
            <span className="truncate font-display text-lg font-semibold">{churchName}</span>
          </div>
          <div className="flex items-center text-white [&_button:hover]:bg-white/10 [&_button]:text-white">
            <InstallAppButton />
            <ThemeToggle />
          </div>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center gap-8 py-8 sm:gap-10">
          <div className="text-center">
            <div className="hidden sm:block">
              <MorphText words={["Gather", "Serve", "Belong"]} subtext="One church. One family." textClassName="text-6xl text-white" />
            </div>
            <div className="sm:hidden">
              <h1 className="font-display text-4xl font-bold text-white">Welcome</h1>
              <p className="mt-2 text-xs uppercase tracking-[0.2em] text-white/70">One church. One family.</p>
            </div>
            <p className="mx-auto mt-4 max-w-md text-sm text-white/80 sm:text-base">Choose how you would like to sign in to {churchName}.</p>
          </div>

          <nav aria-label="Choose a portal" className="grid w-full gap-3 sm:grid-cols-3 sm:gap-4">
            {PORTALS.map(({ to, title, body, icon: Icon, accent }) => (
              <Link
                key={to}
                to={to}
                className="group relative overflow-hidden rounded-2xl border border-white/20 bg-white/90 p-5 shadow-xl backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-transparent dark:bg-black/75"
              >
                <div className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${accent} blur-2xl`} />
                <div className="relative flex items-start gap-4 sm:flex-col">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-primary/20">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 font-display text-lg font-semibold text-foreground">
                      {title}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                </div>
              </Link>
            ))}
          </nav>

          {serviceTimes.length > 0 && (
            <section aria-label="Service times" className="w-full rounded-2xl border border-white/15 bg-black/30 p-4 text-white backdrop-blur-md">
              <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                <Clock className="h-4 w-4" /> Service times
              </p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {serviceTimes.map((s) => (
                  <li key={`${s.name}-${s.day}`} className="flex items-baseline justify-between gap-3 rounded-lg bg-white/5 px-3 py-2">
                    <span className="font-medium">{s.name}</span>
                    <span className="shrink-0 text-sm text-white/80">
                      {s.day} · {formatTime(s.startTime)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <InstallAppButton variant="full" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white sm:hidden" />
        </main>
        <SiteFooter tone="inverse" />
      </div>
    </div>
  );
}
