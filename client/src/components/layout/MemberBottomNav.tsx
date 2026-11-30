import { NavLink } from "react-router-dom";
import { LayoutDashboard, Calendar, CheckSquare, Heart, User } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/user/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/user/events", label: "Events", icon: Calendar },
  { to: "/user/tasks", label: "Tasks", icon: CheckSquare },
  { to: "/user/blessings", label: "Pray", icon: Heart },
  { to: "/user/profile", label: "You", icon: User },
];

export function MemberBottomNav() {
  return (
    <nav
      aria-label="Member shortcuts"
      className="fixed inset-x-0 bottom-0 z-40 border-t church-glass pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-12 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium",
                    isActive ? "text-primary" : "text-muted-foreground"
                  )
                }
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
