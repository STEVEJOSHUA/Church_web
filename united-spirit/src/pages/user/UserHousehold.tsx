import { useQuery } from "@tanstack/react-query";
import { Mail, Phone, MapPin, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { householdsAPI } from "@/api/households";
import { peopleAPI } from "@/api/people";
import { useAuth } from "@/hooks/useAuth";

export default function UserHousehold() {
  const { user } = useAuth();

  const personId = user?.personId || localStorage.getItem("person_id") || undefined;

  const { data: personData, isLoading: personLoading } = useQuery({
    queryKey: ["person", personId],
    queryFn: () => peopleAPI.getById(personId || ""),
    enabled: !!personId,
  });

  /** For members, GET /households returns 0–1 row even when person.householdId is unset (lookup by memberIds). */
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
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold font-display text-foreground">My Household</h1>
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-muted-foreground">
              Your account is not linked to a person record. Contact an administrator.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (personLoading || householdsLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold font-display text-foreground">My Household</h1>
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-muted-foreground">Loading…</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!household) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold font-display text-foreground">My Household</h1>
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-muted-foreground">No household found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold font-display text-foreground">My Household</h1>
        <p className="text-muted-foreground">View your household information and members</p>
      </div>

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
            {members.map((member: any) => (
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
    </div>
  );
}

