import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, MapPin, Clock, Users, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { eventsAPI } from "@/api/events";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

export default function UserEvents() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: eventsData } = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ limit: 1000 }),
  });

  const events = eventsData?.data?.filter((e: any) => e.isPublic) || [];

  const rsvpMutation = useMutation({
    mutationFn: (eventId: string) => eventsAPI.rsvp(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success("RSVP successful");
    },
    onError: () => {
      toast.error("Failed to RSVP");
    },
  });

  const cancelRSVPMutation = useMutation({
    mutationFn: (eventId: string) => eventsAPI.cancelRSVP(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success("RSVP cancelled");
    },
    onError: () => {
      toast.error("Failed to cancel RSVP");
    },
  });

  const handleRSVP = (eventId: string) => {
    rsvpMutation.mutate(eventId);
  };

  const handleCancelRSVP = (eventId: string) => {
    cancelRSVPMutation.mutate(eventId);
  };

  const personId = localStorage.getItem("person_id") || user?.personId;
  const isRSVPed = (event: any) => {
    return event.attendeeIds?.includes(personId);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold font-display text-foreground">Events</h1>
        <p className="text-muted-foreground">View and RSVP to upcoming church events</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {events.map((event: any) => (
          <Card key={event.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <CardTitle className="text-lg font-display">{event.title}</CardTitle>
                <Badge
                  variant={
                    event.status === "upcoming" ? "default" :
                    event.status === "ongoing" ? "secondary" : "outline"
                  }
                >
                  {event.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{event.description}</p>

              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span>{formatIst(event.startDate, "MMMM d, yyyy")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>{event.startTime} - {event.endTime}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span>{event.location.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span>{event.attendeeCount} attending</span>
                </div>
              </div>

              {event.requiresRSVP && (
                <Button
                  className="w-full"
                  variant={isRSVPed(event) ? "outline" : "default"}
                  onClick={() => {
                    if (isRSVPed(event)) {
                      handleCancelRSVP(event.id);
                    } else {
                      handleRSVP(event.id);
                    }
                  }}
                >
                  {isRSVPed(event) ? (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      RSVPed
                    </>
                  ) : (
                    "RSVP"
                  )}
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {events.length === 0 && (
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-muted-foreground">No events available</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

