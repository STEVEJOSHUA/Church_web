import { ReactNode, useEffect, useMemo, useState } from "react";
import { AdminSidebar } from "./AdminSidebar";
import { Bell, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { peopleAPI } from "@/api/people";
import { dashboardAPI } from "@/api/dashboard";
import { usersAPI } from "@/api/users";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useDeviceMenu } from "@/components/AppControls";
import { PageEnter } from "@/components/PageHeader";
import { CommandPalette } from "@/components/CommandPalette";
import { SiteFooter } from "@/components/SiteFooter";

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const deviceMenu = useDeviceMenu();
  const location = useLocation();
  const personId = user?.personId || localStorage.getItem("person_id") || undefined;
  const { data: personData } = useQuery({
    queryKey: ["person", personId],
    queryFn: () => peopleAPI.getById(personId || ""),
    enabled: !!personId,
  });
  const { data: statsData } = useQuery({
    queryKey: ["adminDashboard"],
    queryFn: () => dashboardAPI.getAdminStats(),
  });
  const person = personData?.data;
  const displayPerson = person;
  const me = useQuery({
    queryKey: ["usersMe"],
    queryFn: () => usersAPI.getMe(),
    enabled: !personId,
  });
  const fallbackName = me.data?.data
    ? `${me.data.data.firstName} ${me.data.data.lastName}`.trim()
    : "";
  const initials = displayPerson
    ? `${displayPerson.firstName[0]}${displayPerson.lastName[0]}`
    : fallbackName
      ? fallbackName.slice(0, 2).toUpperCase()
      : "A";
  const notifyCount = useMemo(() => {
    const s = statsData?.data;
    if (!s) return 0;
    return (s.pendingBlessings ?? 0) + (s.pendingTasks ?? 0);
  }, [statsData]);

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login");
  };

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-background">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
      <div className="lg:pl-64 transition-all duration-300">
        <header className="sticky top-0 z-30 flex h-14 w-full items-center gap-2 border-b church-glass px-3 pt-[env(safe-area-inset-top)] sm:h-16 sm:gap-3 sm:px-4 lg:px-6">
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>

          <div className="min-w-0 flex-1">
            <CommandPalette />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative" aria-label="Activity">
                  <Bell className="h-5 w-5" />
                  <Badge className="absolute -right-1 -top-1 h-5 min-w-5 rounded-full p-0 flex items-center justify-center text-[10px] bg-secondary text-secondary-foreground">
                    {notifyCount > 99 ? "99+" : notifyCount}
                  </Badge>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))]">
                <DropdownMenuLabel>Activity</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="flex flex-col items-start gap-1 p-3" onClick={() => navigate("/admin/blessings")}>
                  <span className="font-medium">Pending blessings</span>
                  <span className="text-sm text-muted-foreground">{statsData?.data?.pendingBlessings ?? 0} open</span>
                </DropdownMenuItem>
                <DropdownMenuItem className="flex flex-col items-start gap-1 p-3" onClick={() => navigate("/admin/tasks")}>
                  <span className="font-medium">Open tasks</span>
                  <span className="text-sm text-muted-foreground">{statsData?.data?.pendingTasks ?? 0} pending</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col">
                    <span>
                      {displayPerson
                        ? `${displayPerson.firstName} ${displayPerson.lastName}`
                        : fallbackName || "Admin"}
                    </span>
                    <span className="text-xs font-normal text-muted-foreground">Administrator</span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/admin/settings")}>Settings</DropdownMenuItem>
                {deviceMenu.items}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={handleLogout}>Log out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        {deviceMenu.overlays}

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
          <SheetTitle className="sr-only">Staff navigation</SheetTitle>
          <AdminSidebar embedded onNavigate={() => setSidebarOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
