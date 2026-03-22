import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { householdsAPI } from "@/api/households";
import { peopleAPI } from "@/api/people";
import { useAuth } from "@/hooks/useAuth";
import { differenceInYears } from "date-fns";

/** Path id is ignored for non-admin users; API resolves household from JWT personId. */
const MEMBER_FAMILY_TREE_PLACEHOLDER_ID = "me";

export default function UserFamilyTree() {
  const { user } = useAuth();

  const personId = user?.personId || localStorage.getItem("person_id") || undefined;
  const { data: personData, isLoading: personLoading } = useQuery({
    queryKey: ["person", personId],
    queryFn: () => peopleAPI.getById(personId || ""),
    enabled: !!personId,
  });

  const { data: familyTreeData, isLoading: treeLoading } = useQuery({
    queryKey: ["familyTree", MEMBER_FAMILY_TREE_PLACEHOLDER_ID, personId],
    queryFn: () => householdsAPI.getFamilyTree(MEMBER_FAMILY_TREE_PLACEHOLDER_ID),
    enabled: !!personId && !!personData?.data,
  });

  const household = familyTreeData?.data?.household;
  const members = familyTreeData?.data?.members || [];

  if (!personId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold font-display text-foreground">Family Tree</h1>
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

  if (personLoading || treeLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold font-display text-foreground">Family Tree</h1>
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
        <h1 className="text-3xl font-bold font-display text-foreground">Family Tree</h1>
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-muted-foreground">No household found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const parents = members.filter((m: any) => m.role === "head" || m.role === "spouse");
  const children = members.filter((m: any) => m.role === "child");
  const others = members.filter((m: any) => !["head", "spouse", "child"].includes(m.role));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold font-display text-foreground">Family Tree</h1>
        <p className="text-muted-foreground">View your family relationships</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-display">{household.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {parents.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Parents</h3>
              <div className="grid gap-4 md:grid-cols-2">
                {parents.map((parent: any) => (
                  <div key={parent.id} className="flex items-center gap-3 rounded-lg border p-4">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {parent.firstName[0]}{parent.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="font-medium">{parent.firstName} {parent.lastName}</p>
                      <p className="text-sm text-muted-foreground">
                        {differenceInYears(new Date(), new Date(parent.birthDate))} years old
                      </p>
                      <Badge variant="secondary" className="mt-1">{parent.role}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {children.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Children</h3>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {children.map((child: any) => (
                  <div key={child.id} className="flex items-center gap-3 rounded-lg border p-4">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {child.firstName[0]}{child.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="font-medium">{child.firstName} {child.lastName}</p>
                      <p className="text-sm text-muted-foreground">
                        {differenceInYears(new Date(), new Date(child.birthDate))} years old
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {others.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Other Members</h3>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {others.map((member: any) => (
                  <div key={member.id} className="flex items-center gap-3 rounded-lg border p-4">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {member.firstName[0]}{member.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="font-medium">{member.firstName} {member.lastName}</p>
                      <Badge variant="secondary" className="mt-1">{member.role}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

