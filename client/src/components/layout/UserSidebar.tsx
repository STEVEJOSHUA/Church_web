import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Home,
  GitBranch,
  Megaphone,
  Calendar,
  Heart,
  ChevronLeft,
  ChevronRight,
  Church,
  User,
  CheckSquare,
  ClipboardList,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useChurchName } from "@/hooks/useChurchName";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/user/dashboard" },
  { icon: Home, label: "My Household", path: "/user/household" },
  { icon: GitBranch, label: "Family Tree", path: "/user/family-tree" },
  { icon: Megaphone, label: "Announcements", path: "/user/announcements" },
  { icon: Calendar, label: "Events", path: "/user/events" },
  { icon: ClipboardList, label: "My attendance", path: "/user/attendance" },
  { icon: Users, label: "My groups", path: "/user/groups" },
  { icon: CheckSquare, label: "My Tasks", path: "/user/tasks" },
  { icon: Heart, label: "My Blessings", path: "/user/blessings" },
];

export function UserSidebar({
  embedded = false,
  onNavigate,
}: {
  embedded?: boolean;
  onNavigate?: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const churchName = useChurchName();
  const isCollapsed = embedded ? false : collapsed;

  return (
    <aside
      className={cn(
        "flex h-screen flex-col bg-sidebar transition-all duration-300",
        embedded ? "h-full w-full" : cn("fixed left-0 top-0 z-40", isCollapsed ? "w-16" : "w-64")
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
        {!isCollapsed && (
          <div className={cn("flex min-w-0 items-center gap-2", embedded && "pr-8")}>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary">
              <Church className="h-5 w-5 text-sidebar-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-semibold text-sidebar-foreground">
                {churchName}
              </h1>
              <p className="text-xs text-sidebar-foreground/60">Member Portal</p>
            </div>
          </div>
        )}
        {isCollapsed && (
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary mx-auto">
            <Church className="h-5 w-5 text-sidebar-primary-foreground" />
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-4 scrollbar-none">
        <ul className="space-y-1 px-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;

            const linkContent = (
              <NavLink
                to={item.path}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-glow"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <Icon className={cn("h-5 w-5 flex-shrink-0", isCollapsed && "mx-auto")} />
                {!isCollapsed && <span>{item.label}</span>}
              </NavLink>
            );

            if (isCollapsed) {
              return (
                <li key={item.path}>
                  <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                    <TooltipContent side="right" className="font-medium">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                </li>
              );
            }

            return <li key={item.path}>{linkContent}</li>;
          })}
        </ul>
      </nav>

      <div className="border-t border-sidebar-border p-2">
        {!isCollapsed && (
          <NavLink
            to="/user/profile"
            onClick={onNavigate}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
              location.pathname === "/user/profile"
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )}
          >
            <User className="h-5 w-5" />
            <span>Profile</span>
          </NavLink>
        )}
        {embedded ? null : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "mt-2 w-full justify-center text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            isCollapsed && "px-0"
          )}
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4 mr-2" />
              <span>Collapse</span>
            </>
          )}
        </Button>
        )}
      </div>
    </aside>
  );
}

