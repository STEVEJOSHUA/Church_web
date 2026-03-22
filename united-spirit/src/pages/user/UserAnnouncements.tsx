import { useQuery } from "@tanstack/react-query";
import { Megaphone, AlertTriangle, Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { announcementsAPI } from "@/api/announcements";
import { formatIst } from "@/utils/dateIst";

export default function UserAnnouncements() {
  const { data: announcementsData } = useQuery({
    queryKey: ["announcements"],
    queryFn: () => announcementsAPI.getAll({ limit: 1000 }),
  });

  const announcements = announcementsData?.data || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold font-display text-foreground">Announcements</h1>
        <p className="text-muted-foreground">Stay updated with church announcements</p>
      </div>

      <div className="space-y-4">
        {announcements.length === 0 ? (
          <Card>
            <CardContent className="p-6">
              <p className="text-center text-muted-foreground">No announcements available</p>
            </CardContent>
          </Card>
        ) : (
          announcements.map((announcement: any) => (
            <Card key={announcement.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {announcement.priority === "urgent" && (
                      <AlertTriangle className="h-5 w-5 text-destructive" />
                    )}
                    {announcement.priority === "important" && (
                      <Bell className="h-5 w-5 text-primary" />
                    )}
                    {announcement.priority === "normal" && (
                      <Megaphone className="h-5 w-5 text-muted-foreground" />
                    )}
                    <CardTitle className="text-lg font-display">{announcement.title}</CardTitle>
                  </div>
                  <Badge
                    variant={
                      announcement.priority === "urgent" ? "destructive" :
                      announcement.priority === "important" ? "default" : "secondary"
                    }
                  >
                    {announcement.priority}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-wrap">{announcement.message}</p>
                {announcement.imageUrl && (
                  <img
                    src={announcement.imageUrl}
                    alt={announcement.title}
                    className="mt-4 rounded-lg w-full max-w-md"
                  />
                )}
                <p className="text-xs text-muted-foreground mt-4">
                  {formatIst(announcement.createdAt, "MMMM d, yyyy 'at' h:mm a")}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

