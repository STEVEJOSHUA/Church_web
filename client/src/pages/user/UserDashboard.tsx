import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Calendar, ListTodo, ArrowRight, Heart, Megaphone, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { dashboardAPI } from "@/api/dashboard";
import { eventsAPI, Event } from "@/api/events";
import { announcementsAPI } from "@/api/announcements";
import { formatIst } from "@/utils/dateIst";
import { QueryState } from "@/components/QueryState";
import { DashboardSkeleton } from "@/components/PageSkeletons";
import { FeatCard } from "@/components/effects/feat-card";
import { EventCarousel } from "@/components/effects/event-carousel";
import { SectionShell } from "@/components/section/SectionShell";
import { GlowBorderCard } from "@/components/ui/glow-border-card";
import { PopButton } from "@/components/ui/pop-button";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export default function UserDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const personId = localStorage.getItem("person_id") || user?.personId;

  const statsQuery = useQuery({
    queryKey: ["userDashboard"],
    queryFn: () => dashboardAPI.getUserStats(),
  });

  const eventsQuery = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ status: "upcoming", limit: 4 }),
  });

  const announcementsQuery = useQuery({
    queryKey: ["announcements"],
    queryFn: () => announcementsAPI.getAll({ limit: 5 }),
  });

  const stats = statsQuery.data?.data || {
    householdMembers: 0,
    myGroups: 0,
    upcomingEvents: 0,
    myTasks: 0,
    myBlessingRequests: 0,
    recentAnnouncements: [],
  };

  const upcomingEvents =
    eventsQuery.data?.data?.filter((e: { status?: string }) => e.status === "upcoming" || e.status === "ongoing").slice(0, 4) || [];
  const recentAnnouncements = announcementsQuery.data?.data || [];
  const nextEvent = upcomingEvents[0] as Event | undefined;
  const latestNews = recentAnnouncements[0];
  const isRSVPed = Boolean(nextEvent && personId && nextEvent.attendeeIds?.includes(personId));

  const rsvpMutation = useMutation({
    mutationFn: (eventId: string) => eventsAPI.rsvp(eventId),
    onSuccess: () => {
      toast.success("RSVP saved");
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: () => toast.error("Failed to RSVP"),
  });

  const cancelRSVPMutation = useMutation({
    mutationFn: (eventId: string) => eventsAPI.cancelRSVP(eventId),
    onSuccess: () => {
      toast.success("RSVP cancelled");
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: () => toast.error("Failed to cancel RSVP"),
  });

  return (
    <SectionShell
      tone="home"
      title="Today"
      description="Your next gathering, latest news and anything waiting for you."
    >
      <QueryState
        isLoading={statsQuery.isLoading}
        isError={statsQuery.isError}
        onRetry={() => statsQuery.refetch()}
        skeleton={<DashboardSkeleton />}
      >
        {nextEvent ? (
          <GlowBorderCard className="min-h-[180px] p-5" colorPreset="custom">
            <div className="flex h-full flex-col justify-between gap-4 p-1 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Next up</p>
                <h2 className="mt-2 font-display text-2xl leading-tight sm:text-3xl">{nextEvent.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatIst(nextEvent.startDate, "EEEE, MMMM d")} · {nextEvent.startTime} · {nextEvent.location.name}
                </p>
              </div>
              {nextEvent.requiresRSVP ? (
                <PopButton
                  type="button"
                  className="w-full shrink-0 sm:w-auto"
                  disabled={rsvpMutation.isPending || cancelRSVPMutation.isPending}
                  onClick={() => {
                    if (isRSVPed) cancelRSVPMutation.mutate(nextEvent.id);
                    else rsvpMutation.mutate(nextEvent.id);
                  }}
                >
                  {isRSVPed ? (
                    <>
                      <CheckCircle className="h-4 w-4" />
                      You are going
                    </>
                  ) : (
                    "RSVP in one tap"
                  )}
                </PopButton>
              ) : (
                <Button asChild>
                  <Link to="/user/events">Event details</Link>
                </Button>
              )}
            </div>
          </GlowBorderCard>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="font-display text-lg">Latest word</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/user/announcements">
                  All news
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {latestNews ? (
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-xl">{latestNews.title}</h3>
                    <Badge variant={latestNews.priority === "urgent" ? "destructive" : "secondary"}>
                      {latestNews.priority}
                    </Badge>
                  </div>
                  <p className="mt-2 line-clamp-3 text-muted-foreground">{latestNews.message}</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No announcements yet</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-lg">Still open</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link to="/user/tasks" className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted/50">
                <span className="text-sm">{stats.myTasks} tasks</span>
                <ListTodo className="h-4 w-4 text-primary" />
              </Link>
              <Link to="/user/blessings" className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted/50">
                <span className="text-sm">Ask for prayer</span>
                <Heart className="h-4 w-4 text-primary" />
              </Link>
              <p className="text-xs text-muted-foreground">
                {stats.householdMembers} in your household · {stats.myGroups} groups
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FeatCard title="Events" className="min-h-[120px]">
            <Link to="/user/events" className="flex h-full items-end justify-between p-1 text-sm font-medium">
              RSVP and details
              <Calendar className="h-4 w-4 text-primary" />
            </Link>
          </FeatCard>
          <FeatCard title="Tasks" className="min-h-[120px]">
            <Link to="/user/tasks" className="flex h-full items-end justify-between p-1 text-sm font-medium">
              {stats.myTasks} open
              <ListTodo className="h-4 w-4 text-primary" />
            </Link>
          </FeatCard>
          <FeatCard title="Blessings" className="min-h-[120px]">
            <Link to="/user/blessings" className="flex h-full items-end justify-between p-1 text-sm font-medium">
              Submit a request
              <Heart className="h-4 w-4 text-primary" />
            </Link>
          </FeatCard>
          <FeatCard title="Announcements" className="min-h-[120px]">
            <Link to="/user/announcements" className="flex h-full items-end justify-between p-1 text-sm font-medium">
              Latest news
              <Megaphone className="h-4 w-4 text-primary" />
            </Link>
          </FeatCard>
        </div>

        {upcomingEvents.length > 0 && <EventCarousel events={upcomingEvents} hrefFor={() => "/user/events"} />}
      </QueryState>
    </SectionShell>
  );
}
