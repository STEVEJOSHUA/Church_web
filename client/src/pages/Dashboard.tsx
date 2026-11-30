import {
  UserPlus,
  Clock,
  ArrowRight,
  HeartHandshake,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { dashboardAPI } from "@/api/dashboard";
import { eventsAPI } from "@/api/events";
import { peopleAPI } from "@/api/people";
import { tasksAPI } from "@/api/tasks";
import { blessingsAPI } from "@/api/blessings";
import { formatIst } from "@/utils/dateIst";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { useChurchName } from "@/hooks/useChurchName";
import { QueryState } from "@/components/QueryState";
import { DashboardSkeleton } from "@/components/PageSkeletons";
import { FeatCard } from "@/components/effects/feat-card";
import { ElasticStack } from "@/components/effects/elastic-stack";
import { EventCarousel } from "@/components/effects/event-carousel";
import { LiquidMetalButton } from "@/components/effects/liquid-metal";
import { SectionShell } from "@/components/section/SectionShell";
import { HighlightGrid } from "@/components/ui/highlight-grid";
import { GlowBorderCard } from "@/components/ui/glow-border-card";

export default function Dashboard() {
  const { basePath, canWrite } = useStaffAccess();
  const churchName = useChurchName();
  const navigate = useNavigate();
  const statsQuery = useQuery({
    queryKey: ["adminDashboard"],
    queryFn: () => dashboardAPI.getAdminStats(),
  });

  const eventsQuery = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ status: "upcoming", limit: 4 }),
  });

  const peopleQuery = useQuery({
    queryKey: ["people", "recent", 5],
    queryFn: () => peopleAPI.getAll({ limit: 5 }),
  });

  const tasksQuery = useQuery({
    queryKey: ["tasks"],
    queryFn: () => tasksAPI.getAll({ limit: 200 }),
  });

  const blessingsQuery = useQuery({
    queryKey: ["blessings"],
    queryFn: () => blessingsAPI.getAll({ status: "pending" }),
  });

  const dashboardStats = statsQuery.data?.data || {
    totalMembers: 0,
    totalFamilies: 0,
    totalGroups: 0,
    upcomingEvents: 0,
    pendingTasks: 0,
    pendingBlessings: 0,
    averageAttendance: 0,
    newMembersThisMonth: 0,
    upcomingBirthdays: [],
    upcomingWeddings: [],
  };

  const upcomingBirthdays = dashboardStats.upcomingBirthdays || [];
  const upcomingWeddings = dashboardStats.upcomingWeddings || [];

  const upcomingEvents =
    eventsQuery.data?.data?.filter((e: { status?: string }) => e.status === "upcoming" || e.status === "ongoing").slice(0, 4) || [];
  const recentPeople = [...(peopleQuery.data?.data || [])]
    .sort((a: { joinDate?: string; createdAt?: string }, b: { joinDate?: string; createdAt?: string }) =>
      `${b.joinDate || ""}${b.createdAt || ""}`.localeCompare(`${a.joinDate || ""}${a.createdAt || ""}`)
    )
    .slice(0, 5);
  const pendingTasks =
    tasksQuery.data?.data
      ?.filter((t: { status?: string }) => t.status === "open" || t.status === "in-progress")
      .slice(0, 5) || [];
  const pendingBlessings = blessingsQuery.data?.data || [];

  const getPersonById = (id: string) => {
    return peopleQuery.data?.data?.find((p: { id: string }) => p.id === id);
  };

  return (
    <SectionShell
      tone="overview"
      title="What needs you"
      description={`Today at ${churchName}: what needs attention, upcoming celebrations and events.`}
      action={
        canWrite("people") ? (
          <Link to={`${basePath}/people`}>
            <LiquidMetalButton type="button" size="sm" icon={<UserPlus className="h-4 w-4" />}>
              Create person
            </LiquidMetalButton>
          </Link>
        ) : undefined
      }
    >

      <QueryState
        isLoading={statsQuery.isLoading}
        isError={statsQuery.isError}
        onRetry={() => statsQuery.refetch()}
        skeleton={<DashboardSkeleton />}
      >
        {(dashboardStats.pendingBlessings > 0 || dashboardStats.pendingTasks > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {dashboardStats.pendingBlessings > 0 && (
              <Link to={`${basePath}/blessings`} className="rounded-2xl border border-warning/30 bg-warning/10 p-4 transition hover:bg-warning/15">
                <p className="text-xs font-semibold uppercase tracking-wide text-warning">Needs a reply</p>
                <p className="mt-1 font-display text-2xl">{dashboardStats.pendingBlessings} blessing requests</p>
                <p className="text-sm text-muted-foreground">Members are waiting for a prayerful reply.</p>
              </Link>
            )}
            {dashboardStats.pendingTasks > 0 && (
              <Link to={`${basePath}/tasks`} className="rounded-2xl border border-primary/20 bg-primary/5 p-4 transition hover:bg-primary/10">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Keep moving</p>
                <p className="mt-1 font-display text-2xl">{dashboardStats.pendingTasks} open tasks</p>
                <p className="text-sm text-muted-foreground">Follow up on what still needs to be done.</p>
              </Link>
            )}
          </div>
        )}

        <div className="directory-ledger">
          <div>
            <p className="font-display text-2xl">{dashboardStats.totalMembers}</p>
            <p className="text-xs text-muted-foreground">Members · +{dashboardStats.newMembersThisMonth} this month</p>
          </div>
          <div>
            <p className="font-display text-2xl">{dashboardStats.totalFamilies}</p>
            <p className="text-xs text-muted-foreground">Households</p>
          </div>
          <div>
            <p className="font-display text-2xl">{dashboardStats.totalGroups}</p>
            <p className="text-xs text-muted-foreground">Groups</p>
          </div>
          <div>
            <p className="font-display text-2xl">{dashboardStats.upcomingEvents}</p>
            <p className="text-xs text-muted-foreground">Upcoming events</p>
          </div>
          <div>
            <p className="font-display text-2xl">{dashboardStats.averageAttendance}</p>
            <p className="text-xs text-muted-foreground">Avg. Sunday attendance</p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-5">
          <GlowBorderCard className="lg:col-span-3 min-h-[220px] p-4" colorPreset="custom" paused={false}>
            <div className="flex h-full flex-col gap-3 p-1">
              <div>
                <p className="font-display text-xl">Quick links</p>
                <p className="text-sm text-muted-foreground">Go straight to the area you need.</p>
              </div>
              <HighlightGrid
                className="min-h-[140px] flex-1"
                rows={[
                  [
                    canWrite("people") && { label: "People", onSelect: () => navigate(`${basePath}/people`) },
                    canWrite("events") && { label: "Events", onSelect: () => navigate(`${basePath}/events`) },
                    { label: "Attendance", onSelect: () => navigate(`${basePath}/attendance`) },
                  ].filter(Boolean) as { label: string; onSelect: () => void }[],
                  [
                    canWrite("groups") && { label: "Groups", onSelect: () => navigate(`${basePath}/groups`) },
                    canWrite("tasks") && { label: "Tasks", onSelect: () => navigate(`${basePath}/tasks`) },
                    canWrite("announcements") && { label: "Announce", onSelect: () => navigate(`${basePath}/announcements`) },
                  ].filter(Boolean) as { label: string; onSelect: () => void }[],
                ]}
              />
            </div>
          </GlowBorderCard>
          <FeatCard title="Birthdays" description="Next 30 days" className="lg:col-span-2">
            <div className="flex h-full flex-col justify-between gap-3 p-1">
              <ElasticStack
                items={upcomingBirthdays.slice(0, 8).map((entry) => ({
                  id: entry.id,
                  image: entry.avatar,
                  name: `${entry.firstName} ${entry.lastName}`,
                  subtitle: `Birthday · ${formatIst(entry.eventDate, "MMMM d")}`,
                }))}
                itemSize={44}
              />
              {upcomingBirthdays.length === 0 ? (
                <p className="text-sm text-muted-foreground">No birthdays soon</p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {upcomingBirthdays[0].firstName} {upcomingBirthdays[0].lastName} ·{" "}
                  {formatIst(upcomingBirthdays[0].eventDate, "MMMM d")}
                </p>
              )}
            </div>
          </FeatCard>
        </div>

        {upcomingEvents.length > 0 && (
          <EventCarousel events={upcomingEvents} hrefFor={(id) => `${basePath}/events?highlight=${id}`} />
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <HeartHandshake className="h-5 w-5 text-secondary" />
                Upcoming Weddings
              </CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`${basePath}/people`}>
                  View all
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {upcomingWeddings.length === 0 ? (
                <p className="py-4 text-center text-muted-foreground">No wedding anniversaries in the next 30 days</p>
              ) : (
                upcomingWeddings.map((entry) => (
                  <div key={`w-${entry.id}`} className="flex items-center gap-3 rounded-lg border p-3">
                    <Avatar className="h-9 w-9">
                      {entry.avatar ? <AvatarImage src={entry.avatar} alt="" /> : null}
                      <AvatarFallback className="bg-secondary/20 text-sm text-secondary">
                        {entry.firstName[0]}
                        {entry.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {entry.firstName} {entry.lastName}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatIst(entry.eventDate, "MMMM d")}
                        {entry.daysUntil === 0
                          ? " · Today"
                          : ` · in ${entry.daysUntil} day${entry.daysUntil === 1 ? "" : "s"}`}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="font-display text-lg">Upcoming Events</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`${basePath}/events`}>
                  View all
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {upcomingEvents.map((event: { id: string; title: string; startDate: string; startTime: string; location: { name: string }; attendeeCount: number }) => (
                <div
                  key={event.id}
                  className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 flex-col items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <span className="text-xs font-medium">{formatIst(event.startDate, "MMM")}</span>
                      <span className="text-sm font-bold">{formatIst(event.startDate, "d")}</span>
                    </div>
                    <div>
                      <p className="font-medium">{event.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {event.startTime} • {event.location.name}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary">{event.attendeeCount} attending</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="font-display text-lg">Blessing Requests</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`${basePath}/blessings`}>
                  View all
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingBlessings.length === 0 ? (
                <p className="py-4 text-center text-muted-foreground">No pending requests</p>
              ) : (
                pendingBlessings.map((request: { id: string; personId: string; requestMessage: string; createdAt: string }) => {
                  const person = getPersonById(request.personId) as
                    | { firstName: string; lastName: string }
                    | undefined;
                  return (
                    <div key={request.id} className="flex items-start gap-3 rounded-lg border p-3">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-secondary text-sm text-secondary-foreground">
                          {person?.firstName[0]}
                          {person?.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {person?.firstName} {person?.lastName}
                        </p>
                        <p className="line-clamp-2 text-sm text-muted-foreground">{request.requestMessage}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{formatIst(request.createdAt, "MMM d, yyyy")}</p>
                      </div>
                      <Badge variant="outline" className="border-warning/20 bg-warning/10 text-warning">
                        Pending
                      </Badge>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="font-display text-lg">Recent Members</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`${basePath}/people`}>
                  View all
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentPeople.map((person: { id: string; firstName: string; lastName: string; email?: string; joinDate: string }) => (
                  <div key={person.id} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {person.firstName[0]}
                        {person.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {person.firstName} {person.lastName}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">{person.email}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{formatIst(person.joinDate, "MMM d")}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="font-display text-lg">Pending Tasks</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`${basePath}/tasks`}>
                  View all
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {pendingTasks.map(
                  (task: {
                    id: string;
                    title: string;
                    status: string;
                    priority: string;
                    dueDate: string;
                    assignedToType: string;
                    assignedToId: string;
                  }) => {
                    const assignee =
                      task.assignedToType === "person"
                        ? (getPersonById(task.assignedToId) as { firstName: string; lastName: string } | undefined)
                        : null;
                    return (
                      <div key={task.id} className="flex items-center justify-between rounded-lg border p-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`h-2 w-2 rounded-full ${
                              task.priority === "high"
                                ? "bg-destructive"
                                : task.priority === "medium"
                                  ? "bg-warning"
                                  : "bg-muted-foreground"
                            }`}
                          />
                          <div>
                            <p className="font-medium">{task.title}</p>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              <span>Due {formatIst(task.dueDate, "MMM d")}</span>
                              {assignee && (
                                <>
                                  <span>•</span>
                                  <span>
                                    {assignee.firstName} {assignee.lastName}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <Badge variant={task.status === "in-progress" ? "default" : "secondary"}>{task.status}</Badge>
                      </div>
                    );
                  }
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </QueryState>
    </SectionShell>
  );
}
