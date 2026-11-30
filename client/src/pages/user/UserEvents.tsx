import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, MapPin, Clock, Users, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { eventsAPI, Event } from "@/api/events";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { SectionShell } from "@/components/section/SectionShell";
import { GlowBorderCard } from "@/components/ui/glow-border-card";
import { PopButton } from "@/components/ui/pop-button";

export default function UserEvents() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const personId = localStorage.getItem("person_id") || user?.personId;

  const eventsQuery = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsAPI.getAll({ limit: 1000 }),
  });
  const eventsData = eventsQuery.data;

  const events = eventsData?.data?.filter((e: Event) => e.isPublic) || [];

  const patchEvents = (eventId: string, person: string, joining: boolean) => {
    queryClient.setQueryData(["events"], (old: { success: boolean; data: Event[] } | undefined) => {
      if (!old?.data) return old;
      return {
        ...old,
        data: old.data.map((event) => {
          if (event.id !== eventId) return event;
          const ids = event.attendeeIds || [];
          const nextIds = joining ? [...ids, person] : ids.filter((id) => id !== person);
          return { ...event, attendeeIds: nextIds, attendeeCount: nextIds.length };
        }),
      };
    });
  };

  const rsvpMutation = useMutation({
    mutationFn: (eventId: string) => eventsAPI.rsvp(eventId),
    onMutate: async (eventId) => {
      await queryClient.cancelQueries({ queryKey: ["events"] });
      const previous = queryClient.getQueryData(["events"]);
      if (personId) patchEvents(eventId, personId, true);
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["events"], ctx.previous);
      toast.error("Failed to RSVP");
    },
    onSuccess: () => toast.success("RSVP successful"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  const cancelRSVPMutation = useMutation({
    mutationFn: (eventId: string) => eventsAPI.cancelRSVP(eventId),
    onMutate: async (eventId) => {
      await queryClient.cancelQueries({ queryKey: ["events"] });
      const previous = queryClient.getQueryData(["events"]);
      if (personId) patchEvents(eventId, personId, false);
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["events"], ctx.previous);
      toast.error("Failed to cancel RSVP");
    },
    onSuccess: () => toast.success("RSVP cancelled"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  const handleRSVP = (eventId: string) => {
    rsvpMutation.mutate(eventId);
  };

  const handleCancelRSVP = (eventId: string) => {
    cancelRSVPMutation.mutate(eventId);
  };

  const isRSVPed = (event: Event) => {
    return event.attendeeIds?.includes(personId || "");
  };

  const nextUp =
    events.find((e: Event) => e.status === "upcoming" || e.status === "ongoing") || events[0];
  const rest = events.filter((e: Event) => e.id !== nextUp?.id);

  return (
    <SectionShell
      tone="calendar"
      title="Events"
      description="See what is coming up and let us know if you will attend."
    >
      <QueryState
        isLoading={eventsQuery.isLoading}
        isError={eventsQuery.isError}
        onRetry={() => eventsQuery.refetch()}
        skeleton={<CardListSkeleton />}
        isEmpty={!eventsQuery.isLoading && events.length === 0}
        emptyTitle="No events available"
        emptyDescription="When public events are posted, they will appear here."
      >
      {nextUp ? (
        <GlowBorderCard className="min-h-[200px] p-5" colorPreset="custom">
          <div className="flex h-full flex-col justify-between gap-4 p-1">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Next up</p>
              <h2 className="mt-2 font-display text-2xl leading-tight sm:text-3xl">{nextUp.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{nextUp.description}</p>
              <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {formatIst(nextUp.startDate, "MMMM d, yyyy")}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {nextUp.startTime} - {nextUp.endTime}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {nextUp.location.name}
                </span>
              </div>
            </div>
            {nextUp.requiresRSVP ? (
              <PopButton
                type="button"
                className="w-full sm:w-fit"
                onClick={() => (isRSVPed(nextUp) ? handleCancelRSVP(nextUp.id) : handleRSVP(nextUp.id))}
              >
                {isRSVPed(nextUp) ? (
                  <>
                    <CheckCircle className="h-4 w-4" />
                    You are going
                  </>
                ) : (
                  "RSVP in one tap"
                )}
              </PopButton>
            ) : null}
          </div>
        </GlowBorderCard>
      ) : null}

      <div className="event-timeline space-y-4">
        {rest.map((event: Event) => (
          <Card key={event.id} className="event-timeline-item">
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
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
              <p className="text-sm text-muted-foreground line-clamp-3">{event.description}</p>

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
      </QueryState>
    </SectionShell>
  );
}

