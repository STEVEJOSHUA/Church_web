import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ClipboardCheck,
  LogOut,
  CalendarDays,
  Users,
  Building2,
  UsersRound,
  ListChecks,
  Megaphone,
  HeartHandshake,
  LayoutDashboard,
  MapPin,
  Menu,
  Church,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { hasPermission } from "@/utils/permissions";
import { useChurchName } from "@/hooks/useChurchName";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { InstallAppButton, NotificationsButton } from "@/components/AppControls";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import { PageEnter } from "@/components/PageHeader";
import { CommandPalette } from "@/components/CommandPalette";
import { SiteFooter } from "@/components/SiteFooter";

interface VolunteerLayoutProps {
  children: ReactNode;
}

const NAV = [
  { to: "/volunteer/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard:read" },
  { to: "/volunteer/people", label: "People", icon: Users, permission: "people:read" },
  { to: "/volunteer/households", label: "Households", icon: Building2, permission: "households:read" },
  { to: "/volunteer/groups", label: "Groups", icon: UsersRound, permission: "groups:read" },
  { to: "/volunteer/events", label: "Events", icon: CalendarDays, permission: "events:read" },
  { to: "/volunteer/attendance", label: "Attendance", icon: ClipboardCheck, permission: "attendance:read" },
  { to: "/volunteer/tasks", label: "Tasks", icon: ListChecks, permission: "tasks:read" },
  { to: "/volunteer/announcements", label: "Announcements", icon: Megaphone, permission: "announcements:read" },
  { to: "/volunteer/blessings", label: "Blessings", icon: HeartHandshake, permission: "blessings:read" },
  { to: "/volunteer/areas", label: "Areas", icon: MapPin, permission: "areas:read" },
];

function VolunteerNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const location = useLocation();
  const churchName = useChurchName();
  const permissions = user?.permissions || [];
  const items = NAV.filter(
    (item) =>
      hasPermission(permissions, item.permission) || hasPermission(permissions, `${item.permission.split(":")[0]}:*`)
  );

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className={cn("flex h-16 items-center gap-2 border-b border-sidebar-border px-4", onNavigate && "pr-10")}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary">
          <Church className="h-5 w-5 text-sidebar-primary-foreground" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg font-semibold">{churchName}</h1>
          <p className="text-xs text-sidebar-foreground/60">Volunteer</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="space-y-1 px-2">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.to;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={onNavigate}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function VolunteerLayout({ children }: VolunteerLayoutProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/volunteer/login");
  };

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-background">
      <div className="hidden lg:block">
        <aside className="fixed left-0 top-0 z-40 h-screen w-64">
          <VolunteerNav />
        </aside>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b church-glass px-3 pt-[env(safe-area-inset-top)] sm:h-16 sm:gap-3 sm:px-4">
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <div className="min-w-0 flex-1">
              <CommandPalette />
            </div>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <InstallAppButton />
              <NotificationsButton />
              <ThemeToggle />
              <Button variant="ghost" size="icon" onClick={() => setPasswordOpen(true)} aria-label="Change password" title="Change password">
                <KeyRound className="h-4 w-4" />
              </Button>
              <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
              <Button variant="outline" size="icon" className="sm:hidden" onClick={handleLogout} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </Button>
            </div>
          </header>
          <main className="flex min-h-[calc(100dvh-4rem)] flex-col p-3 sm:p-4 lg:p-6">
            <div className="mx-auto w-full max-w-[1680px] flex-1">
              <PageEnter>{children}</PageEnter>
            </div>
            <SiteFooter className="mx-auto mt-10 w-full max-w-[1680px] rounded-xl border bg-card/60" />
          </main>
        </div>
        <SheetContent
          side="left"
          className="w-[min(18rem,calc(100vw-1.5rem))] overflow-hidden border-sidebar-border bg-sidebar p-0 pt-[env(safe-area-inset-top)] [&>button]:text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Volunteer navigation</SheetTitle>
          <VolunteerNav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
