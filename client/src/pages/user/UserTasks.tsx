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
import { tasksAPI, Task } from "@/api/tasks";
import {
  formatIst,
  isDateOnlyBeforeIstToday,
  isIstSameDayAsDateOnly,
} from "@/utils/dateIst";
import { toast } from "sonner";
import { SectionShell } from "@/components/section/SectionShell";

const EMPTY_LIST: never[] = [];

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
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: tasksData } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => tasksAPI.getAll({ limit: 1000 }),
  });

  const tasks = tasksData?.data ?? EMPTY_LIST;

  const updateTaskMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: Task["status"] }) =>
      tasksAPI.update(taskId, { status }),
    onMutate: async ({ taskId, status }) => {
      await queryClient.cancelQueries({ queryKey: ["tasks"] });
      const previous = queryClient.getQueryData<{ success: boolean; data: Task[] }>(["tasks"]);
      queryClient.setQueryData(["tasks"], (old: { success: boolean; data: Task[] } | undefined) => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map((t) => (t.id === taskId ? { ...t, status: status as Task["status"] } : t)),
        };
      });
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["tasks"], ctx.previous);
      toast.error("Failed to update task");
    },
    onSuccess: () => toast.success("Task updated successfully"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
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

      return matchesSearch;
    });
  }, [tasks, searchQuery]);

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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-sm">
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
            <div className="flex w-full gap-2 sm:w-auto sm:justify-end">
              {task.status === "open" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 sm:flex-none"
                  onClick={() => handleMarkInProgress(task.id)}
                  disabled={updateTaskMutation.isPending}
                >
                  Start
                </Button>
              )}
              {task.status !== "completed" && (
                <Button
                  size="sm"
                  className="flex-1 sm:flex-none"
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
    <SectionShell tone="board" title="My tasks" description="Ways you are serving. Mark each task as you start and finish it.">
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search tasks..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="task-board">
        <div className="task-column">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="font-display text-sm">Open</h2>
            <Badge variant="secondary">{openTasks.length}</Badge>
          </div>
          <div className="space-y-3">
            {openTasks.length === 0 ? (
              <p className="px-1 py-6 text-center text-sm text-muted-foreground">Nothing waiting</p>
            ) : (
              openTasks.map((task: Task) => <TaskCard key={task.id} task={task} />)
            )}
          </div>
        </div>
        <div className="task-column">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="font-display text-sm">In progress</h2>
            <Badge variant="secondary">{inProgressTasks.length}</Badge>
          </div>
          <div className="space-y-3">
            {inProgressTasks.length === 0 ? (
              <p className="px-1 py-6 text-center text-sm text-muted-foreground">Quiet column</p>
            ) : (
              inProgressTasks.map((task: Task) => <TaskCard key={task.id} task={task} />)
            )}
          </div>
        </div>
        <div className="task-column">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="font-display text-sm">Done</h2>
            <Badge variant="secondary">{completedTasks.length}</Badge>
          </div>
          <div className="space-y-3">
            {completedTasks.length === 0 ? (
              <p className="px-1 py-6 text-center text-sm text-muted-foreground">None completed yet</p>
            ) : (
              completedTasks.map((task: Task) => <TaskCard key={task.id} task={task} />)
            )}
          </div>
        </div>
      </div>
    </SectionShell>
  );
}
