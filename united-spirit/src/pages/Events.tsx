import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  MoreHorizontal,
  Calendar,
  MapPin,
  Clock,
  Users,
  Edit,
  Trash2,
  Eye,
  Share2,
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { eventsAPI, Event } from "@/api/events";
import { groupsAPI } from "@/api/groups";
import { formatIst, istCalendarDateString } from "@/utils/dateIst";
import { eventPayloadSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function Events() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState({
    title: "",
    description: "",
    startDate: "",
    endDate: "",
    startTime: "09:00",
    endTime: "10:00",
    locName: "",
    locAddress: "",
    locCity: "",
    locState: "",
    category: "Service",
    capacity: "",
    isPublic: true,
    requiresRSVP: false,
    groupId: "",
    status: "upcoming" as Event["status"],
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data: eventsData } = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ limit: 1000 }),
  });

  const { data: groupsData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsAPI.getAll({ limit: 1000 }),
  });

  const events = eventsData?.data || [];
  const groups = groupsData?.data || [];

  const deleteMutation = useMutation({
    mutationFn: (id: string) => eventsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success("Event deleted");
    },
    onError: () => toast.error("Delete failed"),
  });

  type EventPayload = {
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    startTime: string;
    endTime: string;
    location: { name: string; address: string; city: string; state: string };
    category: string;
    capacity?: number;
    isPublic: boolean;
    requiresRSVP: boolean;
    groupId?: string;
    status: Event["status"];
  };

  const buildEventPayload = (): { ok: true; payload: EventPayload } | { ok: false; fieldErrors: Record<string, string> } => {
    let capacity: number | undefined;
    const capStr = form.capacity.trim();
    if (capStr !== "") {
      const n = parseInt(capStr, 10);
      if (Number.isNaN(n) || n < 1) {
        return { ok: false, fieldErrors: { capacity: "Enter a positive whole number or leave blank" } };
      }
      capacity = n;
    }
    const payload: EventPayload = {
      title: form.title,
      description: form.description,
      startDate: form.startDate,
      endDate: form.endDate || form.startDate,
      startTime: form.startTime,
      endTime: form.endTime,
      location: {
        name: form.locName,
        address: form.locAddress,
        city: form.locCity,
        state: form.locState,
      },
      category: form.category,
      capacity,
      isPublic: form.isPublic,
      requiresRSVP: form.requiresRSVP,
      groupId: form.groupId || undefined,
      status: form.status,
    };
    return { ok: true, payload };
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: EventPayload) => {
      if (formMode === "create") {
        return eventsAPI.create(payload);
      }
      if (!selectedEvent) throw new Error("No event");
      return eventsAPI.update(selectedEvent.id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success(formMode === "create" ? "Event created" : "Event updated");
      setFieldErrors({});
      setFormOpen(false);
      setSelectedEvent(null);
    },
    onError: (e: Error) => toast.error(e.message || "Save failed"),
  });

  const submitEventForm = () => {
    const built = buildEventPayload();
    if (built.ok === false) {
      setFieldErrors(built.fieldErrors);
      return;
    }
    const v = validateWithFields(eventPayloadSchema, built.payload);
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate(built.payload);
  };

  const categories = useMemo(() => {
    const cats = new Set(events.map((e: Event) => e.category));
    return ["All", ...Array.from(cats)];
  }, [events]);

  const getGroupById = (id: string) => groups.find((g: { id: string }) => g.id === id);

  const filteredEvents = useMemo(() => {
    return events.filter((event: Event) => {
      const matchesSearch =
        searchQuery === "" ||
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === "All" || event.category === categoryFilter;
      const matchesStatus = statusFilter === "all" || event.status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [events, searchQuery, categoryFilter, statusFilter]);

  const upcomingEvents = filteredEvents.filter((e: Event) => e.status === "upcoming");
  const completedEvents = filteredEvents.filter((e: Event) => e.status === "completed");

  const openCreate = () => {
    const today = istCalendarDateString();
    setFormMode("create");
    setFieldErrors({});
    setForm({
      title: "",
      description: "",
      startDate: today,
      endDate: today,
      startTime: "09:00",
      endTime: "10:00",
      locName: "",
      locAddress: "",
      locCity: "",
      locState: "",
      category: "Service",
      capacity: "",
      isPublic: true,
      requiresRSVP: false,
      groupId: "",
      status: "upcoming",
    });
    setSelectedEvent(null);
    setFormOpen(true);
  };

  const openEdit = (ev: Event) => {
    setFormMode("edit");
    setFieldErrors({});
    setSelectedEvent(ev);
    setForm({
      title: ev.title,
      description: ev.description,
      startDate: ev.startDate.slice(0, 10),
      endDate: ev.endDate.slice(0, 10),
      startTime: ev.startTime,
      endTime: ev.endTime,
      locName: ev.location.name,
      locAddress: ev.location.address,
      locCity: ev.location.city,
      locState: ev.location.state,
      category: ev.category,
      capacity: ev.capacity != null ? String(ev.capacity) : "",
      isPublic: ev.isPublic,
      requiresRSVP: ev.requiresRSVP,
      groupId: ev.groupId || "",
      status: ev.status,
    });
    setFormOpen(true);
  };

  const shareEvent = (ev: Event) => {
    const text = `${ev.title} — ${formatIst(ev.startDate, "MMM d, yyyy")} ${ev.startTime}`;
    const url = window.location.origin + `/user/events`;
    if (navigator.share) {
      navigator.share({ title: ev.title, text, url }).catch(() => {});
    } else {
      void navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success("Copied to clipboard");
    }
  };

  const EventCard = ({ event }: { event: Event }) => {
    const group = event.groupId ? getGroupById(event.groupId) : null;
    return (
      <Card className="group transition-all duration-200 hover:shadow-card-hover">
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="flex h-16 w-16 flex-col items-center justify-center rounded-xl bg-primary text-primary-foreground flex-shrink-0">
              <span className="text-xs font-medium uppercase">{formatIst(event.startDate, "MMM")}</span>
              <span className="text-2xl font-bold">{formatIst(event.startDate, "d")}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-lg">{event.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-1">{event.description}</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => {
                        setSelectedEvent(event);
                        setIsViewDialogOpen(true);
                      }}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openEdit(event)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit Event
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => shareEvent(event)}>
                      <Share2 className="mr-2 h-4 w-4" />
                      Share
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(event.id)}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  <span>
                    {event.startTime} - {event.endTime}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  <span>{event.location.name}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  <span>{event.attendeeCount} attending</span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="secondary">{event.category}</Badge>
                {group && <Badge variant="outline">{group.name}</Badge>}
                {event.isPublic ? (
                  <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                    Public
                  </Badge>
                ) : (
                  <Badge variant="outline">Private</Badge>
                )}
                {event.requiresRSVP && (
                  <Badge variant="outline" className="bg-info/10 text-info border-info/20">
                    RSVP Required
                  </Badge>
                )}
              </div>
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
          <h1 className="text-3xl font-bold font-display text-foreground">Events</h1>
          <p className="text-muted-foreground">Manage {events.length} church events and activities</p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Create Event
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{events.length}</p>
                <p className="text-sm text-muted-foreground">Total Events</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10">
                <Calendar className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold">{events.filter((e) => e.status === "upcoming").length}</p>
                <p className="text-sm text-muted-foreground">Upcoming</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary/20">
                <Users className="h-5 w-5 text-secondary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{events.reduce((sum, e) => sum + e.attendeeCount, 0)}</p>
                <p className="text-sm text-muted-foreground">Total RSVPs</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-info/10">
                <Calendar className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-2xl font-bold">{events.filter((e) => e.isPublic).length}</p>
                <p className="text-sm text-muted-foreground">Public Events</p>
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
                placeholder="Search events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="upcoming">Upcoming</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="upcoming" className="space-y-4">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming ({upcomingEvents.length})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({completedEvents.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming" className="space-y-4">
          {upcomingEvents.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">No upcoming events found</CardContent>
            </Card>
          ) : (
            upcomingEvents.map((event: Event) => <EventCard key={event.id} event={event} />)
          )}
        </TabsContent>
        <TabsContent value="completed" className="space-y-4">
          {completedEvents.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">No completed events found</CardContent>
            </Card>
          ) : (
            completedEvents.map((event: Event) => <EventCard key={event.id} event={event} />)
          )}
        </TabsContent>
      </Tabs>

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) setFieldErrors({});
          setFormOpen(open);
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{formMode === "create" ? "Create Event" : "Edit Event"}</DialogTitle>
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
                <Label>Start date</Label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => {
                    setForm({ ...form, startDate: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "startDate"));
                  }}
                  className={cn(fieldErrors.startDate && "border-destructive")}
                />
                <FieldError message={fieldErrors.startDate} />
              </div>
              <div>
                <Label>End date</Label>
                <Input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => {
                    setForm({ ...form, endDate: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "endDate"));
                  }}
                  className={cn(fieldErrors.endDate && "border-destructive")}
                />
                <FieldError message={fieldErrors.endDate} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Start time</Label>
                <Input
                  value={form.startTime}
                  onChange={(e) => {
                    setForm({ ...form, startTime: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "startTime"));
                  }}
                  className={cn(fieldErrors.startTime && "border-destructive")}
                />
                <FieldError message={fieldErrors.startTime} />
              </div>
              <div>
                <Label>End time</Label>
                <Input
                  value={form.endTime}
                  onChange={(e) => {
                    setForm({ ...form, endTime: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "endTime"));
                  }}
                  className={cn(fieldErrors.endTime && "border-destructive")}
                />
                <FieldError message={fieldErrors.endTime} />
              </div>
            </div>
            <div>
              <Label>Location name</Label>
              <Input
                value={form.locName}
                onChange={(e) => {
                  setForm({ ...form, locName: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "location.name"));
                }}
                className={cn(fieldErrors["location.name"] && "border-destructive")}
              />
              <FieldError message={fieldErrors["location.name"]} />
            </div>
            <div>
              <Label>Address</Label>
              <Input
                value={form.locAddress}
                onChange={(e) => {
                  setForm({ ...form, locAddress: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "location.address"));
                }}
                className={cn(fieldErrors["location.address"] && "border-destructive")}
              />
              <FieldError message={fieldErrors["location.address"]} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>City</Label>
                <Input
                  value={form.locCity}
                  onChange={(e) => {
                    setForm({ ...form, locCity: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "location.city"));
                  }}
                  className={cn(fieldErrors["location.city"] && "border-destructive")}
                />
                <FieldError message={fieldErrors["location.city"]} />
              </div>
              <div>
                <Label>State</Label>
                <Input
                  value={form.locState}
                  onChange={(e) => {
                    setForm({ ...form, locState: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "location.state"));
                  }}
                  className={cn(fieldErrors["location.state"] && "border-destructive")}
                />
                <FieldError message={fieldErrors["location.state"]} />
              </div>
            </div>
            <div>
              <Label>Category</Label>
              <Input
                value={form.category}
                onChange={(e) => {
                  setForm({ ...form, category: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "category"));
                }}
                className={cn(fieldErrors.category && "border-destructive")}
              />
              <FieldError message={fieldErrors.category} />
            </div>
            <div>
              <Label>Capacity (optional)</Label>
              <Input
                value={form.capacity}
                onChange={(e) => {
                  setForm({ ...form, capacity: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "capacity"));
                }}
                className={cn(fieldErrors.capacity && "border-destructive")}
              />
              <FieldError message={fieldErrors.capacity} />
            </div>
            <div>
              <Label>Group (optional)</Label>
              <Select
                value={form.groupId || "none"}
                onValueChange={(v) => {
                  setForm({ ...form, groupId: v === "none" ? "" : v });
                  setFieldErrors((p) => withoutFieldErrors(p, "groupId"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.groupId && "border-destructive")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.groupId} />
            </div>
            <div>
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v: Event["status"]) => {
                  setForm({ ...form, status: v });
                  setFieldErrors((p) => withoutFieldErrors(p, "status"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.status && "border-destructive")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upcoming">Upcoming</SelectItem>
                  <SelectItem value="ongoing">Ongoing</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.status} />
            </div>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />
                Public
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.requiresRSVP}
                  onChange={(e) => setForm({ ...form, requiresRSVP: e.target.checked })}
                />
                RSVP
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitEventForm} disabled={saveMutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl">{selectedEvent?.title}</DialogTitle>
            <DialogDescription>
              {selectedEvent && formatIst(selectedEvent.startDate, "EEEE, MMMM d, yyyy")}
            </DialogDescription>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-4 py-4">
              <p className="text-muted-foreground">{selectedEvent.description}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="text-sm font-medium">Time</h4>
                  <p className="text-muted-foreground">
                    {selectedEvent.startTime} - {selectedEvent.endTime}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-medium">Location</h4>
                  <p className="text-muted-foreground">
                    {selectedEvent.location.name}
                    <br />
                    {selectedEvent.location.address}, {selectedEvent.location.city}
                  </p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewDialogOpen(false)}>
              Close
            </Button>
            {selectedEvent && (
              <Button onClick={() => { setIsViewDialogOpen(false); openEdit(selectedEvent); }}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Event
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
