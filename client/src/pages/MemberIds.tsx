import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Download, IdCard, Search } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { DataTable, Column } from "@/components/ui/data-table";
import { SectionShell } from "@/components/section/SectionShell";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { peopleAPI, Person, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { householdsAPI } from "@/api/households";
import { groupsAPI } from "@/api/groups";
import { areasAPI } from "@/api/areas";
import { MISSING_DETAIL_TEXT, downloadPeopleUpdateSheet, householdLabels, memberNumber } from "@/utils/peopleImportTemplate";

export default function MemberIds() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);

  const peopleQuery = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });
  const householdsQuery = useQuery({ queryKey: ["households"], queryFn: () => householdsAPI.getAll({ limit: 1000 }) });
  const groupsQuery = useQuery({ queryKey: ["groups"], queryFn: () => groupsAPI.getAll({ limit: 1000 }) });
  const areasQuery = useQuery({ queryKey: ["areas"], queryFn: () => areasAPI.getAll() });

  const people = useMemo(() => peopleQuery.data?.data ?? [], [peopleQuery.data]);
  const households = useMemo(
    () => ((householdsQuery.data?.data ?? []) as { id: string; name: string }[]).map((h) => ({ id: h.id, name: h.name })),
    [householdsQuery.data],
  );
  const familyName = useMemo(() => householdLabels(households), [households]);
  const withoutId = people.filter((p) => !p.memberId).length;
  const missingCount = people.filter((p) => p.missingDetails?.length).length;
  const waitingFamilies = new Set(people.filter((p) => p.missingDetails?.includes("family")).map((p) => p.familyLabel)).size;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...people]
      .filter((p) => !onlyMissing || p.missingDetails?.length)
      .filter((p) => {
        if (!q) return true;
        const family = p.householdId ? familyName.get(p.householdId) || "" : p.familyLabel || "";
        return [p.memberId || "", `${p.firstName} ${p.lastName}`, p.mobilePhone || "", p.phone || "", family].some((v) => v.toLowerCase().includes(q));
      })
      .sort((a, b) => memberNumber(a.memberId) - memberNumber(b.memberId) || a.firstName.localeCompare(b.firstName));
  }, [people, search, onlyMissing, familyName]);

  const assign = useMutation({
    mutationFn: () => peopleAPI.assignMemberIds(),
    onSuccess: (res) => {
      toast.success(res.message);
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (err: Error) => toast.error(err.message || "Could not give member IDs"),
  });

  const download = () => {
    downloadPeopleUpdateSheet(
      people,
      households,
      ((areasQuery.data?.data ?? []) as { id: string; name: string }[]).map((a) => ({ id: a.id, name: a.name })),
      ((groupsQuery.data?.data ?? []) as { id: string; name: string }[]).map((g) => ({ id: g.id, name: g.name })),
    );
  };

  const columns: Column<Person>[] = [
    {
      key: "memberId",
      header: "Member ID",
      cell: (p) => <span className="font-mono text-sm font-medium">{p.memberId || "—"}</span>,
      className: "w-28",
    },
    {
      key: "name",
      header: "Name",
      cell: (p) => <span className="font-medium">{`${p.firstName} ${p.lastName}`.trim()}</span>,
    },
    {
      key: "family",
      header: "Family",
      cell: (p) =>
        p.householdId ? (
          <span className="text-sm">{familyName.get(p.householdId) || "—"}</span>
        ) : p.familyLabel ? (
          <span className="text-sm text-muted-foreground">Waiting: {p.familyLabel}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "mobile",
      header: "Mobile",
      cell: (p) => <span className="text-sm text-muted-foreground">{p.mobilePhone || p.phone || "—"}</span>,
    },
    {
      key: "missing",
      header: "Details missing",
      cell: (p) =>
        p.missingDetails?.length ? (
          <div className="flex flex-wrap gap-1">
            {p.missingDetails.map((m) => (
              <Badge key={m} variant="outline" className="border-amber-500/50 text-xs font-normal">
                {MISSING_DETAIL_TEXT[m] || m}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <SectionShell
      tone="directory"
      title="Member IDs"
      description="Every person gets a member ID from the portal. An ID is never changed and never given to anyone else, even after someone is removed, so nobody is ever entered twice."
      action={
        <Button type="button" variant="outline" onClick={download} disabled={!people.length}>
          <Download className="mr-2 h-4 w-4" />
          Download for updating
        </Button>
      }
    >
      <div className="directory-ledger">
        <div>
          <p className="font-display text-2xl">{people.length - withoutId}</p>
          <p className="text-xs text-muted-foreground">People with an ID</p>
        </div>
        <div>
          <p className="font-display text-2xl">{missingCount}</p>
          <p className="text-xs text-muted-foreground">
            <Link to="/admin/people?details=missing" className="underline-offset-2 hover:underline">
              Details missing
            </Link>
          </p>
        </div>
        <div>
          <p className="font-display text-2xl">{waitingFamilies}</p>
          <p className="text-xs text-muted-foreground">Families waiting for roles</p>
        </div>
      </div>

      {withoutId > 0 && (
        <Card className="border-amber-500/40">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              {withoutId === 1 ? "1 person was" : `${withoutId} people were`} added before member IDs existed and {withoutId === 1 ? "has" : "have"} no ID yet.
            </p>
            <Button type="button" onClick={() => assign.mutate()} disabled={assign.isPending}>
              <IdCard className="mr-2 h-4 w-4" />
              {assign.isPending ? "Giving IDs…" : `Give ${withoutId === 1 ? "1 person an ID" : `${withoutId} people IDs`}`}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="space-y-3">
          <div>
            <CardTitle>All members</CardTitle>
            <CardDescription>
              To fill in many details at once (roles, birth dates…), use Download for updating, fill the empty cells, and import the file on the People page. The member ID tells the
              portal who is who: never change it, and leave it empty for new people.
            </CardDescription>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, mobile or family"
                aria-label="Search members"
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="only-missing" checked={onlyMissing} onCheckedChange={(v) => setOnlyMissing(v === true)} />
              <Label htmlFor="only-missing" className="text-sm font-normal">
                Only people with details missing
              </Label>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <QueryState
            isLoading={peopleQuery.isLoading}
            isError={peopleQuery.isError}
            onRetry={() => peopleQuery.refetch()}
            skeleton={<CardListSkeleton count={4} />}
            isEmpty={!peopleQuery.isLoading && rows.length === 0}
            emptyTitle={search || onlyMissing ? "No matching members" : "No members yet"}
          >
            <p className="mb-2 text-xs text-muted-foreground" aria-live="polite">
              Showing {rows.length} of {people.length}
            </p>
            <DataTable columns={columns} data={rows} />
          </QueryState>
        </CardContent>
      </Card>
    </SectionShell>
  );
}
