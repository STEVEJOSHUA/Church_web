import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Users,
  Home,
  UsersRound,
  Calendar,
  ListTodo,
  Heart,
  Clock,
  ArrowRight
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { dashboardAPI } from "@/api/dashboard";
import { eventsAPI } from "@/api/events";
import { announcementsAPI } from "@/api/announcements";
import { formatIst } from "@/utils/dateIst";

export default function UserDashboard() {
  const { data: statsData } = useQuery({
    queryKey: ["userDashboard"],
    queryFn: () => dashboardAPI.getUserStats(),
  });

  const { data: eventsData } = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ status: "upcoming", limit: 4 }),
  });

  const { data: announcementsData } = useQuery({
    queryKey: ["announcements"],
    queryFn: () => announcementsAPI.getAll({ limit: 5 }),
  });

  const stats = statsData?.data || {
    householdMembers: 0,
    myGroups: 0,
    upcomingEvents: 0,
    myTasks: 0,
    myBlessingRequests: 0,
    recentAnnouncements: [],
  };

  const upcomingEvents = eventsData?.data?.filter((e: any) => e.status === "upcoming").slice(0, 4) || [];
  const recentAnnouncements = announcementsData?.data || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold font-display text-foreground">Dashboard</h1>
        <p className="text-muted-foreground">Welcome! Here's what's happening at Grace Church.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Household Members"
          value={stats.householdMembers}
          description="Family members"
          icon={Home}
          variant="primary"
        />
        <StatCard
          title="My Groups"
          value={stats.myGroups}
          description="Ministry groups"
          icon={UsersRound}
        />
        <StatCard
          title="Upcoming Events"
          value={stats.upcomingEvents}
          description="This month"
          icon={Calendar}
        />
        <StatCard
          title="My Tasks"
          value={stats.myTasks}
          description="Pending tasks"
          icon={ListTodo}
          variant="warning"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-display">Upcoming Events</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/user/events">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {upcomingEvents.map((event: any) => (
              <div
                key={event.id}
                className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 flex-col items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <span className="text-xs font-medium">
                      {formatIst(event.startDate, "MMM")}
                    </span>
                    <span className="text-sm font-bold">
                      {formatIst(event.startDate, "d")}
                    </span>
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
            <CardTitle className="text-lg font-display">Recent Announcements</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/user/announcements">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentAnnouncements.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No announcements</p>
            ) : (
              recentAnnouncements.map((announcement: any) => (
                <div
                  key={announcement.id}
                  className="rounded-lg border p-3"
                >
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-medium">{announcement.title}</p>
                    <Badge
                      variant={
                        announcement.priority === "urgent" ? "destructive" :
                        announcement.priority === "important" ? "default" : "secondary"
                      }
                    >
                      {announcement.priority}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {announcement.message}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {formatIst(announcement.createdAt, "MMM d, yyyy")}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

