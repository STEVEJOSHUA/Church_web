import { useState, useMemo, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  Download,
  Upload,
  FileSpreadsheet,
  MoreHorizontal,
  Mail,
  Phone,
  Edit,
  Trash2,
  UserPlus,
  Users,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import { DataTable, Column } from "@/components/ui/data-table";
import { peopleAPI, Person } from "@/api/people";
import { usersAPI } from "@/api/users";
import { householdsAPI } from "@/api/households";
import { groupsAPI } from "@/api/groups";
import { dashboardAPI } from "@/api/dashboard";
import { toast } from "sonner";
import {
  downloadPeopleBulkImportTemplate,
  PEOPLE_IMPORT_COLUMNS,
  PEOPLE_EXPORT_COLUMNS,
} from "@/utils/peopleImportTemplate";
import { istCalendarDateString } from "@/utils/dateIst";
import {
  validateWithFields,
  withoutFieldErrors,
  personPayloadSchema,
  portalPasswordSchema,
  adminUserCreateSchema,
} from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";

type PeopleForm = {
  firstName: string;
  lastName: string;
  email: string;
  portalPassword: string;
  phone: string;
  mobilePhone: string;
  birthDate: string;
  gender: Person["gender"];
  maritalStatus: Person["maritalStatus"];
  householdId: string;
  role: Person["role"];
  groups: string[];
  street: string;
  city: string;
  state: string;
  zip: string;
  joinDate: string;
  isActive: boolean;
};

const emptyForm = (): PeopleForm => ({
  firstName: "",
  lastName: "",
  email: "",
  portalPassword: "",
  phone: "",
  mobilePhone: "",
  birthDate: "1990-01-01",
  gender: "male",
  maritalStatus: "single",
  householdId: "",
  role: "head",
  groups: [],
  street: "",
  city: "",
  state: "",
  zip: "",
  joinDate: istCalendarDateString(),
  isActive: true,
});

export default function People() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [householdFilter, setHouseholdFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [genderFilter, setGenderFilter] = useState<string>("all");
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState<PeopleForm>(() => emptyForm());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [groupsDialogPerson, setGroupsDialogPerson] = useState<Person | null>(null);
  const [groupSelection, setGroupSelection] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) setSearchQuery(q);
  }, [searchParams]);

  const { data: peopleData } = useQuery({
    queryKey: ["people"],
    queryFn: () => peopleAPI.getAll({ limit: 1000 }),
  });

  const { data: householdsData } = useQuery({
    queryKey: ["households"],
    queryFn: () => householdsAPI.getAll({ limit: 1000 }),
  });

  const { data: groupsData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsAPI.getAll({ limit: 1000 }),
  });

  const { data: statsData } = useQuery({
    queryKey: ["adminDashboard"],
    queryFn: () => dashboardAPI.getAdminStats(),
  });

  const { data: usersListData } = useQuery({
    queryKey: ["users"],
    queryFn: () => usersAPI.getAll(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => peopleAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["people"] });
      toast.success("Person deleted successfully");
      setIsDeleteDialogOpen(false);
      setSelectedPerson(null);
    },
    onError: () => toast.error("Failed to delete person"),
  });

  const buildPersonPayload = () => ({
    firstName: form.firstName,
    lastName: form.lastName,
    email: form.email,
    phone: form.phone,
    mobilePhone: form.mobilePhone || undefined,
    birthDate: form.birthDate,
    gender: form.gender,
    maritalStatus: form.maritalStatus,
    householdId: form.householdId || undefined,
    role: form.role,
    groups: form.groups,
    address: {
      street: form.street,
      city: form.city,
      state: form.state,
      zip: form.zip,
    },
    joinDate: form.joinDate,
    isActive: form.isActive,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = buildPersonPayload();
      if (formMode === "create") {
        const res = await peopleAPI.create(payload);
        const pw = form.portalPassword?.trim();
        if (pw) {
          const em = form.email?.trim();
          if (!em) throw new Error("Email is required to create a member portal account");
          const userCheck = adminUserCreateSchema.safeParse({
            email: em,
            password: pw,
            admin: false,
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            personId: res.data.id,
            isActive: true,
          });
          if (!userCheck.success) {
            throw new Error(userCheck.error.errors[0]?.message || "Invalid portal account");
          }
          try {
            await usersAPI.create({
              email: em,
              password: pw,
              admin: false,
              firstName: form.firstName,
              lastName: form.lastName,
              personId: res.data.id,
              isActive: true,
            });
          } catch (e) {
            const msg = e instanceof Error ? e.message : "Request failed";
            throw new Error(`Person created, but portal account failed: ${msg}`);
          }
        }
        return res;
      }
      if (!selectedPerson) throw new Error("No person");
      const res = await peopleAPI.update(selectedPerson.id, payload);
      const em = form.email?.trim();
      const pw = form.portalPassword?.trim();
      const directoryEmailChanged =
        selectedPerson.email.trim().toLowerCase() !== (em || "").toLowerCase();
      const needsPortalUserLookup = !!pw || directoryEmailChanged;
      let allUsers: Awaited<ReturnType<typeof usersAPI.getAll>>["data"] = [];
      if (needsPortalUserLookup) {
        const usersRes = await usersAPI.getAll();
        allUsers = usersRes.data || [];
      }
      const linked = allUsers.find((u) => u.personId === selectedPerson.id);
      const emailChanged =
        !!linked &&
        !!em &&
        linked.email.trim().toLowerCase() !== em.toLowerCase();

      if (linked) {
        if (pw) {
          if (!em) throw new Error("Email is required to set or change the member portal password");
          const patch: Parameters<typeof usersAPI.update>[1] = { password: pw };
          if (emailChanged) patch.email = em;
          try {
            await usersAPI.update(linked.id, patch);
          } catch (e) {
            const msg = e instanceof Error ? e.message : "Request failed";
            throw new Error(`Person saved, but portal account update failed: ${msg}`);
          }
        } else if (emailChanged) {
          try {
            await usersAPI.update(linked.id, { email: em });
          } catch (e) {
            const msg = e instanceof Error ? e.message : "Request failed";
            throw new Error(`Person saved, but portal login email could not be updated: ${msg}`);
          }
        }
      } else if (pw) {
        if (!em) throw new Error("Email is required to create a member portal account");
        const userCheck = adminUserCreateSchema.safeParse({
          email: em,
          password: pw,
          admin: false,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          personId: selectedPerson.id,
          isActive: true,
        });
        if (!userCheck.success) {
          throw new Error(userCheck.error.errors[0]?.message || "Invalid portal account");
        }
        try {
          await usersAPI.create({
            email: em,
            password: pw,
            admin: false,
            firstName: form.firstName,
            lastName: form.lastName,
            personId: selectedPerson.id,
            isActive: true,
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Request failed";
          throw new Error(`Person saved, but portal account could not be created: ${msg}`);
        }
      }
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["people"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["adminDashboard"] });
      toast.success(formMode === "create" ? "Person created" : "Person updated");
      setFieldErrors({});
      setFormOpen(false);
      setSelectedPerson(null);
    },
    onError: (e: Error) => toast.error(e.message || "Save failed"),
  });

  const submitPersonForm = () => {
    const payload = buildPersonPayload();
    const pv = validateWithFields(personPayloadSchema, payload);
    if (pv.ok === false) {
      setFieldErrors(pv.fieldErrors);
      return;
    }
    if (form.portalPassword?.trim()) {
      const ps = portalPasswordSchema.safeParse(form.portalPassword.trim());
      if (!ps.success) {
        setFieldErrors({ portalPassword: ps.error.errors[0]?.message || "Invalid password" });
        return;
      }
    }
    setFieldErrors({});
    saveMutation.mutate();
  };

  const updateGroupsMutation = useMutation({
    mutationFn: async () => {
      if (!groupsDialogPerson) return;
      return peopleAPI.update(groupsDialogPerson.id, { groups: groupSelection });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["people"] });
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      toast.success("Groups updated");
      setGroupsDialogPerson(null);
    },
    onError: () => toast.error("Failed to update groups"),
  });

  const people = peopleData?.data || [];
  const households = householdsData?.data || [];
  const groups = groupsData?.data || [];

  const getHouseholdById = (id?: string) => {
    if (!id) return undefined;
    return households.find((h: { id: string }) => h.id === id);
  };

  const filteredPeople = useMemo(() => {
    return people.filter((person: Person) => {
      const matchesSearch =
        searchQuery === "" ||
        `${person.firstName} ${person.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        person.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        person.phone.includes(searchQuery);

      const matchesHousehold =
        householdFilter === "all" || person.householdId === householdFilter;

      const matchesGroup =
        groupFilter === "all" || person.groups.includes(groupFilter);

      const matchesGender =
        genderFilter === "all" || person.gender === genderFilter;

      return matchesSearch && matchesHousehold && matchesGroup && matchesGender;
    });
  }, [people, searchQuery, householdFilter, groupFilter, genderFilter]);

  const openCreate = () => {
    setFormMode("create");
    setFieldErrors({});
    setForm(emptyForm());
    setSelectedPerson(null);
    setFormOpen(true);
  };

  const openEdit = (p: Person) => {
    setFormMode("edit");
    setFieldErrors({});
    setSelectedPerson(p);
    setForm({
      firstName: p.firstName,
      lastName: p.lastName,
      email: p.email,
      portalPassword: "",
      phone: p.phone,
      mobilePhone: p.mobilePhone || "",
      birthDate: p.birthDate?.slice(0, 10) || "1990-01-01",
      gender: p.gender,
      maritalStatus: p.maritalStatus,
      householdId: p.householdId || "",
      role: p.role,
      groups: [...p.groups],
      street: p.address?.street || "",
      city: p.address?.city || "",
      state: p.address?.state || "",
      zip: p.address?.zip || "",
      joinDate: p.joinDate?.slice(0, 10) || istCalendarDateString(),
      isActive: p.isActive,
    });
    setFormOpen(true);
  };

  const exportCsv = () => {
    const headers = [...PEOPLE_EXPORT_COLUMNS];
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const rowFromPerson = (p: Person) =>
      headers.map((h) => {
        if (h === "street") return esc(p.address?.street ?? "");
        if (h === "city") return esc(p.address?.city ?? "");
        if (h === "state") return esc(p.address?.state ?? "");
        if (h === "zip") return esc(p.address?.zip ?? "");
        if (h === "birthDate" || h === "joinDate") {
          const v = (p as unknown as Record<string, string>)[h];
          return esc(v ? String(v).slice(0, 10) : "");
        }
        if (h === "notes") return esc(p.notes ?? "");
        return esc(String((p as unknown as Record<string, unknown>)[h] ?? ""));
      });
    const lines = [
      headers.join(","),
      ...people.map((p: Person) => rowFromPerson(p).join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "people.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const text = await f.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) {
      toast.error("CSV needs a header row and data rows");
      return;
    }
    const header = lines[0].split(",").map((h) => h.replace(/^"|"$/g, "").trim());
    let ok = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.replace(/^"|"$/g, "").trim());
      const row: Record<string, string> = {};
      header.forEach((h, idx) => {
        row[h] = cols[idx] || "";
      });
      const emailRaw = (row.email || "").trim();
      const importPayload = {
        firstName: row.firstName || "Unknown",
        lastName: row.lastName || "Unknown",
        email: emailRaw || `imported${i}@placeholder.local`,
        phone: row.phone || "0000000000",
        mobilePhone: row.mobilePhone || undefined,
        birthDate: row.birthDate || "1990-01-01",
        gender: (row.gender as "male" | "female") || "male",
        maritalStatus: (row.maritalStatus as Person["maritalStatus"]) || "single",
        householdId: row.householdId || undefined,
        role: (row.role as Person["role"]) || "head",
        groups: [] as string[],
        address: {
          street: row.street || "",
          city: row.city || "",
          state: row.state || "",
          zip: row.zip || "",
        },
        joinDate: row.joinDate || istCalendarDateString(),
        isActive: true,
        notes: row.notes || undefined,
      };
      const iv = validateWithFields(personPayloadSchema, importPayload);
      if (iv.ok === false) {
        const first = Object.values(iv.fieldErrors)[0] || "Invalid row";
        toast.error(`Row ${i + 1}: ${first}`);
        continue;
      }
      try {
        const res = await peopleAPI.create(importPayload);
        ok++;
        const pw = (row.password || "").trim();
        if (pw && emailRaw && !emailRaw.endsWith("@placeholder.local")) {
          if (pw.length < 8) {
            toast.error(`Row ${i + 1}: portal password must be at least 8 characters — account not created`);
          } else {
            try {
              await usersAPI.create({
                email: emailRaw,
                password: pw,
                admin: false,
                firstName: importPayload.firstName,
                lastName: importPayload.lastName,
                personId: res.data.id,
                isActive: true,
              });
            } catch {
              toast.error(`Row ${i + 1}: person imported, but portal account was not created`);
            }
          }
        } else if (pw && !emailRaw) {
          toast.error(`Row ${i + 1}: password set but email missing — skipped portal account`);
        }
      } catch {
        toast.error(`Row ${i + 1} failed`);
      }
    }
    queryClient.invalidateQueries({ queryKey: ["people"] });
    toast.success(`Imported ${ok} rows`);
  };

  const columns: Column<Person>[] = [
    {
      key: "name",
      header: "Name",
      cell: (person) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary/10 text-primary text-sm">
              {person.firstName[0]}
              {person.lastName[0]}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">
              {person.firstName} {person.lastName}
            </p>
            <p className="text-sm text-muted-foreground">{person.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "household",
      header: "Household",
      cell: (person: Person) => {
        const household = getHouseholdById(person.householdId);
        return <span className="text-sm">{household?.name || "—"}</span>;
      },
    },
    {
      key: "phone",
      header: "Phone",
      cell: (person) => (
        <span className="text-sm text-muted-foreground">{person.phone}</span>
      ),
    },
    {
      key: "groups",
      header: "Groups",
      cell: (person: Person) => (
        <div className="flex flex-wrap gap-1">
          {person.groups.slice(0, 2).map((groupId) => {
            const group = groups.find((g: { id: string }) => g.id === groupId);
            return (
              <Badge key={groupId} variant="secondary" className="text-xs">
                {group?.name || groupId}
              </Badge>
            );
          })}
          {person.groups.length > 2 && (
            <Badge variant="outline" className="text-xs">
              +{person.groups.length - 2}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (person: Person) => (
        <Badge variant={person.maritalStatus === "married" ? "default" : "secondary"}>
          {person.maritalStatus}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (person: Person) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => openEdit(person)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit Person
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`mailto:${person.email}`}>
                <Mail className="mr-2 h-4 w-4" />
                Send Email
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`tel:${person.phone}`}>
                <Phone className="mr-2 h-4 w-4" />
                Call
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setGroupsDialogPerson(person);
                setGroupSelection([...person.groups]);
              }}
            >
              <Users className="mr-2 h-4 w-4" />
              Manage Groups
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => {
                setSelectedPerson(person);
                setIsDeleteDialogOpen(true);
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      className: "w-12",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">People</h1>
          <p className="text-muted-foreground">Manage all {people.length} church members</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={onImportFile} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" type="button">
                <ChevronDown className="mr-2 h-4 w-4" />
                Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Import &amp; export</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => downloadPeopleBulkImportTemplate()}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Bulk import template
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => fileRef.current?.click()}>
                <Upload className="mr-2 h-4 w-4" />
                Bulk import (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportCsv}>
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Add person
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{people.length}</p>
                <p className="text-sm text-muted-foreground">Total Members</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-info/10">
                <UserPlus className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-2xl font-bold">{statsData?.data?.newMembersThisMonth ?? 0}</p>
                <p className="text-sm text-muted-foreground">New (30 days)</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10">
                <Users className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {people.filter((p) => p.maritalStatus === "married").length}
                </p>
                <p className="text-sm text-muted-foreground">Married</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary/20">
                <Users className="h-5 w-5 text-secondary" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {people.filter((p) => p.maritalStatus === "single").length}
                </p>
                <p className="text-sm text-muted-foreground">Single</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or phone..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  const v = e.target.value.trim();
                  if (v) setSearchParams({ q: v });
                  else setSearchParams({});
                }}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={householdFilter} onValueChange={setHouseholdFilter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Household" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Households</SelectItem>
                  {households.map((household) => (
                    <SelectItem key={household.id} value={household.id}>
                      {household.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={groupFilter} onValueChange={setGroupFilter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Groups</SelectItem>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={genderFilter} onValueChange={setGenderFilter}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue placeholder="Gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Showing {filteredPeople.length} of {people.length} people
        </span>
      </div>

      <DataTable
        columns={columns}
        data={filteredPeople}
        emptyMessage="No people found matching your filters"
      />

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) setFieldErrors({});
          setFormOpen(open);
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{formMode === "create" ? "Add Person" : "Edit Person"}</DialogTitle>
            <DialogDescription>Required fields for directory</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>First name</Label>
                <Input
                  value={form.firstName}
                  onChange={(e) => {
                    setForm({ ...form, firstName: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "firstName"));
                  }}
                  className={cn(fieldErrors.firstName && "border-destructive")}
                />
                <FieldError message={fieldErrors.firstName} />
              </div>
              <div>
                <Label>Last name</Label>
                <Input
                  value={form.lastName}
                  onChange={(e) => {
                    setForm({ ...form, lastName: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "lastName"));
                  }}
                  className={cn(fieldErrors.lastName && "border-destructive")}
                />
                <FieldError message={fieldErrors.lastName} />
              </div>
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "email"));
                }}
                className={cn(fieldErrors.email && "border-destructive")}
              />
              <FieldError message={fieldErrors.email} />
            </div>
            <div>
              <Label>Member portal password (optional)</Label>
              <Input
                type="password"
                autoComplete="new-password"
                placeholder={
                  formMode === "create"
                    ? "Creates login with the email above"
                    : "New password, or leave blank to keep current"
                }
                value={form.portalPassword}
                onChange={(e) => {
                  setForm({ ...form, portalPassword: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "portalPassword"));
                }}
                className={cn(fieldErrors.portalPassword && "border-destructive")}
              />
              <FieldError message={fieldErrors.portalPassword} />
              {formMode === "create" ? (
                <p className="text-xs text-muted-foreground mt-1">
                  Leave blank if this person should not sign in to the member portal.
                </p>
              ) : (
                <div className="text-xs text-muted-foreground mt-1 space-y-1">
                  {selectedPerson &&
                    (() => {
                      const linked = (usersListData?.data || []).find(
                        (u) => u.personId === selectedPerson.id
                      );
                      if (linked) {
                        return (
                          <>
                            <p>
                              Portal login: <span className="text-foreground">{linked.email}</span>
                              {!linked.isActive && " (inactive)"}
                            </p>
                            <p>Leave blank to keep the current password. Enter a new password (8+ characters) to change it.</p>
                          </>
                        );
                      }
                      return (
                        <>
                          <p>No portal account is linked yet. Enter a password (8+ characters) to create one with the email above.</p>
                          <p>Leave blank to skip.</p>
                        </>
                      );
                    })()}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => {
                    setForm({ ...form, phone: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "phone"));
                  }}
                  className={cn(fieldErrors.phone && "border-destructive")}
                />
                <FieldError message={fieldErrors.phone} />
              </div>
              <div>
                <Label>Mobile</Label>
                <Input
                  value={form.mobilePhone}
                  onChange={(e) => {
                    setForm({ ...form, mobilePhone: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "mobilePhone"));
                  }}
                  className={cn(fieldErrors.mobilePhone && "border-destructive")}
                />
                <FieldError message={fieldErrors.mobilePhone} />
              </div>
            </div>
            <div>
              <Label>Birth date</Label>
              <Input
                type="date"
                value={form.birthDate}
                onChange={(e) => {
                  setForm({ ...form, birthDate: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "birthDate"));
                }}
                className={cn(fieldErrors.birthDate && "border-destructive")}
              />
              <FieldError message={fieldErrors.birthDate} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Gender</Label>
                <Select
                  value={form.gender}
                  onValueChange={(v: "male" | "female") => {
                    setForm({ ...form, gender: v });
                    setFieldErrors((p) => withoutFieldErrors(p, "gender"));
                  }}
                >
                  <SelectTrigger className={cn(fieldErrors.gender && "border-destructive")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError message={fieldErrors.gender} />
              </div>
              <div>
                <Label>Marital</Label>
                <Select
                  value={form.maritalStatus}
                  onValueChange={(v: Person["maritalStatus"]) => {
                    setForm({ ...form, maritalStatus: v });
                    setFieldErrors((p) => withoutFieldErrors(p, "maritalStatus"));
                  }}
                >
                  <SelectTrigger className={cn(fieldErrors.maritalStatus && "border-destructive")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single">Single</SelectItem>
                    <SelectItem value="married">Married</SelectItem>
                    <SelectItem value="widowed">Widowed</SelectItem>
                    <SelectItem value="divorced">Divorced</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError message={fieldErrors.maritalStatus} />
              </div>
            </div>
            <div>
              <Label>Household</Label>
              <Select
                value={form.householdId || "none"}
                onValueChange={(v) => {
                  setForm({ ...form, householdId: v === "none" ? "" : v });
                  setFieldErrors((p) => withoutFieldErrors(p, "householdId"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.householdId && "border-destructive")}>
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {households.map((h) => (
                    <SelectItem key={h.id} value={h.id}>
                      {h.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.householdId} />
            </div>
            <div>
              <Label>Role in household</Label>
              <Select
                value={form.role}
                onValueChange={(v: Person["role"]) => {
                  setForm({ ...form, role: v });
                  setFieldErrors((p) => withoutFieldErrors(p, "role"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.role && "border-destructive")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="head">Head</SelectItem>
                  <SelectItem value="spouse">Spouse</SelectItem>
                  <SelectItem value="child">Child</SelectItem>
                  <SelectItem value="parent">Parent</SelectItem>
                  <SelectItem value="relative">Relative</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.role} />
            </div>
            <div>
              <Label>Street</Label>
              <Input
                value={form.street}
                onChange={(e) => {
                  setForm({ ...form, street: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "address.street"));
                }}
                className={cn(fieldErrors["address.street"] && "border-destructive")}
              />
              <FieldError message={fieldErrors["address.street"]} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => {
                    setForm({ ...form, city: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "address.city"));
                  }}
                  className={cn(fieldErrors["address.city"] && "border-destructive")}
                />
                <FieldError message={fieldErrors["address.city"]} />
              </div>
              <div>
                <Label>State</Label>
                <Input
                  value={form.state}
                  onChange={(e) => {
                    setForm({ ...form, state: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "address.state"));
                  }}
                  className={cn(fieldErrors["address.state"] && "border-destructive")}
                />
                <FieldError message={fieldErrors["address.state"]} />
              </div>
              <div>
                <Label>ZIP</Label>
                <Input
                  value={form.zip}
                  onChange={(e) => {
                    setForm({ ...form, zip: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "address.zip"));
                  }}
                  className={cn(fieldErrors["address.zip"] && "border-destructive")}
                />
                <FieldError message={fieldErrors["address.zip"]} />
              </div>
            </div>
            <div>
              <Label>Join date</Label>
              <Input
                type="date"
                value={form.joinDate}
                onChange={(e) => {
                  setForm({ ...form, joinDate: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "joinDate"));
                }}
                className={cn(fieldErrors.joinDate && "border-destructive")}
              />
              <FieldError message={fieldErrors.joinDate} />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="active"
                checked={form.isActive}
                onCheckedChange={(c) => setForm({ ...form, isActive: c === true })}
              />
              <Label htmlFor="active">Active member</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitPersonForm} disabled={saveMutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!groupsDialogPerson} onOpenChange={(o) => !o && setGroupsDialogPerson(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Groups for {groupsDialogPerson?.firstName}</DialogTitle>
            <DialogDescription>Select ministry groups</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {groups.map((g) => (
              <div key={g.id} className="flex items-center gap-2">
                <Checkbox
                  checked={groupSelection.includes(g.id)}
                  onCheckedChange={(c) => {
                    if (c === true) setGroupSelection([...groupSelection, g.id]);
                    else setGroupSelection(groupSelection.filter((x) => x !== g.id));
                  }}
                />
                <span className="text-sm">{g.name}</span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGroupsDialogPerson(null)}>
              Cancel
            </Button>
            <Button onClick={() => updateGroupsMutation.mutate()} disabled={updateGroupsMutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Person</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {selectedPerson?.firstName} {selectedPerson?.lastName}? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedPerson) deleteMutation.mutate(selectedPerson.id);
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
