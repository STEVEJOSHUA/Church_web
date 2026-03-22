import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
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
import { peopleAPI, Person } from "@/api/people";
import { toast } from "sonner";
import { householdPayloadSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";

export default function Households() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedHousehold, setSelectedHousehold] = useState<Household | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState({
    name: "",
    street: "",
    city: "",
    state: "",
    zip: "",
    phone: "",
    email: "",
    headOfHousehold: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data: householdsData } = useQuery({
    queryKey: ["households"],
    queryFn: () => householdsAPI.getAll({ limit: 1000 }),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people"],
    queryFn: () => peopleAPI.getAll({ limit: 1000 }),
  });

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
      const payload = {
        name: form.name,
        address: { street: form.street, city: form.city, state: form.state, zip: form.zip },
        phone: form.phone,
        email: form.email,
        headOfHousehold: form.headOfHousehold,
        memberIds: formMode === "create" ? [form.headOfHousehold] : undefined,
      };
      if (formMode === "create") {
        return householdsAPI.create(payload as Parameters<typeof householdsAPI.create>[0]);
      }
      if (!selectedHousehold) throw new Error("No household");
      const { memberIds: _m, ...rest } = payload;
      return householdsAPI.update(selectedHousehold.id, rest);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["households"] });
      queryClient.invalidateQueries({ queryKey: ["people"] });
      toast.success(formMode === "create" ? "Household created" : "Household updated");
      setFieldErrors({});
      setFormOpen(false);
      setSelectedHousehold(null);
    },
    onError: (e: Error) => toast.error(e.message || "Save failed"),
  });

  const submitHouseholdForm = () => {
    const base = {
      name: form.name,
      address: { street: form.street, city: form.city, state: form.state, zip: form.zip },
      phone: form.phone,
      email: form.email,
      headOfHousehold: form.headOfHousehold,
    };
    const v = validateWithFields(householdPayloadSchema, base);
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate();
  };

  const households = householdsData?.data || [];
  const people = peopleData?.data || [];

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

  const openCreate = () => {
    setFormMode("create");
    setFieldErrors({});
    setForm({
      name: "",
      street: "",
      city: "",
      state: "",
      zip: "",
      phone: "",
      email: "",
      headOfHousehold: people[0]?.id || "",
    });
    setSelectedHousehold(null);
    setFormOpen(true);
  };

  const openEdit = (h: Household) => {
    setFormMode("edit");
    setFieldErrors({});
    setSelectedHousehold(h);
    setForm({
      name: h.name,
      street: h.address.street,
      city: h.address.city,
      state: h.address.state,
      zip: h.address.zip,
      phone: h.phone,
      email: h.email,
      headOfHousehold: h.headOfHousehold,
    });
    setFormOpen(true);
  };

  const treeLink = (id: string) => `/admin/family-tree?household=${id}`;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">Households</h1>
          <p className="text-muted-foreground">Manage {households.length} registered families</p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Household
        </Button>
      </div>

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

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredHouseholds.map((household: Household) => {
          const headOfHouse = getPersonById(household.headOfHousehold);

          return (
            <Card key={household.id} className="group transition-all duration-200 hover:shadow-card-hover">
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
                        className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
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
                      <DropdownMenuItem asChild>
                        <Link to={treeLink(household.id)}>
                          <GitBranch className="mr-2 h-4 w-4" />
                          Family Tree
                        </Link>
                      </DropdownMenuItem>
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
                  <Button type="button" variant="outline" size="sm" onClick={() => openEdit(household)}>
                    <Edit className="mr-2 h-4 w-4" />
                    Edit household
                  </Button>
                  <Button type="button" variant="outline" size="sm" asChild>
                    <Link to={treeLink(household.id)}>
                      <GitBranch className="mr-2 h-4 w-4" />
                      Family Tree
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) setFieldErrors({});
          setFormOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{formMode === "create" ? "Add Household" : "Edit Household"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label>Name</Label>
              <Input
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
              <Label>Head of household</Label>
              <Select
                value={form.headOfHousehold}
                onValueChange={(v) => {
                  setForm({ ...form, headOfHousehold: v });
                  setFieldErrors((p) => withoutFieldErrors(p, "headOfHousehold"));
                }}
              >
                <SelectTrigger className={cn(fieldErrors.headOfHousehold && "border-destructive")}>
                  <SelectValue placeholder="Select person" />
                </SelectTrigger>
                <SelectContent>
                  {people.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.firstName} {p.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.headOfHousehold} />
            </div>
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
    </div>
  );
}
