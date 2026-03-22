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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { tasksAPI, Task } from "@/api/tasks";
import { peopleAPI } from "@/api/people";
import { groupsAPI } from "@/api/groups";
import { formatIst, istCalendarDateString, isDateOnlyBeforeIstToday, isIstSameDayAsDateOnly } from "@/utils/dateIst";
import { taskPayloadSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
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
    queryKey: ["people"],
    queryFn: () => peopleAPI.getAll({ limit: 1000 }),
  });

  const { data: groupsData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsAPI.getAll({ limit: 1000 }),
  });

  const tasks = tasksData?.data || [];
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    onError: () => toast.error("Update failed"),
  });

  const getPersonById = (id: string) => people.find((p) => p.id === id);
  const getGroupById = (id: string) => groups.find((g) => g.id === id);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task: Task) => {
      const matchesSearch =
        searchQuery === "" ||
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === "all" || task.status === statusFilter;
      const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter]);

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
                <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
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

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">Tasks</h1>
          <p className="text-muted-foreground">Manage and track {tasks.length} church tasks</p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Create Task
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                <Circle className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold">{tasks.filter((t: Task) => t.status === "open").length}</p>
                <p className="text-sm text-muted-foreground">Open</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-info/10">
                <Clock className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-2xl font-bold">{tasks.filter((t: Task) => t.status === "in-progress").length}</p>
                <p className="text-sm text-muted-foreground">In Progress</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10">
                <CheckCircle className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold">{tasks.filter((t: Task) => t.status === "completed").length}</p>
                <p className="text-sm text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
                <AlertCircle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {tasks.filter((t: Task) => t.priority === "high" && t.status !== "completed").length}
                </p>
                <p className="text-sm text-muted-foreground">High Priority</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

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
            <div className="flex gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in-progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-[140px]">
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

      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">All ({filteredTasks.length})</TabsTrigger>
          <TabsTrigger value="open">Open ({openTasks.length})</TabsTrigger>
          <TabsTrigger value="in-progress">In Progress ({inProgressTasks.length})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({completedTasks.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="space-y-4">
          {filteredTasks.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">No tasks found</CardContent>
            </Card>
          ) : (
            filteredTasks.map((task: Task) => <TaskCard key={task.id} task={task} />)
          )}
        </TabsContent>
        <TabsContent value="open" className="space-y-4">
          {openTasks.map((task: Task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </TabsContent>
        <TabsContent value="in-progress" className="space-y-4">
          {inProgressTasks.map((task: Task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </TabsContent>
        <TabsContent value="completed" className="space-y-4">
          {completedTasks.map((task: Task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </TabsContent>
      </Tabs>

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
              <Label>Title</Label>
              <Input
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
              <Label>Description</Label>
              <Input
                value={form.description}
                onChange={(e) => {
                  setForm({ ...form, description: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "description"));
                }}
                className={cn(fieldErrors.description && "border-destructive")}
              />
              <FieldError message={fieldErrors.description} />
            </div>
            <div className="grid grid-cols-2 gap-2">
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
              <Label>Due date</Label>
              <Input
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
    </div>
  );
}
