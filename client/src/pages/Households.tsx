import { useState, useMemo, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  MoreHorizontal,
  Home,
  Mail,
  Phone,
  MapPin,
  Edit,
  Trash2,
  GitBranch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { householdsAPI, Household } from "@/api/households";
import { peopleAPI, Person, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { toast } from "sonner";
import { householdPayloadSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { SectionShell } from "@/components/section/SectionShell";
import { EmptyState } from "@/components/QueryState";

const EMPTY_LIST: never[] = [];

export default function Households() {
  const { canWrite, isAdmin } = useStaffAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const [detailHouseholdId, setDetailHouseholdId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedHousehold, setSelectedHousehold] = useState<Household | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("edit");
  const [form, setForm] = useState({
    name: "",
    street: "",
    city: "",
    state: "",
    zip: "",
    phone: "",
    email: "",
    maleHeadId: "",
    femaleHeadId: "",
    childIds: [] as string[],
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data: householdsData } = useQuery({
    queryKey: ["households"],
    queryFn: () => householdsAPI.getAll({ limit: 1000 }),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const { data: detailHouseholdData } = useQuery({
    queryKey: ["households", "detail", detailHouseholdId],
    queryFn: () => householdsAPI.getById(detailHouseholdId!),
    enabled: !!detailHouseholdId,
  });

  useEffect(() => {
    const h = searchParams.get("highlight");
    if (h) {
      setDetailHouseholdId(h);
      const next = new URLSearchParams(searchParams);
      next.delete("highlight");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => householdsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["households"] });
      toast.success("Household deleted");
      setIsDeleteDialogOpen(false);
      setSelectedHousehold(null);
    },
    onError: () => toast.error("Delete failed"),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const memberIds = Array.from(
        new Set([form.maleHeadId, form.femaleHeadId, ...form.childIds].filter(Boolean))
      );
      const payload = {
        name: form.name,
        address: { street: form.street, city: form.city, state: form.state, zip: form.zip },
        phone: form.phone,
        email: form.email,
        headOfHousehold: form.maleHeadId,
        femaleHeadOfHousehold: form.femaleHeadId || undefined,
        memberIds,
      };
      if (formMode === "create") return householdsAPI.create(payload);
      if (!selectedHousehold) throw new Error("No household selected");
      return householdsAPI.update(selectedHousehold.id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["households"] });
      queryClient.invalidateQueries({ queryKey: ["people"] });
      queryClient.invalidateQueries({ queryKey: ["familyTree"] });
      toast.success(formMode === "create" ? "Household created" : "Household updated");
      setFieldErrors({});
      setFormOpen(false);
      setSelectedHousehold(null);
    },
    onError: (e: Error) => toast.error(e.message || "Save failed"),
  });

  const submitHouseholdForm = () => {
    const memberIds = Array.from(
      new Set([form.maleHeadId, form.femaleHeadId, ...form.childIds].filter(Boolean))
    );
    const base = {
      name: form.name,
      address: { street: form.street, city: form.city, state: form.state, zip: form.zip },
      phone: form.phone,
      email: form.email,
      headOfHousehold: form.maleHeadId,
      femaleHeadOfHousehold: form.femaleHeadId || undefined,
      memberIds,
    };
    const v = validateWithFields(householdPayloadSchema, base);
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate();
  };

  const households = householdsData?.data ?? EMPTY_LIST;
  const people = peopleData?.data || [];

  const editingHouseholdId = formMode === "edit" ? selectedHousehold?.id : undefined;
  const canPickPerson = (p: Person) => {
    const hid = p.householdId ? String(p.householdId) : "";
    return !hid || (!!editingHouseholdId && hid === editingHouseholdId);
  };
  const pickerPeople = people.filter(canPickPerson);

  const getPersonById = (id: string) => {
    return people.find((p: Person) => p.id === id);
  };

  const filteredHouseholds = useMemo(() => {
    return households.filter((household: Household) => {
      return (
        searchQuery === "" ||
        household.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        household.address.street.toLowerCase().includes(searchQuery.toLowerCase()) ||
        household.address.city.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [households, searchQuery]);

  const openEdit = (h: Household) => {
    setFormMode("edit");
    setFieldErrors({});
    setSelectedHousehold(h);
    const fh = h.femaleHeadOfHousehold || "";
    const headSet = new Set([h.headOfHousehold, fh].filter(Boolean));
    const childIds = h.memberIds.filter((id) => !headSet.has(id));
    setForm({
      name: h.name,
      street: h.address.street,
      city: h.address.city,
      state: h.address.state,
      zip: h.address.zip,
      phone: h.phone,
      email: h.email,
      maleHeadId: h.headOfHousehold,
      femaleHeadId: fh,
      childIds,
    });
    setFormOpen(true);
  };

  const openCreate = () => {
    setFormMode("create");
    setSelectedHousehold(null);
    setFieldErrors({});
    setForm({ name: "", street: "", city: "", state: "", zip: "", phone: "", email: "", maleHeadId: "", femaleHeadId: "", childIds: [] });
    setFormOpen(true);
  };

  const treeLink = (id: string) => `/admin/family-tree?household=${id}`;

  return (
    <SectionShell
      tone="family"
      title="Households"
      description={`Manage ${households.length} registered families`}
      action={
        canWrite("households") ? (
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Add household
          </Button>
        ) : undefined
      }
    >

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search households by name or address..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {filteredHouseholds.length === 0 && (
        <EmptyState
          title={households.length === 0 ? "No households yet" : "No matching households"}
          description={households.length === 0 ? "Add a family, or record a wedding on the Marriage page to create one automatically." : "Try a different name or address."}
          actionLabel={households.length === 0 && canWrite("households") ? "Add household" : undefined}
          onAction={openCreate}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredHouseholds.map((household: Household) => {
          const headOfHouse = getPersonById(household.headOfHousehold);

          return (
            <Card
              key={household.id}
              className="group transition-all duration-200 hover:shadow-card-hover cursor-pointer"
              onClick={() => setDetailHouseholdId(household.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                      <Home className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{household.name}</CardTitle>
                      {headOfHouse && (
                        <p className="text-sm text-muted-foreground">
                          Head: {headOfHouse.firstName} {headOfHouse.lastName}
                        </p>
                      )}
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
                      <DropdownMenuItem onClick={() => openEdit(household)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit household
                      </DropdownMenuItem>
                      {isAdmin && (
                      <DropdownMenuItem asChild>
                        <Link to={treeLink(household.id)}>
                          <GitBranch className="mr-2 h-4 w-4" />
                          Family Tree
                        </Link>
                      </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => {
                          setSelectedHousehold(household);
                          setIsDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div className="text-muted-foreground">
                    <p>{household.address.street}</p>
                    <p>
                      {household.address.city}, {household.address.state} {household.address.zip}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="h-4 w-4" />
                    <span>{household.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    <span className="truncate">{household.email}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t">
                      {canWrite("households") && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEdit(household);
                    }}
                  >
                    <Edit className="mr-2 h-4 w-4" />
                    Edit household
                  </Button>
                      )}
                  {isAdmin && (
                  <Button type="button" variant="outline" size="sm" asChild>
                    <Link to={treeLink(household.id)} onClick={(e) => e.stopPropagation()}>
                      <GitBranch className="mr-2 h-4 w-4" />
                      Family Tree
                    </Link>
                  </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={!!detailHouseholdId} onOpenChange={(o) => !o && setDetailHouseholdId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Household</DialogTitle>
            <DialogDescription>Read-only details</DialogDescription>
          </DialogHeader>
          {detailHouseholdData?.data && (
            <div className="grid gap-2 text-sm">
              <p>
                <span className="text-muted-foreground">Name </span>
                {detailHouseholdData.data.name}
              </p>
              <p>
                <span className="text-muted-foreground">Phone </span>
                {detailHouseholdData.data.phone}
              </p>
              <p>
                <span className="text-muted-foreground">Email </span>
                {detailHouseholdData.data.email}
              </p>
              <p>
                <span className="text-muted-foreground">Address </span>
                {detailHouseholdData.data.address.street}, {detailHouseholdData.data.address.city}{" "}
                {detailHouseholdData.data.address.state} {detailHouseholdData.data.address.zip}
              </p>
              <p>
                <span className="text-muted-foreground">Members </span>
                {detailHouseholdData.data.memberIds.length}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailHouseholdId(null)}>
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
            <DialogTitle>{formMode === "create" ? "Add household" : "Edit household"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label htmlFor="households-name-1">Name</Label>
              <Input id="households-name-1"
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
              <Label>Primary head (male head)</Label>
              <Select
                value={form.maleHeadId || undefined}
                onValueChange={(v) => {
                  setForm((f) => ({
                    ...f,
                    maleHeadId: v,
                    childIds: f.childIds.filter((x) => x !== v),
                  }));
                  setFieldErrors((p) => withoutFieldErrors(p, "headOfHousehold"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.headOfHousehold && "border-destructive")}>
                  <SelectValue placeholder="Select person" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[100] max-h-60">
                  {pickerPeople.map((p) => (
                    <SelectItem key={p.id} value={p.id} disabled={p.id === form.femaleHeadId}>
                      {p.firstName} {p.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.headOfHousehold} />
            </div>
            <div>
              <Label>Female head / spouse (optional)</Label>
              <Select
                value={form.femaleHeadId || undefined}
                onValueChange={(v) => {
                  if (v === "__clear__") {
                    setForm((f) => ({ ...f, femaleHeadId: "" }));
                    return;
                  }
                  setForm((f) => ({
                    ...f,
                    femaleHeadId: v,
                    childIds: f.childIds.filter((x) => x !== v),
                  }));
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[100] max-h-60">
                  <SelectItem value="__clear__">None</SelectItem>
                  {pickerPeople.map((p) => (
                    <SelectItem key={`f-${p.id}`} value={p.id} disabled={p.id === form.maleHeadId}>
                      {p.firstName} {p.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Children</Label>
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-md border p-2">
                {pickerPeople
                  .filter((p) => p.id !== form.maleHeadId && p.id !== form.femaleHeadId)
                  .map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.childIds.includes(p.id)}
                        onCheckedChange={() => {
                          setForm((f) => ({
                            ...f,
                            childIds: f.childIds.includes(p.id)
                              ? f.childIds.filter((x) => x !== p.id)
                              : [...f.childIds, p.id],
                          }));
                        }}
                      />
                      <span>
                        {p.firstName} {p.lastName}
                      </span>
                    </label>
                  ))}
              </div>
            </div>
            <div>
              <Label htmlFor="households-phone-2">Phone</Label>
              <Input id="households-phone-2"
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
              <Label htmlFor="households-email-3">Email</Label>
              <Input id="households-email-3"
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
              <Label htmlFor="households-street-4">Street</Label>
              <Input id="households-street-4"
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
                <Label htmlFor="households-city-5">City</Label>
                <Input id="households-city-5"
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
                <Label htmlFor="households-state-6">State</Label>
                <Input id="households-state-6"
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
                <Label htmlFor="households-zip-7">ZIP</Label>
                <Input id="households-zip-7"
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitHouseholdForm} disabled={saveMutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Household</DialogTitle>
            <DialogDescription>
              Delete {selectedHousehold?.name}? Members remain in the directory.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedHousehold) deleteMutation.mutate(selectedHousehold.id);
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
