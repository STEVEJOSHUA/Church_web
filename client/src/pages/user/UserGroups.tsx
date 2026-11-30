import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { groupsAPI } from "@/api/groups";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { SectionShell } from "@/components/section/SectionShell";
import { HoverExpand } from "@/components/section/HoverExpand";

export default function UserGroups() {
  const groupsQuery = useQuery({
    queryKey: ["groups", "mine"],
    queryFn: () => groupsAPI.getAll({ limit: 200 }),
  });

  const list = groupsQuery.data?.data || [];

  return (
    <SectionShell tone="mosaic" title="My groups" description="The ministries and small groups you belong to.">
      <QueryState
        isLoading={groupsQuery.isLoading}
        isError={groupsQuery.isError}
        onRetry={() => groupsQuery.refetch()}
        skeleton={<CardListSkeleton />}
        isEmpty={!groupsQuery.isLoading && list.length === 0}
        emptyTitle="You are not in any groups yet"
      >
        {list.length > 1 ? (
          <HoverExpand
            items={list.slice(0, 5).map((g: { id: string; name: string; description?: string; memberCount?: number }) => ({
              id: g.id,
              title: g.name,
              subtitle: `${g.memberCount ?? 0} members`,
              body: g.description,
            }))}
          />
        ) : null}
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
      </QueryState>
    </SectionShell>
  );
}
