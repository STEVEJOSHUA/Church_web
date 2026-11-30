import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useChurchName } from "@/hooks/useChurchName";
import { useTheme } from "next-themes";

const PAGE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  people: "People",
  areas: "Areas",
  marriage: "Marriage",
  households: "Households",
  household: "Household",
  "family-tree": "Family tree",
  groups: "Groups",
  events: "Events",
  attendance: "Attendance",
  tasks: "Tasks",
  announcements: "Announcements",
  blessings: "Blessings",
  volunteers: "Volunteers",
  settings: "Settings",
  profile: "Profile",
};

const LOGIN_TITLES: Record<string, string> = {
  "/admin/login": "Staff sign in",
  "/user/login": "Member sign in",
  "/volunteer/login": "Volunteer sign in",
};

function pageLabel(pathname: string): string | null {
  const login = LOGIN_TITLES[pathname];
  if (login) return login;
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return null;
  const slug = parts[1] || parts[0];
  return PAGE_LABELS[slug] ?? null;
}

export function DocumentTitle() {
  const { pathname } = useLocation();
  const churchName = useChurchName();
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const page = pageLabel(pathname);
    document.title = page ? `${page} · ${churchName}` : churchName;

    const icon = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (icon && !icon.href.includes("favicon.svg")) {
      icon.type = "image/svg+xml";
      icon.href = "/favicon.svg";
    }

    const themeMeta = document.querySelector<HTMLMetaElement>("meta[name='theme-color']");
    if (themeMeta) {
      themeMeta.content = resolvedTheme === "dark" ? "#0c101c" : "#152238";
    }

    const appTitle = document.querySelector<HTMLMetaElement>("meta[name='apple-mobile-web-app-title']");
    if (appTitle) appTitle.content = churchName;

    const ogTitle = document.querySelector<HTMLMetaElement>("meta[property='og:title']");
    if (ogTitle) ogTitle.content = page ? `${page} · ${churchName}` : churchName;
  }, [pathname, churchName, resolvedTheme]);

  return null;
}
