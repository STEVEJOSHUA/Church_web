import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, Plus, MoreHorizontal, Users, Edit, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { groupsAPI, Group } from "@/api/groups";
import { peopleAPI, Person, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { toast } from "sonner";
import { groupFormPayloadSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { SectionShell } from "@/components/section/SectionShell";
import { HoverExpand } from "@/components/section/HoverExpand";
import { EmptyState } from "@/components/QueryState";

const EMPTY_LIST: never[] = [];

export default function Groups() {
  const { canWrite } = useStaffAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const [detailGroupId, setDetailGroupId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "General",
    leaderId: "",
    trackAttendance: true,
    tags: "",
  });
  const [addMemberGroup, setAddMemberGroup] = useState<Group | null>(null);
  const [pickPersonId, setPickPersonId] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [addMemberFieldError, setAddMemberFieldError] = useState("");
  const queryClient = useQueryClient();

  const { data: groupsData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsAPI.getAll({ limit: 1000 }),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const { data: detailGroupData } = useQuery({
    queryKey: ["groups", "detail", detailGroupId],
    queryFn: () => groupsAPI.getById(detailGroupId!),
    enabled: !!detailGroupId,
  });

  useEffect(() => {
    const h = searchParams.get("highlight");
    if (h) {
      setDetailGroupId(h);
      const next = new URLSearchParams(searchParams);
      next.delete("highlight");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const groups = groupsData?.data ?? EMPTY_LIST;
  const people = peopleData?.data || [];

  const deleteMutation = useMutation({
    mutationFn: (id: string) => groupsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      queryClient.invalidateQueries({ queryKey: ["people"] });
      toast.success("Group deleted");
    },
    onError: () => toast.error("Delete failed"),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const tags = form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const base = {
        name: form.name,
        description: form.description,
        category: form.category,
        leaderId: form.leaderId || undefined,
        trackAttendance: form.trackAttendance,
        tags,
      };
      if (formMode === "create") {
        return groupsAPI.create({ ...base, memberIds: [] });
      }
      if (!selectedGroup) throw new Error("No group");
      return groupsAPI.update(selectedGroup.id, base);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      toast.success(formMode === "create" ? "Group created" : "Group updated");
      setFieldErrors({});
      setFormOpen(false);
      setSelectedGroup(null);
    },
    onError: (e: Error) => toast.error(e.message || "Save failed"),
  });

  const submitGroupForm = () => {
    const tags = form.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const base = {
      name: form.name,
      description: form.description,
      category: form.category,
      leaderId: form.leaderId || undefined,
      trackAttendance: form.trackAttendance,
      tags,
    };
    const gv = validateWithFields(groupFormPayloadSchema, base);
    if (gv.ok === false) {
      setFieldErrors(gv.fieldErrors);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate();
  };

  const addMemberMutation = useMutation({
    mutationFn: async () => {
      if (!addMemberGroup || !pickPersonId) {
        throw new Error("Select a person");
      }
      await groupsAPI.addMember(addMemberGroup.id, pickPersonId);
      const person = people.find((p) => p.id === pickPersonId);
      if (person && !person.groups.includes(addMemberGroup.id)) {
        await peopleAPI.update(pickPersonId, { groups: [...person.groups, addMemberGroup.id] });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      queryClient.invalidateQueries({ queryKey: ["people"] });
      toast.success("Member added");
      setAddMemberFieldError("");
      setAddMemberGroup(null);
    },
    onError: () => toast.error("Failed to add member"),
  });

  const submitAddMember = () => {
    if (!pickPersonId) {
      setAddMemberFieldError("Select a person to add");
      return;
    }
    setAddMemberFieldError("");
    addMemberMutation.mutate();
  };

  const categories = useMemo(() => {
    return ["All", ...new Set(groups.map((g) => g.category))];
  }, [groups]);

  const getPeopleByGroup = (groupId: string) => {
    return people.filter((p: Person) => p.groups.includes(groupId));
  };

  const getPersonById = (id: string) => people.find((p: Person) => p.id === id);

  const filteredGroups = useMemo(() => {
    return groups.filter((group: Group) => {
      const matchesSearch =
        searchQuery === "" ||
        group.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        group.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === "All" || group.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [groups, searchQuery, categoryFilter]);

  const groupedByCategory = useMemo(() => {
    const grouped: Record<string, Group[]> = {};
    filteredGroups.forEach((group: Group) => {
      if (!grouped[group.category]) grouped[group.category] = [];
      grouped[group.category].push(group);
    });
    return grouped;
  }, [filteredGroups]);

  const openCreate = () => {
    setFormMode("create");
    setFieldErrors({});
    setForm({
      name: "",
      description: "",
      category: "General",
      leaderId: "",
      trackAttendance: true,
      tags: "",
    });
    setSelectedGroup(null);
    setFormOpen(true);
  };

  const openEdit = (g: Group) => {
    setFormMode("edit");
    setFieldErrors({});
    setSelectedGroup(g);
    setForm({
      name: g.name,
      description: g.description,
      category: g.category,
      leaderId: g.leaderId || "",
      trackAttendance: g.trackAttendance,
      tags: g.tags.join(", "),
    });
    setFormOpen(true);
  };

  return (
    <SectionShell
      tone="mosaic"
      title="Groups"
      description={`${groups.length} ministries and small groups. Open one to see its members.`}
      action={
        canWrite("groups") ? (
          <Button type="button" onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Create Group
          </Button>
        ) : undefined
      }
    >

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search groups..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {filteredGroups.length === 0 && (
        <EmptyState
          title={groups.length === 0 ? "No groups yet" : "No matching groups"}
          description={groups.length === 0 ? "Create ministries and small groups such as the choir, youth or prayer team." : "Try a different search or category."}
          actionLabel={groups.length === 0 ? "Create group" : undefined}
          onAction={openCreate}
        />
      )}

      {filteredGroups.length > 1 ? (
        <HoverExpand
          items={filteredGroups.slice(0, 5).map((group) => ({
            id: group.id,
            title: group.name,
            subtitle: `${group.memberCount} members · ${group.category}`,
            body: group.description,
            onOpen: () => setDetailGroupId(group.id),
          }))}
        />
      ) : null}

      {Object.entries(groupedByCategory).map(([category, categoryGroups]) => (
        <div key={category} className="space-y-4">
          <h2 className="text-xl font-semibold font-display flex items-center gap-2">
            {category}
            <Badge variant="secondary">{categoryGroups.length}</Badge>
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {categoryGroups.map((group: Group) => {
              const leader = group.leaderId ? getPersonById(group.leaderId) : null;
              const members = getPeopleByGroup(group.id);

              return (
                <Card
                  key={group.id}
                  className="group transition-all duration-200 hover:shadow-card-hover cursor-pointer"
                  onClick={() => setDetailGroupId(group.id)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                          <Users className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">{group.name}</CardTitle>
                          <Badge variant="outline" className="mt-1">
                            {group.memberCount} members
                          </Badge>
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="touch-menu-trigger h-8 w-8 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => {
                              setAddMemberGroup(group);
                              setPickPersonId(people[0]?.id || "");
                            }}
                          >
                            <UserPlus className="mr-2 h-4 w-4" />
                            Add Members
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEdit(group)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Group
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => deleteMutation.mutate(group.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground line-clamp-2">{group.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {group.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                    {leader && (
                      <div className="pt-2 border-t">
                        <p className="text-xs text-muted-foreground mb-1">Representative</p>
                        <p className="text-sm font-medium">
                          {leader.firstName} {leader.lastName}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}

      <Dialog open={!!detailGroupId} onOpenChange={(o) => !o && setDetailGroupId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Group</DialogTitle>
            <DialogDescription>Read-only details</DialogDescription>
          </DialogHeader>
          {detailGroupData?.data && (
            <div className="grid gap-2 text-sm">
              <p>
                <span className="text-muted-foreground">Name </span>
                {detailGroupData.data.name}
              </p>
              <p>
                <span className="text-muted-foreground">Category </span>
                {detailGroupData.data.category}
              </p>
              <p>
                <span className="text-muted-foreground">Description </span>
                {detailGroupData.data.description}
              </p>
              <p>
                <span className="text-muted-foreground">Members </span>
                {detailGroupData.data.memberCount}
              </p>
              <p>
                <span className="text-muted-foreground">Tags </span>
                {detailGroupData.data.tags.join(", ") || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Attendance </span>
                {detailGroupData.data.trackAttendance ? "Tracked" : "Not tracked"}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailGroupId(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) setFieldErrors({});
          setFormOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{formMode === "create" ? "Create Group" : "Edit Group"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label htmlFor="groups-name-1">Name</Label>
              <Input id="groups-name-1"
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "name"));
                }}
                className={cn(fieldErrors.name && "border-destructive")}
              />
              <FieldError message={fieldErrors.name} />
            </div>
            <div>
              <Label htmlFor="groups-description-2">Description</Label>
              <Input id="groups-description-2"
                value={form.description}
                onChange={(e) => {
                  setForm({ ...form, description: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "description"));
                }}
                className={cn(fieldErrors.description && "border-destructive")}
              />
              <FieldError message={fieldErrors.description} />
            </div>
            <div>
              <Label htmlFor="groups-category-3">Category</Label>
              <Input id="groups-category-3"
                value={form.category}
                onChange={(e) => {
                  setForm({ ...form, category: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "category"));
                }}
                className={cn(fieldErrors.category && "border-destructive")}
              />
              <FieldError message={fieldErrors.category} />
            </div>
            <div>
              <Label>Representative</Label>
              <Select
                value={form.leaderId || "none"}
                onValueChange={(v) => {
                  setForm({ ...form, leaderId: v === "none" ? "" : v });
                  setFieldErrors((p) => withoutFieldErrors(p, "leaderId"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.leaderId && "border-destructive")}>
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {people.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.firstName} {p.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.leaderId} />
            </div>
            <div>
              <Label htmlFor="groups-tags-comma-separated-4">Tags (comma-separated)</Label>
              <Input id="groups-tags-comma-separated-4" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="ta"
                checked={form.trackAttendance}
                onChange={(e) => setForm({ ...form, trackAttendance: e.target.checked })}
              />
              <Label htmlFor="ta">Track attendance</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitGroupForm} disabled={saveMutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!addMemberGroup}
        onOpenChange={(o) => {
          if (!o) {
            setAddMemberFieldError("");
            setAddMemberGroup(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Members — {addMemberGroup?.name}</DialogTitle>
            <DialogDescription>Add people or remove current members.</DialogDescription>
          </DialogHeader>
          {addMemberGroup && (
            <div className="space-y-2 max-h-48 overflow-y-auto rounded-md border p-2">
              <p className="text-xs font-medium text-muted-foreground">Current members</p>
              {getPeopleByGroup(addMemberGroup.id).length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">No members yet.</p>
              ) : (
                getPeopleByGroup(addMemberGroup.id).map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 text-sm border-b border-border/60 py-2 last:border-0">
                    <span>
                      {m.firstName} {m.lastName}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={async () => {
                        await groupsAPI.removeMember(addMemberGroup.id, m.id);
                        await peopleAPI.update(m.id, { groups: m.groups.filter((g) => g !== addMemberGroup.id) });
                        queryClient.invalidateQueries({ queryKey: ["groups"] });
                        queryClient.invalidateQueries({ queryKey: ["people"] });
                        toast.success("Removed from group");
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}
          <Label className="text-sm">Add person</Label>
          <Select
            value={pickPersonId}
            onValueChange={(v) => {
              setPickPersonId(v);
              setAddMemberFieldError("");
            }}
          >
            <SelectTrigger className={cn(addMemberFieldError && "border-destructive")}>
              <SelectValue placeholder="Person" />
            </SelectTrigger>
            <SelectContent>
              {people
                .filter((p) => addMemberGroup && !p.groups.includes(addMemberGroup.id))
                .map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.firstName} {p.lastName}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <FieldError message={addMemberFieldError} />
          <DialogFooter>
            <Button onClick={submitAddMember} disabled={addMemberMutation.isPending}>
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
