import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  MoreHorizontal,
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
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { LiquidMetalButton } from "@/components/effects/liquid-metal";
import { EventCarousel } from "@/components/effects/event-carousel";
import { SectionShell } from "@/components/section/SectionShell";

const EMPTY_LIST: never[] = [];

export default function Events() {
  const { canWrite } = useStaffAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewEventId, setViewEventId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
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

  const eventsQuery = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ limit: 1000 }),
  });
  const eventsData = eventsQuery.data;

  const { data: viewEventData } = useQuery({
    queryKey: ["events", "detail", viewEventId],
    queryFn: () => eventsAPI.getById(viewEventId!),
    enabled: !!viewEventId,
  });

  const { data: groupsData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsAPI.getAll({ limit: 1000 }),
  });

  const events = eventsData?.data ?? EMPTY_LIST;
  const groups = groupsData?.data || [];

  useEffect(() => {
    const h = searchParams.get("highlight");
    if (h) {
      setViewEventId(h);
      const next = new URLSearchParams(searchParams);
      next.delete("highlight");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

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

  const upcomingEvents = filteredEvents.filter((e: Event) => e.status === "upcoming" || e.status === "ongoing");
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
      status: ev.status === "cancelled" ? "cancelled" : "upcoming",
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

  const viewEvent = viewEventData?.data;

  const EventCard = ({ event }: { event: Event }) => {
    const group = event.groupId ? getGroupById(event.groupId) : null;
    return (
      <Card
        className="event-timeline-item group cursor-pointer transition-all duration-200 hover:shadow-card-hover"
        onClick={() => setViewEventId(event.id)}
      >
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
                    <Button
                      variant="ghost"
                      size="icon"
                      className="touch-menu-trigger h-8 w-8 flex-shrink-0 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => {
                        setViewEventId(event.id);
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
    <SectionShell
      tone="calendar"
      title="Events"
      description={`${events.length} services, gatherings and events on the church calendar.`}
      action={
        canWrite("events") ? (
          <LiquidMetalButton type="button" size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Create event
          </LiquidMetalButton>
        ) : undefined
      }
    >
      {upcomingEvents.length > 0 && <EventCarousel events={upcomingEvents.slice(0, 8)} />}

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
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full sm:w-[150px]">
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
                <SelectTrigger className="w-full sm:w-[140px]">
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

      <QueryState
        isLoading={eventsQuery.isLoading}
        isError={eventsQuery.isError}
        onRetry={() => eventsQuery.refetch()}
        skeleton={<CardListSkeleton />}
      >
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
            <div className="event-timeline space-y-4">
              {upcomingEvents.map((event: Event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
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
      </QueryState>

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
              <Label htmlFor="events-title-1">Title</Label>
              <Input id="events-title-1"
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
              <Label htmlFor="events-description-2">Description</Label>
              <Input id="events-description-2"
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
                <Label htmlFor="events-start-date-3">Start date</Label>
                <Input id="events-start-date-3"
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
                <Label htmlFor="events-end-date-4">End date</Label>
                <Input id="events-end-date-4"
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
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="events-start-time-5">Start time</Label>
                <Input id="events-start-time-5"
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
                <Label htmlFor="events-end-time-6">End time</Label>
                <Input id="events-end-time-6"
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
              <Label htmlFor="events-location-name-7">Location name</Label>
              <Input id="events-location-name-7"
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
              <Label htmlFor="events-address-8">Address</Label>
              <Input id="events-address-8"
                value={form.locAddress}
                onChange={(e) => {
                  setForm({ ...form, locAddress: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "location.address"));
                }}
                className={cn(fieldErrors["location.address"] && "border-destructive")}
              />
              <FieldError message={fieldErrors["location.address"]} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="events-city-9">City</Label>
                <Input id="events-city-9"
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
                <Label htmlFor="events-state-10">State</Label>
                <Input id="events-state-10"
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
              <Label htmlFor="events-category-11">Category</Label>
              <Input id="events-category-11"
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
              <Label htmlFor="events-capacity-optional-12">Capacity (optional)</Label>
              <Input id="events-capacity-optional-12"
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
                  <SelectItem value="upcoming">Scheduled</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Upcoming, happening now and completed are set automatically from the dates.</p>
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

      <Dialog open={!!viewEventId} onOpenChange={(o) => !o && setViewEventId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl">{viewEvent?.title}</DialogTitle>
            <DialogDescription>
              {viewEvent && formatIst(viewEvent.startDate, "EEEE, MMMM d, yyyy")}
            </DialogDescription>
          </DialogHeader>
          {viewEvent && (
            <div className="space-y-4 py-4">
              <p className="text-muted-foreground">{viewEvent.description}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="text-sm font-medium">Time</h4>
                  <p className="text-muted-foreground">
                    {viewEvent.startTime} - {viewEvent.endTime}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-medium">Location</h4>
                  <p className="text-muted-foreground">
                    {viewEvent.location.name}
                    <br />
                    {viewEvent.location.address}, {viewEvent.location.city}
                  </p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewEventId(null)}>
              Close
            </Button>
            {viewEvent && (
              <Button
                onClick={() => {
                  setViewEventId(null);
                  openEdit(viewEvent);
                }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit Event
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
