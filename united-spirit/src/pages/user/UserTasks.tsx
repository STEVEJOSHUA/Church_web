import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Clock,
  CheckCircle,
  Circle,
  AlertCircle,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { tasksAPI, Task } from "@/api/tasks";
import {
  formatIst,
  isDateOnlyBeforeIstToday,
  isIstSameDayAsDateOnly,
} from "@/utils/dateIst";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

const statusConfig = {
  open: { label: "Open", icon: Circle, color: "text-muted-foreground", bg: "bg-muted" },
  "in-progress": { label: "In Progress", icon: Clock, color: "text-info", bg: "bg-info/10" },
  completed: { label: "Completed", icon: CheckCircle, color: "text-success", bg: "bg-success/10" },
  cancelled: { label: "Cancelled", icon: AlertCircle, color: "text-muted-foreground", bg: "bg-muted" },
};

const priorityConfig = {
  low: { label: "Low", color: "bg-muted text-muted-foreground" },
  medium: { label: "Medium", color: "bg-warning/10 text-warning" },
  high: { label: "High", color: "bg-destructive/10 text-destructive" },
};

export default function UserTasks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: tasksData } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => tasksAPI.getAll({ limit: 1000 }),
  });

  const tasks = tasksData?.data || [];

  const updateTaskMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: string }) =>
      tasksAPI.update(taskId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Task updated successfully");
    },
    onError: () => {
      toast.error("Failed to update task");
    },
  });

  const handleMarkComplete = (taskId: string) => {
    updateTaskMutation.mutate({ taskId, status: "completed" });
  };

  const handleMarkInProgress = (taskId: string) => {
    updateTaskMutation.mutate({ taskId, status: "in-progress" });
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((task: Task) => {
      const matchesSearch =
        searchQuery === "" ||
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || task.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tasks, searchQuery, statusFilter]);

  const openTasks = filteredTasks.filter((t: Task) => t.status === "open");
  const inProgressTasks = filteredTasks.filter((t: Task) => t.status === "in-progress");
  const completedTasks = filteredTasks.filter((t: Task) => t.status === "completed");

  const getStatusIcon = (status: string) => {
    const config = statusConfig[status as keyof typeof statusConfig];
    const Icon = config?.icon || Circle;
    return <Icon className={`h-4 w-4 ${config?.color || ""}`} />;
  };

  const getDueDateStatus = (dueDate: string) => {
    const d = dueDate.slice(0, 10);
    if (isDateOnlyBeforeIstToday(d)) {
      return { label: "Overdue", color: "text-destructive" };
    }
    if (isIstSameDayAsDateOnly(d)) {
      return { label: "Due Today", color: "text-warning" };
    }
    return null;
  };

  const TaskCard = ({ task }: { task: Task }) => {
    const dueDateStatus = getDueDateStatus(task.dueDate);
    const statusConfigItem = statusConfig[task.status as keyof typeof statusConfig];
    const priorityConfigItem = priorityConfig[task.priority as keyof typeof priorityConfig];

    return (
      <Card className="hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <CardTitle className="text-lg font-display">{task.title}</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
            </div>
            <div className="flex items-center gap-2">
              {getStatusIcon(task.status)}
              <Badge variant="outline" className={statusConfigItem?.bg}>
                {statusConfigItem?.label}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className={dueDateStatus?.color || "text-muted-foreground"}>
                  {formatIst(task.dueDate, "MMM d, yyyy")}
                </span>
                {dueDateStatus && (
                  <Badge variant="outline" className={dueDateStatus.color}>
                    {dueDateStatus.label}
                  </Badge>
                )}
              </div>
              <Badge className={priorityConfigItem?.color}>
                {priorityConfigItem?.label}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {task.status === "open" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleMarkInProgress(task.id)}
                  disabled={updateTaskMutation.isPending}
                >
                  Start
                </Button>
              )}
              {task.status !== "completed" && (
                <Button
                  size="sm"
                  onClick={() => handleMarkComplete(task.id)}
                  disabled={updateTaskMutation.isPending}
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Mark Complete
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">My Tasks</h1>
          <p className="text-muted-foreground">View and manage your assigned tasks</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:flex-row">
        <div className="flex-1">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full md:w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in-progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">
            All ({filteredTasks.length})
          </TabsTrigger>
          <TabsTrigger value="open">
            Open ({openTasks.length})
          </TabsTrigger>
          <TabsTrigger value="in-progress">
            In Progress ({inProgressTasks.length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            Completed ({completedTasks.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          {filteredTasks.length === 0 ? (
            <Card>
              <CardContent className="p-6">
                <p className="text-center text-muted-foreground">No tasks found</p>
              </CardContent>
            </Card>
          ) : (
            filteredTasks.map((task: Task) => (
              <TaskCard key={task.id} task={task} />
            ))
          )}
        </TabsContent>

        <TabsContent value="open" className="space-y-4">
          {openTasks.length === 0 ? (
            <Card>
              <CardContent className="p-6">
                <p className="text-center text-muted-foreground">No open tasks</p>
              </CardContent>
            </Card>
          ) : (
            openTasks.map((task: Task) => (
              <TaskCard key={task.id} task={task} />
            ))
          )}
        </TabsContent>

        <TabsContent value="in-progress" className="space-y-4">
          {inProgressTasks.length === 0 ? (
            <Card>
              <CardContent className="p-6">
                <p className="text-center text-muted-foreground">No tasks in progress</p>
              </CardContent>
            </Card>
          ) : (
            inProgressTasks.map((task: Task) => (
              <TaskCard key={task.id} task={task} />
            ))
          )}
        </TabsContent>

        <TabsContent value="completed" className="space-y-4">
          {completedTasks.length === 0 ? (
            <Card>
              <CardContent className="p-6">
                <p className="text-center text-muted-foreground">No completed tasks</p>
              </CardContent>
            </Card>
          ) : (
            completedTasks.map((task: Task) => (
              <TaskCard key={task.id} task={task} />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

