import { useQuery } from "@tanstack/react-query";
import { Calendar, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { attendanceAPI } from "@/api/attendance";
import { eventsAPI, Event } from "@/api/events";
import { useAuth } from "@/hooks/useAuth";
import { formatIst } from "@/utils/dateIst";

export default function UserAttendance() {
  const { user } = useAuth();
  const personId = user?.personId || "";

  const { data: recordsData, isLoading } = useQuery({
    queryKey: ["attendance", "person", personId],
    queryFn: () => attendanceAPI.getPersonAttendance(personId),
    enabled: !!personId,
  });

  const { data: eventsData } = useQuery({
    queryKey: ["events", "all-for-attendance"],
    queryFn: () => eventsAPI.getAll({ limit: 500 }),
  });

  const records = recordsData?.data || [];
  const events = eventsData?.data || [];
  const eventById: Record<string, Event> = Object.fromEntries(events.map((e: Event) => [e.id, e]));

  if (!personId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold font-display">My attendance</h1>
        <Card>
          <CardContent className="p-6">
            <p className="text-muted-foreground text-center">Your account is not linked to a person record.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold font-display text-foreground">My attendance</h1>
        <p className="text-muted-foreground">Events you have checked in for</p>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">Loading…</CardContent>
        </Card>
      )}

      {!isLoading && records.length === 0 && (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">No attendance records yet.</CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {records.map((r) => {
          const ev = eventById[r.eventId];
          return (
            <Card key={r.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{ev?.title || "Event"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                {ev?.startDate && (
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    <span>{formatIst(ev.startDate, "EEEE, MMMM d, yyyy")}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>Checked in {formatIst(r.checkInTime, "MMM d, yyyy h:mm a")}</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
