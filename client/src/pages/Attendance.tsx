import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  Calendar,
  Clock,
  Users,
  CheckCircle,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { eventsAPI } from "@/api/events";
import { peopleAPI, Person, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { attendanceAPI } from "@/api/attendance";
import { dashboardAPI } from "@/api/dashboard";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { FieldError } from "@/components/ui/field-error";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { QueryState } from "@/components/QueryState";
import { TableSkeleton } from "@/components/PageSkeletons";
import { LiquidMetalButton } from "@/components/effects/liquid-metal";
import { SectionShell } from "@/components/section/SectionShell";
import { EventAttendance } from "@/api/attendance";

const EMPTY_LIST: never[] = [];

type AttendanceProps = {
  mode?: "admin" | "volunteer";
};

export default function Attendance({ mode = "admin" }: AttendanceProps) {
  const { canWrite } = useStaffAccess();
  const isVolunteer = mode === "volunteer";
  const queryClient = useQueryClient();
  const [selectedEventId, setSelectedEventId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isMarkAttendanceOpen, setIsMarkAttendanceOpen] = useState(false);
  const [selectedPeople, setSelectedPeople] = useState<string[]>([]);
  const [markDialogErrors, setMarkDialogErrors] = useState<{ event?: string; people?: string }>({});
  const [exportError, setExportError] = useState("");

  const eventsQuery = useQuery({
    queryKey: ["events", isVolunteer ? "volunteer" : "admin"],
    queryFn: () =>
      isVolunteer
        ? eventsAPI.getAll({ limit: 1000 })
        : eventsAPI.getAll({ status: "upcoming", limit: 1000 }),
  });
  const eventsData = eventsQuery.data;

  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const { data: attendanceData } = useQuery({
    queryKey: ["attendance", selectedEventId],
    queryFn: () => attendanceAPI.getEventAttendance(selectedEventId),
    enabled: !!selectedEventId,
  });

  const { data: adminStatsData } = useQuery({
    queryKey: ["dashboard", "admin"],
    queryFn: () => dashboardAPI.getAdminStats(),
    enabled: !isVolunteer,
  });

  const upcomingEvents = useMemo(() => {
    const all = eventsData?.data || [];
    if (isVolunteer) {
      return all.filter((e: { status?: string }) => e.status !== "cancelled");
    }
    return all.filter((e: { status?: string }) => e.status === "upcoming" || e.status === "ongoing");
  }, [eventsData?.data, isVolunteer]);
  const people = peopleData?.data ?? EMPTY_LIST;
  const eventAttendance = attendanceData?.data?.records || [];

  useEffect(() => {
    if (!selectedEventId && upcomingEvents.length > 0) {
      setSelectedEventId(upcomingEvents[0]?.id || "");
    }
  }, [upcomingEvents, selectedEventId]);

  useEffect(() => {
    setExportError("");
    setMarkDialogErrors((prev) => ({ ...prev, event: undefined }));
  }, [selectedEventId]);

  const selectedEvent = upcomingEvents.find((e) => e.id === selectedEventId);

  const getPersonById = (id: string) => {
    return people.find((p: Person) => p.id === id);
  };

  const filteredPeople = useMemo(() => {
    return people.filter((person: Person) => {
      return (
        searchQuery === "" ||
        `${person.firstName} ${person.lastName}`.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [people, searchQuery]);

  const markAttendanceMutation = useMutation({
    mutationFn: ({ eventId, personIds }: { eventId: string; personIds: string[] }) =>
      attendanceAPI.markAttendance(eventId, personIds),
    onMutate: async ({ personIds }) => {
      const key = ["attendance", selectedEventId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<{ success: boolean; data: EventAttendance; message: string }>(key);
      const now = new Date().toISOString();
      queryClient.setQueryData(key, (old: { success: boolean; data: EventAttendance; message: string } | undefined) => {
        const records = old?.data?.records || [];
        const extra = personIds
          .filter((id) => !records.some((r) => r.personId === id))
          .map((id) => ({
            id: `opt-${id}`,
            personId: id,
            eventId: selectedEventId,
            checkInTime: now,
          }));
        if (!old?.data) {
          return {
            success: true,
            message: "",
            data: {
              eventId: selectedEventId,
              eventTitle: selectedEvent?.title || "",
              totalAttendees: extra.length,
              records: extra,
            },
          };
        }
        return {
          ...old,
          data: {
            ...old.data,
            totalAttendees: records.length + extra.length,
            records: [...records, ...extra],
          },
        };
      });
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["attendance", selectedEventId], ctx.previous);
      }
      toast.error("Failed to mark attendance");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance", selectedEventId] });
      toast.success("Attendance marked successfully");
      setMarkDialogErrors({});
      setIsMarkAttendanceOpen(false);
      setSelectedPeople([]);
    },
  });

  const togglePersonSelection = (personId: string) => {
    setMarkDialogErrors((prev) => ({ ...prev, people: undefined }));
    setSelectedPeople((prev) =>
      prev.includes(personId)
        ? prev.filter((id) => id !== personId)
        : [...prev, personId]
    );
  };

  const attendedPeopleIds = eventAttendance.map((record) => record.personId);
  const avgAttendance = adminStatsData?.data?.averageAttendance ?? 0;

  const exportCsv = () => {
    if (!selectedEvent) {
      setExportError("Select an event to export.");
      return;
    }
    if (eventAttendance.length === 0) {
      setExportError("No attendance records for this event yet.");
      return;
    }
    setExportError("");
    const rows = [
      ["event", selectedEvent.title],
      ["date", formatIst(selectedEvent.startDate, "yyyy-MM-dd")],
      ["firstName", "lastName", "email", "checkInTime"],
    ];
    for (const record of eventAttendance) {
      const person = getPersonById(record.personId);
      if (!person) continue;
      rows.push([
        person.firstName,
        person.lastName,
        person.email || "",
        formatIst(record.checkInTime, "yyyy-MM-dd'T'HH:mm:ss"),
      ]);
    }
    const esc = (cell: string) => `"${String(cell).replace(/"/g, '""')}"`;
    const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${selectedEvent.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported CSV");
  };

  return (
    <SectionShell
      tone="session"
      title="Attendance"
      description={
        isVolunteer
          ? "Mark attendance for church events"
          : "Track attendance for church events and services"
      }
      action={
        <div className="flex flex-col items-stretch gap-1 sm:items-end">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportCsv}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            {canWrite("attendance") && (
              <LiquidMetalButton
                type="button"
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setMarkDialogErrors({});
                  setIsMarkAttendanceOpen(true);
                }}
              >
                Mark attendance
              </LiquidMetalButton>
            )}
          </div>
          <FieldError message={exportError} className="sm:text-right" />
        </div>
      }
    >

      <QueryState
        isLoading={eventsQuery.isLoading}
        isError={eventsQuery.isError}
        onRetry={() => eventsQuery.refetch()}
        skeleton={<TableSkeleton />}
      >
      <div className={`grid gap-4 ${isVolunteer ? "md:grid-cols-3" : "md:grid-cols-4"}`}>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{upcomingEvents.length}</p>
                <p className="text-sm text-muted-foreground">
                  {isVolunteer ? "Events" : "Active Events"}
                </p>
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
                <p className="text-2xl font-bold">{eventAttendance.length}</p>
                <p className="text-sm text-muted-foreground">Total Records</p>
              </div>
            </div>
          </CardContent>
        </Card>
        {!isVolunteer && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-info/10">
                  <Users className="h-5 w-5 text-info" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{avgAttendance}</p>
                  <p className="text-sm text-muted-foreground">Avg. Attendance</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary/20">
                <Clock className="h-5 w-5 text-secondary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{people.length}</p>
                <p className="text-sm text-muted-foreground">People roster</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex-1">
              <Label className="text-sm font-medium mb-2 block">Select Event</Label>
              <Select
                value={selectedEventId}
                onValueChange={(v) => {
                  setSelectedEventId(v);
                  setExportError("");
                }}
              >
                <SelectTrigger className="w-full md:w-[400px]">
                  <SelectValue placeholder="Select an event" />
                </SelectTrigger>
                <SelectContent>
                  {upcomingEvents.map((event) => (
                    <SelectItem key={event.id} value={event.id}>
                      {event.title} - {formatIst(event.startDate, "MMM d")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedEvent && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>{selectedEvent.title}</span>
              <Badge>{eventAttendance.length} checked in</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-6 text-sm text-muted-foreground mb-6">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>{formatIst(selectedEvent.startDate, "EEEE, MMMM d, yyyy")}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span>{selectedEvent.startTime} - {selectedEvent.endTime}</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                <span>{selectedEvent.attendeeCount} expected</span>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-sm font-medium">Attendance Records</h4>
              {eventAttendance.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No attendance recorded yet for this event
                </div>
              ) : (
                <div className="space-y-2">
                  {eventAttendance.map((record) => {
                    const person = getPersonById(record.personId);
                    if (!person) return null;
                    return (
                      <div
                        key={record.id}
                        className="flex items-center justify-between rounded-lg border p-3"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarFallback className="bg-success/10 text-success">
                              {person.firstName[0]}{person.lastName[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">
                              {person.firstName} {person.lastName}
                            </p>
                            <p className="text-sm text-muted-foreground">{person.email}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            {formatIst(record.checkInTime, "h:mm a")}
                          </p>
                          <p className="text-xs text-muted-foreground">Check-in</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      </QueryState>

      <Dialog
        open={isMarkAttendanceOpen}
        onOpenChange={(open) => {
          setIsMarkAttendanceOpen(open);
          if (!open) setMarkDialogErrors({});
        }}
      >
        <DialogContent className="flex max-h-[min(85dvh,40rem)] max-w-2xl flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Mark Attendance</DialogTitle>
            <DialogDescription>
              Select people to mark as present for {selectedEvent?.title}
            </DialogDescription>
          </DialogHeader>
          <FieldError message={markDialogErrors.event} />

          <div className="flex min-h-0 flex-1 flex-col space-y-4 overflow-hidden py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search people..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="text-sm text-muted-foreground">
              {selectedPeople.length} selected
            </div>
            <FieldError message={markDialogErrors.people} />

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1">
              {filteredPeople.map((person: Person) => {
                const isAlreadyAttended = attendedPeopleIds.includes(person.id);
                const isSelected = selectedPeople.includes(person.id);

                return (
                  <div
                    key={person.id}
                    className={`flex flex-col items-start gap-3 rounded-lg border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                      isAlreadyAttended ? "bg-success/5 border-success/20" : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        id={person.id}
                        checked={isSelected || isAlreadyAttended}
                        disabled={isAlreadyAttended}
                        onCheckedChange={() => togglePersonSelection(person.id)}
                      />
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {person.firstName[0]}{person.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <label
                          htmlFor={person.id}
                          className="font-medium cursor-pointer"
                        >
                          {person.firstName} {person.lastName}
                        </label>
                        <p className="text-sm text-muted-foreground">{person.email}</p>
                      </div>
                    </div>
                    {isAlreadyAttended && (
                      <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Present
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsMarkAttendanceOpen(false);
              setSelectedPeople([]);
              setSearchQuery("");
            }}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!selectedEventId) {
                  setMarkDialogErrors({
                    event: "Select an event on the Attendance page before marking attendance.",
                  });
                  return;
                }
                if (selectedPeople.length === 0) {
                  setMarkDialogErrors({
                    people: "Select at least one person to mark present.",
                  });
                  return;
                }
                setMarkDialogErrors({});
                markAttendanceMutation.mutate({
                  eventId: selectedEventId,
                  personIds: selectedPeople,
                });
              }}
              disabled={markAttendanceMutation.isPending}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              Mark {selectedPeople.length} Present
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
