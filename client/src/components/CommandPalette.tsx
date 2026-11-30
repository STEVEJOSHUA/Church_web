import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Heart, ListTodo, Megaphone, Plus, Search, UserPlus, Users } from "lucide-react";
import { SearchModal, type QuickAction, type SearchResult } from "@/components/ui/search-modal";
import { searchAPI } from "@/api/search";
import { Button } from "@/components/ui/button";
type Portal = "admin" | "volunteer" | "user";

function portalFromPath(pathname: string): Portal {
  if (pathname.startsWith("/volunteer")) return "volunteer";
  if (pathname.startsWith("/user")) return "user";
  return "admin";
}

export function CommandPalette({ triggerClassName }: { triggerClassName?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const portal = portalFromPath(location.pathname);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query), 220);
    return () => window.clearTimeout(t);
  }, [query]);

  const canSearchApi = portal !== "user";
  const searchQuery = useQuery({
    queryKey: ["commandSearch", debounced],
    queryFn: () => searchAPI.global(debounced, 8),
    enabled: open && canSearchApi && debounced.trim().length >= 1,
  });

  const base = portal === "user" ? "/user" : portal === "volunteer" ? "/volunteer" : "/admin";

  const results: SearchResult[] = useMemo(() => {
    if (portal === "user") {
      const q = debounced.trim().toLowerCase();
      const pages: SearchResult[] = [
        { name: "Today", meta: "Home dashboard", href: "/user/dashboard" },
        { name: "Events", meta: "RSVP to gatherings", href: "/user/events" },
        { name: "My tasks", meta: "Assigned work", href: "/user/tasks" },
        { name: "Blessings", meta: "Prayer requests", href: "/user/blessings" },
        { name: "Announcements", meta: "Church news", href: "/user/announcements" },
        { name: "My groups", meta: "Ministry teams", href: "/user/groups" },
        { name: "Household", meta: "Family", href: "/user/household" },
        { name: "Family tree", meta: "Relatives", href: "/user/family-tree" },
        { name: "Attendance", meta: "Check-ins", href: "/user/attendance" },
        { name: "Profile", meta: "Your details", href: "/user/profile" },
      ];
      if (!q) return pages;
      return pages.filter((p) => `${p.name} ${p.meta ?? ""}`.toLowerCase().includes(q));
    }
    const data = searchQuery.data?.data;
    if (!data) return [];
    return [
      ...data.people.map((h) => ({ name: h.title, meta: h.subtitle || "Person", href: `${base}/people?highlight=${h.id}` })),
      ...data.events.map((h) => ({ name: h.title, meta: h.subtitle || "Event", href: `${base}/events?highlight=${h.id}` })),
      ...data.groups.map((h) => ({ name: h.title, meta: h.subtitle || "Group", href: `${base}/groups?highlight=${h.id}` })),
      ...data.households.map((h) => ({ name: h.title, meta: "Household", href: `${base}/households?highlight=${h.id}` })),
    ];
  }, [searchQuery.data, base, portal, debounced]);

  const quickActions: QuickAction[] = useMemo(() => {
    if (portal === "user") {
      return [
        { label: "Today", icon: <Search className="h-4 w-4" />, shortcut: "H", onClick: () => navigate("/user/dashboard") },
        { label: "RSVP to events", icon: <Calendar className="h-4 w-4" />, shortcut: "E", onClick: () => navigate("/user/events") },
        { label: "My tasks", icon: <ListTodo className="h-4 w-4" />, shortcut: "T", onClick: () => navigate("/user/tasks") },
        { label: "Submit a blessing", icon: <Heart className="h-4 w-4" />, shortcut: "B", onClick: () => navigate("/user/blessings") },
        { label: "Announcements", icon: <Megaphone className="h-4 w-4" />, shortcut: "N", onClick: () => navigate("/user/announcements") },
      ];
    }
    return [
      { label: "Create person", icon: <UserPlus className="h-4 w-4" />, shortcut: "P", onClick: () => navigate(`${base}/people`) },
      { label: "Create event", icon: <Calendar className="h-4 w-4" />, shortcut: "E", onClick: () => navigate(`${base}/events`) },
      { label: "Take attendance", icon: <Users className="h-4 w-4" />, shortcut: "A", onClick: () => navigate(`${base}/attendance`) },
      { label: "Reply to blessings", icon: <Heart className="h-4 w-4" />, shortcut: "B", onClick: () => navigate(`${base}/blessings`) },
      { label: "Create task", icon: <Plus className="h-4 w-4" />, shortcut: "K", onClick: () => navigate(`${base}/tasks`) },
    ];
  }, [portal, base, navigate]);

  const closeAnd = (fn: () => void) => {
    setOpen(false);
    setQuery("");
    fn();
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className={triggerClassName ?? "h-10 w-10 shrink-0 justify-center rounded-full border-0 bg-muted/60 px-0 text-muted-foreground hover:bg-muted min-[420px]:w-full min-[420px]:justify-start min-[420px]:px-3"}
      >
        <Search className="h-4 w-4 shrink-0 min-[420px]:mr-2" />
        <span className="hidden truncate text-sm min-[420px]:inline">{portal === "user" ? "Jump to a page…" : "Search or jump…"}</span>
        <span className="sr-only">{portal === "user" ? "Jump to a page" : "Search or jump"}</span>
        <kbd className="ml-auto hidden rounded border bg-background px-1.5 py-0.5 text-[10px] sm:inline-block">⌘K</kbd>
      </Button>
      <SearchModal
        modal
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
        placeholder={portal === "user" ? "Jump to events, tasks, blessings…" : "Search people, events, groups…"}
        defaultQuery={query}
        onQueryChange={setQuery}
        results={results}
        tags={
          portal === "user"
            ? []
            : [
                { label: "People" },
                { label: "Events" },
                { label: "Groups" },
              ]
        }
        files={[]}
        quickActions={quickActions.map((action) => ({
          ...action,
          onClick: () => closeAnd(() => action.onClick?.()),
        }))}
        onSelectResult={(result) => {
          if (result.href) closeAnd(() => navigate(result.href!));
        }}
      />
    </>
  );
}
