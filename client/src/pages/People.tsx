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
  Users,
  ChevronDown,
  Filter,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { DataTable, Column } from "@/components/ui/data-table";
import { peopleAPI, Person, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { usersAPI } from "@/api/users";
import { householdsAPI } from "@/api/households";
import { groupsAPI } from "@/api/groups";
import { areasAPI } from "@/api/areas";
import { uploadFile } from "@/api/uploads";
import { dashboardAPI } from "@/api/dashboard";
import { toast } from "sonner";
import {
  downloadPeopleBulkImportTemplate,
  MISSING_DETAIL_TEXT,
  PEOPLE_EXPORT_COLUMNS,
} from "@/utils/peopleImportTemplate";
import { formatIst, istCalendarDateString } from "@/utils/dateIst";
import {
  validateWithFields,
  withoutFieldErrors,
  personPayloadSchema,
} from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { digitsOnly } from "@/utils/permissions";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { QueryState } from "@/components/QueryState";
import { TableSkeleton } from "@/components/PageSkeletons";
import { LiquidMetalButton } from "@/components/effects/liquid-metal";
import { SectionShell } from "@/components/section/SectionShell";
import { PeopleImportDialog } from "@/components/PeopleImportDialog";

/** Digits typed into a phone search, without a +91 / 0 prefix, so "+91 98410 12345" finds 9841012345. */
function phoneDigitsQuery(value: string) {
  const d = digitsOnly(value || "");
  if (d.length > 10 && d.startsWith("91")) return d.slice(2);
  if (d.length === 11 && d.startsWith("0")) return d.slice(1);
  return d;
}

const MONTH_FILTER_OPTIONS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

type PeopleForm = {
  firstName: string;
  lastName: string;
  email: string;
  portalAccess: boolean;
  phone: string;
  mobilePhone: string;
  birthDate: string;
  weddingDate: string;
  gender: Person["gender"];
  maritalStatus: Person["maritalStatus"];
  householdId: string;
  role: Person["role"];
  groups: string[];
  areaId: string;
  avatar: string;
  baptismCertificate: string;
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
  portalAccess: false,
  phone: "",
  mobilePhone: "",
  birthDate: "1990-01-01",
  weddingDate: "",
  gender: "male",
  maritalStatus: "single",
  householdId: "",
  role: "head",
  groups: [],
  areaId: "",
  avatar: "",
  baptismCertificate: "",
  street: "",
  city: "",
  state: "",
  zip: "",
  joinDate: istCalendarDateString(),
  isActive: true,
});

