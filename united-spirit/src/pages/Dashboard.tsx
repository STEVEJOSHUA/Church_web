import { 
  Users, 
  Home, 
  UsersRound, 
  Calendar, 
  ListTodo, 
  Heart,
  TrendingUp,
  UserPlus,
  Clock,
  ArrowRight
} from "lucide-react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { dashboardAPI } from "@/api/dashboard";
import { eventsAPI } from "@/api/events";
import { peopleAPI } from "@/api/people";
import { tasksAPI } from "@/api/tasks";
import { blessingsAPI } from "@/api/blessings";
import { formatIst } from "@/utils/dateIst";

export default function Dashboard() {
  const { data: statsData } = useQuery({
    queryKey: ["adminDashboard"],
    queryFn: () => dashboardAPI.getAdminStats(),
  });

  const { data: eventsData } = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ status: "upcoming", limit: 4 }),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people"],
    queryFn: () => peopleAPI.getAll({ limit: 5 }),
  });

  const { data: tasksData } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => tasksAPI.getAll({ status: "all", limit: 5 }),
  });

  const { data: blessingsData } = useQuery({
    queryKey: ["blessings"],
    queryFn: () => blessingsAPI.getAll({ status: "pending" }),
  });

  const dashboardStats = statsData?.data || {
    totalMembers: 0,
    totalFamilies: 0,
    totalGroups: 0,
    upcomingEvents: 0,
    pendingTasks: 0,
    pendingBlessings: 0,
    averageAttendance: 0,
    newMembersThisMonth: 0,
  };

  const upcomingEvents = eventsData?.data?.filter((e: any) => e.status === "upcoming").slice(0, 4) || [];
  const recentPeople = peopleData?.data?.slice(-5).reverse() || [];
  const pendingTasks = tasksData?.data?.filter((t: any) => t.status === "open" || t.status === "in-progress").slice(0, 5) || [];
  const pendingBlessings = blessingsData?.data || [];

  const getPersonById = (id: string) => {
    return peopleData?.data?.find((p: any) => p.id === id);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold font-display text-foreground">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's what's happening at Grace Church.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Members"
          value={dashboardStats.totalMembers}
          description="Active church members"
          icon={Users}
          trend={{ value: dashboardStats.newMembersThisMonth, isPositive: true }}
          variant="primary"
        />
        <StatCard
          title="Families"
          value={dashboardStats.totalFamilies}
          description="Registered households"
          icon={Home}
        />
        <StatCard
          title="Groups"
          value={dashboardStats.totalGroups}
          description="Ministry groups"
          icon={UsersRound}
        />
        <StatCard
          title="Upcoming Events"
          value={dashboardStats.upcomingEvents}
          description="Scheduled this month"
          icon={Calendar}
        />
      </div>

      {/* Secondary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          title="Pending Tasks"
          value={dashboardStats.pendingTasks}
          icon={ListTodo}
          variant="warning"
        />
        <StatCard
          title="Blessing Requests"
          value={dashboardStats.pendingBlessings}
          description="Awaiting response"
          icon={Heart}
          variant="secondary"
        />
        <StatCard
          title="Avg. Attendance"
          value={dashboardStats.averageAttendance}
          description="Sunday services"
          icon={TrendingUp}
          variant="success"
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-display">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/admin/people">
                <UserPlus className="mr-2 h-4 w-4" />
                Add Person
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/admin/events">
                <Calendar className="mr-2 h-4 w-4" />
                Create Event
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/admin/groups">
                <UsersRound className="mr-2 h-4 w-4" />
                Create Group
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/admin/tasks">
                <ListTodo className="mr-2 h-4 w-4" />
                Add Task
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/admin/announcements">
                <Heart className="mr-2 h-4 w-4" />
                Post Announcement
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Content Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Events */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-display">Upcoming Events</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/events">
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

        {/* Pending Blessing Requests */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-display">Blessing Requests</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/blessings">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {pendingBlessings.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No pending requests</p>
            ) : (
              pendingBlessings.map((request: any) => {
                const person = getPersonById(request.personId);
                return (
                  <div
                    key={request.id}
                    className="flex items-start gap-3 rounded-lg border p-3"
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-secondary text-secondary-foreground text-sm">
                        {person?.firstName[0]}{person?.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{person?.firstName} {person?.lastName}</p>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {request.requestMessage}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatIst(request.createdAt, "MMM d, yyyy")}
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
                      Pending
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Recent Members */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-display">Recent Members</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/people">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentPeople.map((person: any) => (
                <div
                  key={person.id}
                  className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50"
                >
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {person.firstName[0]}{person.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">
                      {person.firstName} {person.lastName}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {person.email}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatIst(person.joinDate, "MMM d")}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Pending Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-display">Pending Tasks</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/tasks">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingTasks.map((task: any) => {
                const assignee = task.assignedToType === "person" 
                  ? getPersonById(task.assignedToId)
                  : null;
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-2 w-2 rounded-full ${
                        task.priority === "high" ? "bg-destructive" :
                        task.priority === "medium" ? "bg-warning" : "bg-muted-foreground"
                      }`} />
                      <div>
                        <p className="font-medium">{task.title}</p>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          <span>Due {formatIst(task.dueDate, "MMM d")}</span>
                          {assignee && (
                            <>
                              <span>•</span>
                              <span>{assignee.firstName} {assignee.lastName}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={task.status === "in-progress" ? "default" : "secondary"}
                    >
                      {task.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
