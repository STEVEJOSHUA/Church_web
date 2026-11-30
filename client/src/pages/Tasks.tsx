import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  MoreHorizontal,
  Clock,
  User,
  Users,
  Edit,
  Trash2,
  CheckCircle,
  Circle,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { tasksAPI, Task } from "@/api/tasks";
import { peopleAPI, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { groupsAPI } from "@/api/groups";
import { formatIst, istCalendarDateString, isDateOnlyBeforeIstToday, isIstSameDayAsDateOnly } from "@/utils/dateIst";
import { taskPayloadSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { SectionShell } from "@/components/section/SectionShell";
import { LiquidMetalButton } from "@/components/effects/liquid-metal";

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

export default function Tasks() {
  const { canWrite } = useStaffAccess();
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "open" as Task["status"],
    priority: "medium" as Task["priority"],
    assignedToType: "person" as Task["assignedToType"],
    assignedToId: "",
    dueDate: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data: tasksData } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => tasksAPI.getAll({ limit: 1000 }),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const { data: groupsData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsAPI.getAll({ limit: 1000 }),
  });

  const tasks = tasksData?.data ?? EMPTY_LIST;
  const people = peopleData?.data || [];
  const groups = groupsData?.data || [];

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Task deleted");
    },
    onError: () => toast.error("Delete failed"),
  });

  type TaskPayload = {
    title: string;
    description: string;
    status: Task["status"];
    priority: Task["priority"];
    assignedToType: Task["assignedToType"];
    assignedToId: string;
    dueDate: string;
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: TaskPayload) => {
      if (formMode === "create") {
        return tasksAPI.create(payload);
      }
      if (!editingTask) throw new Error("No task");
      return tasksAPI.update(editingTask.id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success(formMode === "create" ? "Task created" : "Task updated");
      setFieldErrors({});
      setFormOpen(false);
      setEditingTask(null);
    },
    onError: (e: Error) => toast.error(e.message || "Save failed"),
  });

  const submitTaskForm = () => {
    const payload: TaskPayload = {
      title: form.title,
      description: form.description,
      status: form.status,
      priority: form.priority,
      assignedToType: form.assignedToType,
      assignedToId: form.assignedToId,
      dueDate: form.dueDate,
    };
    const v = validateWithFields(taskPayloadSchema, payload);
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate(payload);
  };

  const quickUpdateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Task> }) => tasksAPI.update(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ["tasks"] });
      const previous = queryClient.getQueryData<{ success: boolean; data: Task[] }>(["tasks"]);
      queryClient.setQueryData(["tasks"], (old: { success: boolean; data: Task[] } | undefined) => {
        if (!old?.data) return old;
        return { ...old, data: old.data.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
      });
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["tasks"], ctx.previous);
      toast.error("Update failed");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const getPersonById = (id: string) => people.find((p) => p.id === id);
  const getGroupById = (id: string) => groups.find((g) => g.id === id);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task: Task) => {
      const matchesSearch =
        searchQuery === "" ||
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
      return matchesSearch && matchesPriority;
    });
  }, [tasks, searchQuery, priorityFilter]);

  const openCreate = () => {
    setFormMode("create");
    setEditingTask(null);
    setFieldErrors({});
    setForm({
      title: "",
      description: "",
      status: "open",
      priority: "medium",
      assignedToType: "person",
      assignedToId: people[0]?.id || "",
      dueDate: istCalendarDateString(),
    });
    setFormOpen(true);
  };

  const openEdit = (t: Task) => {
    setFormMode("edit");
    setEditingTask(t);
    setFieldErrors({});
    setForm({
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      assignedToType: t.assignedToType,
      assignedToId: t.assignedToId,
      dueDate: t.dueDate.slice(0, 10),
    });
    setFormOpen(true);
  };

  const TaskCard = ({ task }: { task: Task }) => {
    const assignee = task.assignedToType === "person" ? getPersonById(task.assignedToId) : null;
    const group = task.assignedToType === "group" ? getGroupById(task.assignedToId) : null;
    const StatusIcon = statusConfig[task.status].icon;
    const due = task.dueDate.slice(0, 10);
    const isOverdue = isDateOnlyBeforeIstToday(due) && task.status !== "completed";
    const isDueToday = isIstSameDayAsDateOnly(due);

    return (
      <Card className="group transition-all duration-200 hover:shadow-card-hover">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 flex-1">
              <div className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full ${statusConfig[task.status].bg}`}>
                <StatusIcon className={`h-4 w-4 ${statusConfig[task.status].color}`} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold">{task.title}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{task.description}</p>
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  <Badge className={priorityConfig[task.priority].color}>{priorityConfig[task.priority].label}</Badge>
                  <div
                    className={`flex items-center gap-1 text-sm ${
                      isOverdue ? "text-destructive" : isDueToday ? "text-warning" : "text-muted-foreground"
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    <span>
                      {isOverdue ? "Overdue: " : isDueToday ? "Due today" : "Due: "}
                      {!isDueToday && formatIst(task.dueDate, "MMM d")}
                    </span>
                  </div>
                  {assignee && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>
                        {assignee.firstName} {assignee.lastName}
                      </span>
                    </div>
                  )}
                  {group && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{group.name}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="touch-menu-trigger h-8 w-8 transition-opacity">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => openEdit(task)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit Task
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => quickUpdateMutation.mutate({ id: task.id, patch: { status: "completed" } })}
                >
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Mark Complete
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => quickUpdateMutation.mutate({ id: task.id, patch: { status: "in-progress" } })}
                >
                  <Clock className="mr-2 h-4 w-4" />
                  In Progress
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(task.id)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>
    );
  };

  const openTasks = filteredTasks.filter((t: Task) => t.status === "open");
  const inProgressTasks = filteredTasks.filter((t: Task) => t.status === "in-progress");
  const completedTasks = filteredTasks.filter((t: Task) => t.status === "completed");
  const cancelledTasks = filteredTasks.filter((t: Task) => t.status === "cancelled");

  return (
    <SectionShell
      tone="board"
      title="Tasks"
      description="Assign ministry tasks and track them from open to done."
      action={
        canWrite("tasks") ? (
          <LiquidMetalButton type="button" size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Create task
          </LiquidMetalButton>
        ) : undefined
      }
    >

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-full sm:w-[140px]">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="task-board">
        <div className="task-column">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="font-display text-sm">Open</h2>
            <Badge variant="secondary">{openTasks.length}</Badge>
          </div>
          <div className="space-y-3">
            {openTasks.length === 0 ? (
              <p className="px-1 py-8 text-center text-sm text-muted-foreground">Nothing waiting</p>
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
              <p className="px-1 py-8 text-center text-sm text-muted-foreground">Quiet column</p>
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
              <p className="px-1 py-8 text-center text-sm text-muted-foreground">None completed yet</p>
            ) : (
              completedTasks.map((task: Task) => <TaskCard key={task.id} task={task} />)
            )}
          </div>
        </div>
      </div>
      {cancelledTasks.length > 0 ? (
        <p className="text-sm text-muted-foreground">{cancelledTasks.length} cancelled · hidden from the board</p>
      ) : null}

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setFieldErrors({});
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{formMode === "create" ? "Create Task" : "Edit Task"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label htmlFor="tasks-title-1">Title</Label>
              <Input id="tasks-title-1"
                value={form.title}
                onChange={(e) => {
                  setForm({ ...form, title: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "title"));
                }}
                className={cn(fieldErrors.title && "border-destructive")}
              />
              <FieldError message={fieldErrors.title} />
            </div>
            <div>
              <Label htmlFor="tasks-description-2">Description</Label>
              <Input id="tasks-description-2"
                value={form.description}
                onChange={(e) => {
                  setForm({ ...form, description: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "description"));
                }}
                className={cn(fieldErrors.description && "border-destructive")}
              />
              <FieldError message={fieldErrors.description} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v: Task["status"]) => {
                    setForm({ ...form, status: v });
                    setFieldErrors((p) => withoutFieldErrors(p, "status"));
                  }}
                >
                  <SelectTrigger className={cn(fieldErrors.status && "border-destructive")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in-progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError message={fieldErrors.status} />
              </div>
              <div>
                <Label>Priority</Label>
                <Select
                  value={form.priority}
                  onValueChange={(v: Task["priority"]) => {
                    setForm({ ...form, priority: v });
                    setFieldErrors((p) => withoutFieldErrors(p, "priority"));
                  }}
                >
                  <SelectTrigger className={cn(fieldErrors.priority && "border-destructive")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError message={fieldErrors.priority} />
              </div>
            </div>
            <div>
              <Label>Assign to</Label>
              <Select
                value={form.assignedToType}
                onValueChange={(v: Task["assignedToType"]) => {
                  setForm({ ...form, assignedToType: v });
                  setFieldErrors((p) => withoutFieldErrors(p, "assignedToType", "assignedToId"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.assignedToType && "border-destructive")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="person">Person</SelectItem>
                  <SelectItem value="group">Group</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.assignedToType} />
            </div>
            <div>
              <Label>{form.assignedToType === "person" ? "Person" : "Group"}</Label>
              <Select
                value={form.assignedToId}
                onValueChange={(v) => {
                  setForm({ ...form, assignedToId: v });
                  setFieldErrors((p) => withoutFieldErrors(p, "assignedToId"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.assignedToId && "border-destructive")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {form.assignedToType === "person"
                    ? people.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.firstName} {p.lastName}
                        </SelectItem>
                      ))
                    : groups.map((g) => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.name}
                        </SelectItem>
                      ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.assignedToId} />
            </div>
            <div>
              <Label htmlFor="tasks-due-date-3">Due date</Label>
              <Input id="tasks-due-date-3"
                type="date"
                value={form.dueDate}
                onChange={(e) => {
                  setForm({ ...form, dueDate: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "dueDate"));
                }}
                className={cn(fieldErrors.dueDate && "border-destructive")}
              />
              <FieldError message={fieldErrors.dueDate} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={submitTaskForm} disabled={saveMutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
