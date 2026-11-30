import { useQuery } from "@tanstack/react-query";
import { Calendar, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { attendanceAPI } from "@/api/attendance";
import { eventsAPI, Event } from "@/api/events";
import { useAuth } from "@/hooks/useAuth";
import { formatIst } from "@/utils/dateIst";
import { QueryState } from "@/components/QueryState";
import { TableSkeleton } from "@/components/PageSkeletons";
import { SectionShell } from "@/components/section/SectionShell";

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
      <SectionShell tone="session" title="My attendance">
        <QueryState isLoading={false} isEmpty emptyTitle="Your account is not linked to a person record.">
          {null}
        </QueryState>
      </SectionShell>
    );
  }

  return (
    <SectionShell tone="session" title="My attendance" description="Events you have checked in for">
      <QueryState
        isLoading={isLoading}
        skeleton={<TableSkeleton />}
        isEmpty={!isLoading && records.length === 0}
        emptyTitle="No attendance records yet"
      >
        <div className="event-timeline space-y-3">
          {records.map((r) => {
            const ev = eventById[r.eventId];
            return (
              <Card key={r.id} className="event-timeline-item">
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
      </QueryState>
    </SectionShell>
  );
}
