import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { groupsAPI, Group } from "@/api/groups";

export default function UserGroups() {
  const { data, isLoading } = useQuery({
    queryKey: ["groups", "mine"],
    queryFn: () => groupsAPI.getAll({ limit: 200 }),
  });

  const list = data?.data || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold font-display text-foreground">My groups</h1>
        <p className="text-muted-foreground">Groups you belong to</p>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">Loading…</CardContent>
        </Card>
      )}

      {!isLoading && list.length === 0 && (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">You are not in any groups yet.</CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {list.map((g: { id: string; name: string; description?: string; memberCount?: number }) => (
          <Card key={g.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">{g.name}</CardTitle>
              </div>
              <Badge variant="secondary">{g.memberCount} members</Badge>
            </CardHeader>
            {g.description && (
              <CardContent>
                <p className="text-sm text-muted-foreground">{g.description}</p>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
