import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { User, Users, Heart, Baby, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/QueryState";
import { SectionShell } from "@/components/section/SectionShell";
import { householdsAPI } from "@/api/households";
import { Person } from "@/api/people";
import { differenceInYears } from "date-fns";

const EMPTY_LIST: never[] = [];

interface FamilyMemberNodeProps {
  person: Person;
  isHead?: boolean;
  isSpouse?: boolean;
  isChild?: boolean;
  isParent?: boolean;
}

function FamilyMemberNode({ person, isHead, isSpouse, isChild, isParent }: FamilyMemberNodeProps) {
  const age = person.birthDate ? differenceInYears(new Date(), new Date(person.birthDate)) : null;

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 hover:shadow-lg",
        isHead && "border-primary bg-primary/5",
        isSpouse && "border-secondary bg-secondary/5",
        isChild && "border-muted bg-card",
        isParent && "border-muted-foreground/30 bg-muted/30"
      )}
    >
      <Avatar className="h-16 w-16">
        <AvatarFallback
          className={cn(
            "text-lg",
            isHead && "bg-primary text-primary-foreground",
            isSpouse && "bg-secondary text-secondary-foreground",
            (!isHead && !isSpouse) && "bg-muted text-muted-foreground"
          )}
        >
          {person.firstName[0]}{person.lastName[0]}
        </AvatarFallback>
      </Avatar>
      <div className="text-center">
        <p className="font-medium">{person.firstName}</p>
        <p className="text-sm text-muted-foreground">{person.lastName}</p>
      </div>
      <div className="flex flex-wrap gap-1 justify-center">
        {age !== null && (
          <Badge variant="outline" className="text-xs">
            {age} yrs
          </Badge>
        )}
        <Badge
          variant={person.gender === "male" ? "default" : "secondary"}
          className="text-xs capitalize"
        >
          {person.gender}
        </Badge>
      </div>
      <Badge variant="outline" className="text-xs capitalize">
        {person.maritalStatus}
      </Badge>
    </div>
  );
}

export default function FamilyTree() {
  const [searchParams] = useSearchParams();
  const householdFromQuery = searchParams.get("household");
  const { data: householdsData } = useQuery({
    queryKey: ["households"],
    queryFn: () => householdsAPI.getAll({ limit: 1000 }),
  });

  const households = householdsData?.data ?? EMPTY_LIST;
  const initialHouseholdId = householdFromQuery || households[0]?.id;
  const [selectedHouseholdId, setSelectedHouseholdId] = useState(initialHouseholdId);

  useEffect(() => {
    if (selectedHouseholdId) return;
    if (householdFromQuery) {
      setSelectedHouseholdId(householdFromQuery);
      return;
    }
    const firstHouseholdId = households[0]?.id;
    if (firstHouseholdId) setSelectedHouseholdId(firstHouseholdId);
  }, [selectedHouseholdId, householdFromQuery, households]);

  const { data: familyTreeData } = useQuery({
    queryKey: ["familyTree", selectedHouseholdId],
    queryFn: () => householdsAPI.getFamilyTree(selectedHouseholdId || ""),
    enabled: !!selectedHouseholdId,
  });

  const selectedHousehold = familyTreeData?.data?.household;
  const members = familyTreeData?.data?.members || [];

  const headOfHouse = members.find((m) => m.role === "head");
  const spouse = members.find((m) => m.role === "spouse");
  const children = members.filter((m) => m.role === "child");
  const parents = members.filter((m) => m.role === "parent");

  return (
    <SectionShell
      tone="family"
      title="Family Tree"
      description="Visualize family relationships and connections"
      action={
        <Select value={selectedHouseholdId} onValueChange={setSelectedHouseholdId}>
          <SelectTrigger className="w-full sm:w-[250px]">
            <SelectValue placeholder="Select a household" />
          </SelectTrigger>
          <SelectContent>
            {households.map((household) => (
              <SelectItem key={household.id} value={household.id}>
                {household.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >

      {households.length === 0 && (
        <EmptyState
          title="No families yet"
          description="Family trees appear once households are added on the Households or Marriage page."
          actionLabel="Go to Households"
          actionTo="/admin/households"
        />
      )}
      {selectedHousehold && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              {selectedHousehold.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center gap-8 py-8">
              {parents.length > 0 && (
                <>
                  <div className="flex flex-wrap justify-center gap-6">
                    {parents.map((parent: Person) => (
                      <FamilyMemberNode key={parent.id} person={parent} isParent />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="h-8 w-px bg-border" />
                    <ChevronDown className="h-4 w-4" />
                    <div className="h-8 w-px bg-border" />
                  </div>
                </>
              )}

              <div className="flex flex-col items-center gap-6 sm:flex-row">
                {headOfHouse && (
                  <FamilyMemberNode person={headOfHouse} isHead />
                )}
                {headOfHouse && spouse && (
                  <div className="flex flex-col items-center gap-1">
                    <Heart className="h-6 w-6 text-destructive fill-destructive" />
                    <span className="text-xs text-muted-foreground">Married</span>
                  </div>
                )}
                {spouse && (
                  <FamilyMemberNode person={spouse} isSpouse />
                )}
              </div>

              {children.length > 0 && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <div className="h-8 w-px bg-border" />
                  <Baby className="h-4 w-4" />
                  <div className="h-8 w-px bg-border" />
                </div>
              )}

              {children.length > 0 && (
                <div className="flex flex-wrap justify-center gap-6">
                  {children
                    .sort((a, b) => (a.birthDate ? new Date(a.birthDate).getTime() : Infinity) - (b.birthDate ? new Date(b.birthDate).getTime() : Infinity))
                    .map((child: Person) => (
                      <FamilyMemberNode key={child.id} person={child} isChild />
                    ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-4 mt-8 pt-6 border-t">
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded border-2 border-primary bg-primary/10" />
                <span className="text-sm text-muted-foreground">Head of Household</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded border-2 border-secondary bg-secondary/10" />
                <span className="text-sm text-muted-foreground">Spouse</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded border-2 border-muted bg-card" />
                <span className="text-sm text-muted-foreground">Children</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded border-2 border-muted-foreground/30 bg-muted/30" />
                <span className="text-sm text-muted-foreground">Parents/Grandparents</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </SectionShell>
  );
}
