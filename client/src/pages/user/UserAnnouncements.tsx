import { useQuery } from "@tanstack/react-query";
import { Megaphone, AlertTriangle, Bell } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { announcementsAPI } from "@/api/announcements";
import { formatIst } from "@/utils/dateIst";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { SectionShell } from "@/components/section/SectionShell";
import { cn } from "@/lib/utils";

export default function UserAnnouncements() {
  const announcementsQuery = useQuery({
    queryKey: ["announcements"],
    queryFn: () => announcementsAPI.getAll({ limit: 1000 }),
  });

  const announcements = announcementsQuery.data?.data || [];
  const featured = announcements[0];
  const rest = announcements.slice(1);

  return (
    <SectionShell tone="editorial" title="Announcements" description="News and notices from your church.">
      <QueryState
        isLoading={announcementsQuery.isLoading}
        isError={announcementsQuery.isError}
        onRetry={() => announcementsQuery.refetch()}
        skeleton={<CardListSkeleton />}
        isEmpty={!announcementsQuery.isLoading && announcements.length === 0}
        emptyTitle="No announcements available"
      >
        {featured ? (
          <article className="announcement-feature rounded-2xl p-6 md:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Lead story</p>
            <div className="mt-3 flex items-start gap-3">
              {featured.priority === "urgent" ? <AlertTriangle className="mt-1 h-5 w-5 text-destructive" /> : null}
              {featured.priority === "important" ? <Bell className="mt-1 h-5 w-5 text-primary" /> : null}
              {featured.priority === "normal" ? <Megaphone className="mt-1 h-5 w-5 text-muted-foreground" /> : null}
              <div>
                <h2 className="font-display text-3xl leading-tight">{featured.title}</h2>
                <Badge
                  className="mt-2"
                  variant={
                    featured.priority === "urgent" ? "destructive" : featured.priority === "important" ? "default" : "secondary"
                  }
                >
                  {featured.priority}
                </Badge>
                <p className="mt-4 whitespace-pre-wrap text-lg text-muted-foreground">{featured.message}</p>
                {featured.imageUrl ? (
                  <img src={featured.imageUrl} alt={featured.title} className="mt-4 w-full max-w-md rounded-lg" />
                ) : null}
                <p className="mt-4 text-xs text-muted-foreground">
                  {formatIst(featured.createdAt, "MMMM d, yyyy 'at' h:mm a")}
                </p>
              </div>
            </div>
          </article>
        ) : null}

        <div className="space-y-3">
          {rest.map(
            (announcement: {
              id: string;
              title: string;
              priority: string;
              message: string;
              imageUrl?: string;
              createdAt: string;
            }) => (
              <Card key={announcement.id}>
                <CardContent className="flex items-start gap-3 p-4">
                  <Megaphone className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground")} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-lg">{announcement.title}</h3>
                      <Badge variant="secondary">{announcement.priority}</Badge>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{announcement.message}</p>
                    {announcement.imageUrl ? (
                      <img src={announcement.imageUrl} alt={announcement.title} className="mt-3 max-h-40 rounded-md border" />
                    ) : null}
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatIst(announcement.createdAt, "MMMM d, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )
          )}
        </div>
      </QueryState>
    </SectionShell>
  );
}