function ColumnFilterPopover({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (value: string) => {
    if (selected.includes(value)) onChange(selected.filter((x) => x !== value));
    else onChange([...selected, value]);
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" type="button" className="gap-1 h-9">
          <Filter className="h-3.5 w-3.5" />
          {label}
          {selected.length > 0 ? (
            <Badge variant="secondary" className="ml-1 px-1.5 py-0">
              {selected.length}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2" align="start">
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              className="flex w-full items-center gap-2 cursor-pointer rounded-sm px-1 py-0.5 text-left hover:bg-muted/60"
              onClick={() => toggle(o.value)}
            >
              <Checkbox checked={selected.includes(o.value)} />
              <span className="text-sm">{o.label}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function People() {
  const { canWrite, canRead, isAdmin } = useStaffAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [phoneFilter, setPhoneFilter] = useState("");
  const [columnFilters, setColumnFilters] = useState({
    household: [] as string[],
    group: [] as string[],
    gender: [] as string[],
    maritalStatus: [] as string[],
    role: [] as string[],
    active: [] as string[],
    area: [] as string[],
    birthMonth: [] as string[],
    weddingMonth: [] as string[],
    details: (searchParams.get("details") === "missing" ? ["any"] : []) as string[],
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCertificate, setUploadingCertificate] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const [detailPersonId, setDetailPersonId] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState<PeopleForm>(() => emptyForm());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [groupsDialogPerson, setGroupsDialogPerson] = useState<Person | null>(null);
  const [groupSelection, setGroupSelection] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) setSearchQuery(q);
  }, [searchParams]);

  useEffect(() => {
    const h = searchParams.get("highlight");
    if (h) {
      setDetailPersonId(h);
      const next = new URLSearchParams(searchParams);
      next.delete("highlight");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const peopleQuery = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });
  const peopleData = peopleQuery.data;

  const { data: detailPersonData } = useQuery({
    queryKey: ["people", "detail", detailPersonId],
    queryFn: () => peopleAPI.getById(detailPersonId || ""),
    enabled: !!detailPersonId,
  });

  const { data: householdsData } = useQuery({
    queryKey: ["households"],
    queryFn: () => householdsAPI.getAll({ limit: 1000 }),
  });

  const { data: groupsData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsAPI.getAll({ limit: 1000 }),
  });

  const { data: areasData } = useQuery({
    queryKey: ["areas"],
    queryFn: () => areasAPI.getAll(),
  });

  const { data: statsData } = useQuery({
    queryKey: ["adminDashboard"],
    queryFn: () => dashboardAPI.getAdminStats(),
    enabled: canRead("dashboard"),
  });

  const { data: usersListData } = useQuery({
    queryKey: ["users"],
    queryFn: () => usersAPI.getAll(),
    enabled: isAdmin,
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
    birthDate: form.birthDate || undefined,
    weddingDate:
      form.maritalStatus === "married" && form.weddingDate ? form.weddingDate : undefined,
    gender: form.gender,
    maritalStatus: form.maritalStatus,
    householdId: form.householdId || undefined,
    role: form.role,
    groups: form.groups,
    areaId: form.areaId || undefined,
    avatar: form.avatar || undefined,
    baptismCertificate: form.baptismCertificate || undefined,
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
        return peopleAPI.create({ ...payload, portalAccess: form.portalAccess });
      }
      if (!selectedPerson) throw new Error("No person selected");
      const res = await peopleAPI.update(selectedPerson.id, payload);
      const mobileChanged =
        digitsOnly(selectedPerson.mobilePhone || selectedPerson.phone || "") !==
        digitsOnly(form.mobilePhone || form.phone || "");
      const hasAccount = (usersListData?.data || []).some((u) => u.personId === selectedPerson.id);
      if ((form.portalAccess && !hasAccount) || (hasAccount && mobileChanged)) {
        try {
          await peopleAPI.savePortalAccount(selectedPerson.id);
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Request failed";
          throw new Error(`Details saved, but the login account was not updated: ${msg}`);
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
      // A detail that was never known (bulk import) may stay empty when editing something else.
      const original = formMode === "edit" ? selectedPerson : null;
      const allowed = new Set<string>();
      if (original && !original.birthDate && !form.birthDate) allowed.add("birthDate");
      if (original && !original.lastName && !form.lastName.trim()) allowed.add("lastName");
      if (original && !original.weddingDate && !form.weddingDate && form.maritalStatus === "married") allowed.add("weddingDate");
      const remaining = Object.fromEntries(Object.entries(pv.fieldErrors).filter(([k]) => !allowed.has(k)));
      if (Object.keys(remaining).length) {
        setFieldErrors(remaining);
        return;
      }
    }
    if (form.portalAccess && digitsOnly(form.mobilePhone || form.phone || "").length < 10) {
      setFieldErrors({ portalAccess: "Add a 10-digit mobile number so this person can receive sign-in codes" });
      return;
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

  const people = useMemo(() => {
    const rows = peopleData?.data || [];
    const seen = new Set<string>();
    return rows.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }, [peopleData]);
  const households = householdsData?.data || [];
  const groups = groupsData?.data || [];
  const areas = areasData?.data || [];

  const getAreaById = (id?: string) => {
    if (!id) return undefined;
    return areas.find((a) => a.id === id);
  };

  const monthFromDate = (d?: string) => (d ? String(d).slice(5, 7) : "");

  const getHouseholdById = (id?: string) => {
    if (!id) return undefined;
    return households.find((h: { id: string }) => h.id === id);
  };

  const filteredPeople = useMemo(() => {
    const rows = people;
    const text = searchQuery.trim().toLowerCase().replace(/\s+/g, " ");
    const textDigits = phoneDigitsQuery(searchQuery);
    const phoneQ = phoneDigitsQuery(phoneFilter);
    return rows.filter((person: Person) => {
      const email = (person.email || "").toLowerCase();
      const phones = [person.mobilePhone, person.phone].map((n) => digitsOnly(n || "")).filter(Boolean);
      const name = `${person.firstName} ${person.lastName}`.toLowerCase().replace(/\s+/g, " ");
      const groupsForPerson = Array.isArray(person.groups) ? person.groups : [];
      const matchesSearch =
        !text ||
        name.includes(text) ||
        `${person.lastName} ${person.firstName}`.toLowerCase().includes(text) ||
        (person.memberId || "").toLowerCase().includes(text) ||
        email.includes(text) ||
        (textDigits.length >= 3 && phones.some((n) => n.includes(textDigits)));
      const c = columnFilters;
      const hid = person.householdId ? String(person.householdId) : "";
      const matchesHousehold =
        c.household.length === 0 ||
        (c.household.includes("__none__") && !hid) ||
        (!!hid && c.household.includes(hid));
      const matchesGroup =
        c.group.length === 0 || groupsForPerson.some((g) => c.group.includes(g));
      const matchesGender = c.gender.length === 0 || c.gender.includes(person.gender);
      const matchesMs =
        c.maritalStatus.length === 0 || c.maritalStatus.includes(person.maritalStatus);
      const matchesRole = c.role.length === 0 || c.role.includes(person.role);
      const matchesActive =
        c.active.length === 0 ||
        c.active.length === 2 ||
        c.active.includes(String(person.isActive));
      const areaKey = person.areaId ? String(person.areaId) : "";
      const matchesArea =
        c.area.length === 0 ||
        (c.area.includes("__none__") && !areaKey) ||
        (!!areaKey && c.area.includes(areaKey));
      const birthM = monthFromDate(person.birthDate);
      const matchesBirthMonth =
        c.birthMonth.length === 0 || (birthM && c.birthMonth.includes(birthM));
      const weddingM = monthFromDate(person.weddingDate);
      const matchesWeddingMonth =
        c.weddingMonth.length === 0 || (weddingM && c.weddingMonth.includes(weddingM));
      const matchesPhone = !phoneQ || phones.some((n) => n.includes(phoneQ));
      const missing = person.missingDetails || [];
      const matchesDetails =
        c.details.length === 0 || (missing.length > 0 && (c.details.includes("any") || missing.some((m) => c.details.includes(m))));
      return (
        matchesSearch &&
        matchesHousehold &&
        matchesGroup &&
        matchesGender &&
        matchesMs &&
        matchesRole &&
        matchesActive &&
        matchesArea &&
        matchesBirthMonth &&
        matchesWeddingMonth &&
        matchesPhone &&
        matchesDetails
      );
    });
  }, [people, searchQuery, columnFilters, phoneFilter]);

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
      portalAccess: false,
      phone: p.phone,
      mobilePhone: p.mobilePhone || "",
      birthDate: p.birthDate?.slice(0, 10) || "",
      weddingDate: p.weddingDate?.slice(0, 10) || "",
      gender: p.gender,
      maritalStatus: p.maritalStatus,
      householdId: p.householdId || "",
      role: p.role,
      groups: [...p.groups],
      areaId: p.areaId || "",
      avatar: p.avatar || "",
      baptismCertificate: p.baptismCertificate || "",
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
        if (h === "birthDate" || h === "joinDate" || h === "weddingDate") {
          const v = (p as unknown as Record<string, string>)[h];
          return esc(v ? String(v).slice(0, 10) : "");
        }
        if (h === "areaId") return esc(p.areaId ?? "");
        if (h === "notes") return esc(p.notes ?? "");
        return esc(String((p as unknown as Record<string, unknown>)[h] ?? ""));
      });
    const lines = [
      headers.join(","),
      ...filteredPeople.map((p: Person) => rowFromPerson(p).join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "people.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) setImportFile(f);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadFile(f, "person_avatar");
      setForm((prev) => ({ ...prev, avatar: url }));
      toast.success("Photo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCertificateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUploadingCertificate(true);
    try {
      const url = await uploadFile(f, "baptism_certificate");
      setForm((prev) => ({ ...prev, baptismCertificate: url }));
      toast.success("Certificate uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingCertificate(false);
    }
  };

  const columns: Column<Person>[] = [
    {
      key: "name",
      header: "Name",
      cell: (person) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            {person.avatar ? <AvatarImage src={person.avatar} alt="" /> : null}
            <AvatarFallback className="bg-primary/10 text-primary text-sm">
              {person.firstName[0]}
              {person.lastName[0]}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">
              {person.firstName} {person.lastName}
            </p>
            <p className="text-sm text-muted-foreground">
              {[person.memberId, person.email].filter(Boolean).join(" · ")}
            </p>
            {person.missingDetails?.length ? (
              <Badge variant="outline" className="mt-1 border-amber-500/50 text-[11px] font-normal">
                Details missing
              </Badge>
            ) : null}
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
      key: "birthDate",
      header: "Birthday",
      cell: (person) => (
        <span className="text-sm">{person.birthDate ? formatIst(person.birthDate, "MMM d, yyyy") : "—"}</span>
      ),
    },
    {
      key: "weddingDate",
      header: "Wedding",
      cell: (person) => (
        <span className="text-sm">
          {person.weddingDate ? formatIst(person.weddingDate, "MMM d, yyyy") : "—"}
        </span>
      ),
    },
    {
      key: "area",
      header: "Area",
      cell: (person) => (
        <span className="text-sm">{getAreaById(person.areaId)?.name || "—"}</span>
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
      key: "marital",
      header: "Marital",
      cell: (person: Person) => (
        <Badge variant={person.maritalStatus === "married" ? "default" : "secondary"}>
          {person.maritalStatus}
        </Badge>
      ),
    },
    {
      key: "active",
      header: "Active",
      cell: (person: Person) => (
        <Badge variant={person.isActive ? "default" : "outline"}>
          {person.isActive ? "Yes" : "No"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (person: Person) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setDetailPersonId(person.id)}>
              <Info className="mr-2 h-4 w-4" />
              View details
            </DropdownMenuItem>
            {canWrite("people") && (
            <DropdownMenuItem onClick={() => openEdit(person)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit Person
            </DropdownMenuItem>
            )}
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
    <SectionShell
      tone="directory"
      title="People"
      description={`Search, filter and care for ${people.length} people in the church directory.`}
      action={
        canWrite("people") ? (
          <LiquidMetalButton type="button" size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Create person
          </LiquidMetalButton>
        ) : undefined
      }
    >
      <div className="flex gap-2 flex-wrap items-center justify-end">
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={onImportFile} data-testid="people-import-input" />
          <PeopleImportDialog file={importFile} onClose={() => setImportFile(null)} />
          {canWrite("people") && (
            <Button variant="outline" type="button" onClick={exportCsv}>
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          )}
          {canWrite("people") && (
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
                Bulk import (Excel)
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Add person
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          )}
        </div>

      <div className="directory-ledger">
        <div>
          <p className="font-display text-2xl">{people.length}</p>
          <p className="text-xs text-muted-foreground">Total members</p>
        </div>
        <div>
          <p className="font-display text-2xl">{statsData?.data?.newMembersThisMonth ?? 0}</p>
          <p className="text-xs text-muted-foreground">New in 30 days</p>
        </div>
        <div>
          <p className="font-display text-2xl">{people.filter((p) => p.maritalStatus === "married").length}</p>
          <p className="text-xs text-muted-foreground">Married</p>
        </div>
        <div>
          <p className="font-display text-2xl">{people.filter((p) => p.maritalStatus === "single").length}</p>
          <p className="text-xs text-muted-foreground">Single</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search people"
                  placeholder="Search by name, member ID, email or phone..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    const v = e.target.value.trim();
                    if (v) setSearchParams({ q: v });
                    else setSearchParams({});
                  }}
                  className="w-full pl-9"
                />
              </div>
              <Input
                aria-label="Filter by phone number"
                inputMode="tel"
                placeholder="Filter by phone number..."
                value={phoneFilter}
                onChange={(e) => setPhoneFilter(e.target.value)}
                className="h-11 w-full sm:h-10 sm:w-56"
              />
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <ColumnFilterPopover
                label="Details"
                options={[
                  { value: "any", label: "Any detail missing" },
                  { value: "birthDate", label: "Birth date missing" },
                  { value: "lastName", label: "Last name missing" },
                  { value: "weddingDate", label: "Wedding date missing" },
                  { value: "family", label: "Family waiting for roles" },
                ]}
                selected={columnFilters.details}
                onChange={(next) => setColumnFilters((p) => ({ ...p, details: next }))}
              />
              <ColumnFilterPopover
                label="Household"
                options={[
                  { value: "__none__", label: "No household" },
                  ...households.map((h: { id: string; name: string }) => ({
                    value: h.id,
                    label: h.name,
                  })),
                ]}
                selected={columnFilters.household}
                onChange={(next) => setColumnFilters((p) => ({ ...p, household: next }))}
              />
              <ColumnFilterPopover
                label="Group"
                options={groups.map((g: { id: string; name: string }) => ({
                  value: g.id,
                  label: g.name,
                }))}
                selected={columnFilters.group}
                onChange={(next) => setColumnFilters((p) => ({ ...p, group: next }))}
              />
              <ColumnFilterPopover
                label="Gender"
                options={[
                  { value: "male", label: "Male" },
                  { value: "female", label: "Female" },
                ]}
                selected={columnFilters.gender}
                onChange={(next) => setColumnFilters((p) => ({ ...p, gender: next }))}
              />
              <ColumnFilterPopover
                label="Marital"
                options={[
                  { value: "single", label: "Single" },
                  { value: "married", label: "Married" },
                  { value: "widowed", label: "Widowed" },
                  { value: "divorced", label: "Divorced" },
                ]}
                selected={columnFilters.maritalStatus}
                onChange={(next) => setColumnFilters((p) => ({ ...p, maritalStatus: next }))}
              />
              <ColumnFilterPopover
                label="Role"
                options={[
                  { value: "head", label: "Head" },
                  { value: "spouse", label: "Spouse" },
                  { value: "child", label: "Child" },
                  { value: "parent", label: "Parent" },
                  { value: "relative", label: "Relative" },
                ]}
                selected={columnFilters.role}
                onChange={(next) => setColumnFilters((p) => ({ ...p, role: next }))}
              />
              <ColumnFilterPopover
                label="Area"
                options={[
                  { value: "__none__", label: "No area" },
                  ...areas.map((a) => ({ value: a.id, label: a.name })),
                ]}
                selected={columnFilters.area}
                onChange={(next) => setColumnFilters((p) => ({ ...p, area: next }))}
              />
              <ColumnFilterPopover
                label="Birth month"
                options={MONTH_FILTER_OPTIONS}
                selected={columnFilters.birthMonth}
                onChange={(next) => setColumnFilters((p) => ({ ...p, birthMonth: next }))}
              />
              <ColumnFilterPopover
                label="Wedding month"
                options={MONTH_FILTER_OPTIONS}
                selected={columnFilters.weddingMonth}
                onChange={(next) => setColumnFilters((p) => ({ ...p, weddingMonth: next }))}
              />
              <ColumnFilterPopover
                label="Active"
                options={[
                  { value: "true", label: "Active" },
                  { value: "false", label: "Inactive" },
                ]}
                selected={columnFilters.active}
                onChange={(next) => setColumnFilters((p) => ({ ...p, active: next }))}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Showing {filteredPeople.length} of {people.length} people
        </span>
      </div>

      <QueryState
        isLoading={peopleQuery.isLoading}
        isError={peopleQuery.isError}
        onRetry={() => peopleQuery.refetch()}
        skeleton={<TableSkeleton />}
        isEmpty={!peopleQuery.isLoading && people.length === 0}
        emptyTitle="No people yet"
        emptyDescription="Add the first person to the church directory."
        emptyActionLabel={canWrite("people") ? "Create person" : undefined}
        onEmptyAction={canWrite("people") ? openCreate : undefined}
      >
      <DataTable
        columns={columns}
        data={filteredPeople}
        emptyMessage="No people found matching your filters"
      />
      </QueryState>

      <Dialog open={!!detailPersonId} onOpenChange={(o) => !o && setDetailPersonId(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Person</DialogTitle>
            <DialogDescription>Directory details (read-only)</DialogDescription>
          </DialogHeader>
          {detailPersonData?.data && (
            <div className="grid gap-2 text-sm">
              <p>
                <span className="text-muted-foreground">Name </span>
                {detailPersonData.data.firstName} {detailPersonData.data.lastName}
              </p>
              <p>
                <span className="text-muted-foreground">Member ID </span>
                <span className="font-mono">{detailPersonData.data.memberId || "—"}</span>
              </p>
              {detailPersonData.data.missingDetails?.length ? (
                <p>
                  <span className="text-muted-foreground">Details missing </span>
                  {detailPersonData.data.missingDetails.map((m) => MISSING_DETAIL_TEXT[m] || m).join(", ")}
                </p>
              ) : null}
              <p>
                <span className="text-muted-foreground">Email </span>
                {detailPersonData.data.email}
              </p>
              <p>
                <span className="text-muted-foreground">Phone </span>
                {detailPersonData.data.phone}
              </p>
              <p>
                <span className="text-muted-foreground">Mobile </span>
                {detailPersonData.data.mobilePhone || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Birth </span>
                {detailPersonData.data.birthDate?.slice(0, 10) || "Not known yet"}
              </p>
              {detailPersonData.data.weddingDate && (
                <p>
                  <span className="text-muted-foreground">Wedding </span>
                  {detailPersonData.data.weddingDate?.slice(0, 10)}
                </p>
              )}
              <p>
                <span className="text-muted-foreground">Area </span>
                {getAreaById(detailPersonData.data.areaId)?.name || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Gender </span>
                {detailPersonData.data.gender}
              </p>
              <p>
                <span className="text-muted-foreground">Marital </span>
                {detailPersonData.data.maritalStatus}
              </p>
              <p>
                <span className="text-muted-foreground">Role </span>
                {detailPersonData.data.role}
              </p>
              <p>
                <span className="text-muted-foreground">Household </span>
                {getHouseholdById(detailPersonData.data.householdId)?.name || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Address </span>
                {detailPersonData.data.address?.street}, {detailPersonData.data.address?.city}{" "}
                {detailPersonData.data.address?.state} {detailPersonData.data.address?.zip}
              </p>
              <p>
                <span className="text-muted-foreground">Joined </span>
                {detailPersonData.data.joinDate?.slice(0, 10)}
              </p>
              <p>
                <span className="text-muted-foreground">Active </span>
                {detailPersonData.data.isActive ? "Yes" : "No"}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailPersonId(null)}>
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
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{formMode === "create" ? "Add Person" : "Edit Person"}</DialogTitle>
            <DialogDescription>Required fields for directory</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="people-first-name-1">First name</Label>
                <Input id="people-first-name-1"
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
                <Label htmlFor="people-last-name-2">Last name</Label>
                <Input id="people-last-name-2"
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
              <Label htmlFor="people-email-3">Email</Label>
              <Input id="people-email-3"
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
            <div className="space-y-1">
              {(() => {
                const linked =
                  formMode === "edit" && selectedPerson
                    ? (usersListData?.data || []).find((u) => u.personId === selectedPerson.id)
                    : undefined;
                if (linked) {
                  return (
                    <div className="rounded-md border p-3 text-xs text-muted-foreground">
                      <p className="text-sm font-medium text-foreground">Member portal sign-in</p>
                      <p>
                        Signs in with one-time codes sent to <span className="text-foreground">{linked.mobile}</span>
                        {!linked.isActive && " (account inactive)"}. Changing the mobile number below also changes where codes are sent.
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="flex items-start gap-3 rounded-md border p-3">
                    <Checkbox
                      id="people-portal-access"
                      checked={form.portalAccess}
                      onCheckedChange={(checked) => {
                        setForm({ ...form, portalAccess: checked === true });
                        setFieldErrors((p) => withoutFieldErrors(p, "portalAccess"));
                      }}
                    />
                    <div className="space-y-1">
                      <Label htmlFor="people-portal-access">Allow sign-in to the member portal</Label>
                      <p className="text-xs text-muted-foreground">
                        They sign in with a one-time code sent to their mobile number (or email). No password is needed.
                      </p>
                    </div>
                  </div>
                );
              })()}
              <FieldError message={fieldErrors.portalAccess} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="people-phone-5">Phone</Label>
                <Input id="people-phone-5"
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
                <Label htmlFor="people-mobile-6">Mobile</Label>
                <Input id="people-mobile-6"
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
              <Label htmlFor="people-birth-date-7">Birth date</Label>
              <Input id="people-birth-date-7"
                type="date"
                value={form.birthDate}
                onChange={(e) => {
                  setForm({ ...form, birthDate: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "birthDate"));
                }}
                className={cn(fieldErrors.birthDate && "border-destructive")}
              />
              <FieldError message={fieldErrors.birthDate} />
              {formMode === "edit" && !form.birthDate && !selectedPerson?.birthDate && (
                <p className="text-xs text-muted-foreground">Not known yet. Leave it empty until you know it.</p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                    setForm({
                      ...form,
                      maritalStatus: v,
                      weddingDate: v === "married" ? form.weddingDate : "",
                    });
                    setFieldErrors((p) => withoutFieldErrors(p, "maritalStatus", "weddingDate"));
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
            {form.maritalStatus === "married" && (
              <div>
                <Label htmlFor="people-wedding-date-8">Wedding date</Label>
                <Input id="people-wedding-date-8"
                  type="date"
                  value={form.weddingDate}
                  onChange={(e) => {
                    setForm({ ...form, weddingDate: e.target.value });
                    setFieldErrors((p) => withoutFieldErrors(p, "weddingDate"));
                  }}
                  className={cn(fieldErrors.weddingDate && "border-destructive")}
                />
                <FieldError message={fieldErrors.weddingDate} />
              </div>
            )}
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
              <Label>Area</Label>
              <Select
                value={form.areaId || "none"}
                onValueChange={(v) => {
                  setForm({ ...form, areaId: v === "none" ? "" : v });
                  setFieldErrors((p) => withoutFieldErrors(p, "areaId"));
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {areas.filter((a) => a.isActive).map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Profile photo</Label>
              <div className="flex items-center gap-3">
                <Avatar className="h-14 w-14">
                  {form.avatar ? <AvatarImage src={form.avatar} alt="" /> : null}
                  <AvatarFallback className="bg-primary/10 text-primary">
                    {form.firstName[0] || "?"}
                    {form.lastName[0] || ""}
                  </AvatarFallback>
                </Avatar>
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarUpload}
                  disabled={uploadingAvatar}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="people-baptism-certificate-9">Baptism certificate</Label>
              <Input id="people-baptism-certificate-9"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleCertificateUpload}
                disabled={uploadingCertificate}
              />
              {form.baptismCertificate ? (
                <p className="text-xs text-muted-foreground">Certificate on file</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="people-street-10">Street</Label>
              <Input id="people-street-10"
                value={form.street}
                onChange={(e) => {
                  setForm({ ...form, street: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "address.street"));
                }}
                className={cn(fieldErrors["address.street"] && "border-destructive")}
              />
              <FieldError message={fieldErrors["address.street"]} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <Label htmlFor="people-city-11">City</Label>
                <Input id="people-city-11"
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
                <Label htmlFor="people-state-12">State</Label>
                <Input id="people-state-12"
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
                <Label htmlFor="people-zip-13">ZIP</Label>
                <Input id="people-zip-13"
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
              <Label htmlFor="people-join-date-14">Join date</Label>
              <Input id="people-join-date-14"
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
    </SectionShell>
  );
}
