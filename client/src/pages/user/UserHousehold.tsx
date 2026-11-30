import { useQuery } from "@tanstack/react-query";
import { Mail, Phone, MapPin, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { householdsAPI } from "@/api/households";
import { peopleAPI } from "@/api/people";
import { useAuth } from "@/hooks/useAuth";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { SectionShell } from "@/components/section/SectionShell";

export default function UserHousehold() {
  const { user } = useAuth();

  const personId = user?.personId || localStorage.getItem("person_id") || undefined;

  const { data: personData, isLoading: personLoading } = useQuery({
    queryKey: ["person", personId],
    queryFn: () => peopleAPI.getById(personId || ""),
    enabled: !!personId,
  });

  const { data: householdsData, isLoading: householdsLoading } = useQuery({
    queryKey: ["households"],
    queryFn: () => householdsAPI.getAll(),
    enabled: !!personData?.data,
  });

  const person = personData?.data;
  const householdsList = householdsData?.data ?? [];
  const household =
    householdsList.find((h) => h.id === person?.householdId) ?? householdsList[0] ?? null;
  const members = household?.members || [];

  if (!personId) {
    return (
      <SectionShell tone="family" title="My Household">
        <QueryState isLoading={false} isEmpty emptyTitle="Your account is not linked to a person record. Contact an administrator.">
          {null}
        </QueryState>
      </SectionShell>
    );
  }

  if (personLoading || householdsLoading) {
    return (
      <SectionShell tone="family" title="My Household">
        <CardListSkeleton />
      </SectionShell>
    );
  }

  if (!household) {
    return (
      <SectionShell tone="family" title="My Household">
        <QueryState isLoading={false} isEmpty emptyTitle="No household found">
          {null}
        </QueryState>
      </SectionShell>
    );
  }

  return (
    <SectionShell tone="family" title="My Household" description="View your household information and members">

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-display">{household.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{household.address.street}</p>
                <p className="text-sm text-muted-foreground">
                  {household.address.city}, {household.address.state} {household.address.zip}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-muted-foreground" />
              <p className="text-sm">{household.phone}</p>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-muted-foreground" />
              <p className="text-sm">{household.email}</p>
            </div>
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-muted-foreground" />
              <p className="text-sm">{members.length} members</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-display">Household Members</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-3 rounded-lg p-3 border"
              >
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="bg-primary/10 text-primary">
                    {member.firstName[0]}{member.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium">
                    {member.firstName} {member.lastName}
                  </p>
                  <p className="text-sm text-muted-foreground truncate">
                    {member.email}
                  </p>
                </div>
                <Badge variant="secondary">{member.role}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </SectionShell>
  );
}

