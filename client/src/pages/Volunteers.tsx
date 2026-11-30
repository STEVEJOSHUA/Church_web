import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usersAPI, AppUser } from "@/api/users";
import { peopleAPI, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { toast } from "sonner";
import {
  validateWithFields,
  withoutFieldErrors,
  adminUserCreateSchema,
  adminUserUpdateSchema,
} from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { PERMISSION_MODULES, describePermissions, digitsOnly, withAttendanceDirectory } from "@/utils/permissions";
import { SectionShell } from "@/components/section/SectionShell";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { LiquidMetalButton } from "@/components/effects/liquid-metal";

const EMPTY_LIST: never[] = [];

export default function Volunteers() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [form, setForm] = useState({
    personId: "",
    password: "",
    permissions: [] as string[],
    isActive: true,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: () => usersAPI.getAll(),
  });
  const usersList = usersQuery.data;
  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const users = usersList?.data ?? EMPTY_LIST;
  const people = peopleData?.data ?? EMPTY_LIST;
  const volunteers = users.filter((u) => u.volunteer && !u.admin);
  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const userByPersonId = useMemo(() => {
    const map = new Map<string, AppUser>();
    users.forEach((u) => {
      if (u.personId) map.set(u.personId, u);
    });
    return map;
  }, [users]);

  const selectedPerson = people.find((p) => p.id === form.personId);
  const existingForPerson = form.personId ? userByPersonId.get(form.personId) : undefined;
  const portalMobile = digitsOnly(selectedPerson?.mobilePhone || selectedPerson?.phone || "");

  const resetForm = () => {
    setForm({ personId: "", password: "", permissions: [], isActive: true });
    setEditingUser(null);
    setFieldErrors({});
  };

  const createMutation = useMutation({
    mutationFn: (body: Parameters<typeof usersAPI.create>[0]) => usersAPI.create(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Volunteer created");
      setDialogOpen(false);
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to create volunteer"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof usersAPI.update>[1] }) =>
      usersAPI.update(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Volunteer updated");
      setDialogOpen(false);
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update volunteer"),
  });

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (u: AppUser) => {
    setEditingUser(u);
    setFieldErrors({});
    setForm({
      personId: u.personId || "",
      password: "",
      permissions: u.permissions || [],
      isActive: u.isActive,
    });
    setDialogOpen(true);
  };

  const setPermissions = (next: string[]) => {
    setForm((prev) => ({ ...prev, permissions: withAttendanceDirectory(next) }));
    setFieldErrors((p) => withoutFieldErrors(p, "permissions"));
  };

  const submit = () => {
    const permissions = withAttendanceDirectory(form.permissions);
    if (!form.personId) {
      setFieldErrors({ personId: "Volunteer must be linked to a person" });
      return;
    }
    if (permissions.length === 0) {
      setFieldErrors({ permissions: "Assign at least one permission" });
      return;
    }
    const person = personById.get(form.personId);
    if (!person) {
      setFieldErrors({ personId: "Select a person from the directory" });
      return;
    }
    const firstName = person.firstName.trim();
    const lastName = person.lastName.trim();
    const target = editingUser || existingForPerson;

    if (target) {
      if (target.admin) {
        setFieldErrors({ personId: "This person is already an admin" });
        return;
      }
      const validationPayload = {
        firstName,
        lastName,
        admin: false,
        volunteer: true,
        permissions,
        personId: form.personId,
        isActive: form.isActive,
        password: form.password,
      };
      const v = validateWithFields(adminUserUpdateSchema, validationPayload);
      if (v.ok === false) {
        setFieldErrors(v.fieldErrors);
        return;
      }
      const body: Parameters<typeof usersAPI.update>[1] = {
        admin: false,
        volunteer: true,
        permissions,
        isActive: form.isActive,
        firstName,
        lastName,
        personId: form.personId,
      };
      if (form.password.trim()) body.password = form.password;
      setFieldErrors({});
      updateMutation.mutate({ id: target.id, body });
      return;
    }

    if (!portalMobile || portalMobile.length < 10) {
      setFieldErrors({ personId: "Person needs a valid mobile number (10+ digits) to sign in" });
      return;
    }
    const body = {
      mobile: portalMobile,
      password: form.password,
      admin: false,
      volunteer: true,
      permissions,
      firstName,
      lastName,
      personId: form.personId,
      isActive: form.isActive,
    };
    const v = validateWithFields(adminUserCreateSchema, body);
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    createMutation.mutate(v.data as Parameters<typeof usersAPI.create>[0]);
  };

  const revoke = (u: AppUser) => {
    updateMutation.mutate({
      id: u.id,
      body: {
        volunteer: false,
        permissions: [],
        admin: false,
        personId: u.personId || null,
      },
    });
  };

  return (
    <SectionShell
      tone="directory"
      title="Volunteers"
      description="Link a person and assign the modules they can use in the volunteer portal."
      action={
        <LiquidMetalButton type="button" size="sm" icon={<Shield className="h-4 w-4" />} onClick={openCreate}>
          Assign volunteer
        </LiquidMetalButton>
      }
    >

      <Card>
        <CardHeader>
          <CardTitle>Assigned volunteers</CardTitle>
          <CardDescription>Each volunteer signs in with their own mobile number and password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <QueryState
            isLoading={usersQuery.isLoading}
            isError={usersQuery.isError}
            onRetry={() => usersQuery.refetch()}
            skeleton={<CardListSkeleton count={3} />}
            isEmpty={!usersQuery.isLoading && volunteers.length === 0}
            emptyTitle="No volunteers assigned yet"
            emptyDescription="Pick a person from the directory and grant module permissions."
            emptyActionLabel="Assign volunteer"
            onEmptyAction={openCreate}
          >
          {volunteers.map((u) => {
            const person = u.personId ? personById.get(u.personId) : undefined;
            return (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-4">
                <div>
                  <p className="font-medium">
                    {u.firstName} {u.lastName}
                  </p>
                  <p className="text-sm text-muted-foreground">{u.mobile}</p>
                  {person && (
                    <p className="text-xs text-muted-foreground">
                      Linked: {person.firstName} {person.lastName}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {describePermissions(u.permissions || []) || "No areas assigned"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2 py-1 rounded ${u.isActive ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}
                  >
                    {u.isActive ? "Active" : "Inactive"}
                  </span>
                  <Button variant="outline" size="sm" onClick={() => openEdit(u)}>
                    Edit roles
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => revoke(u)}>
                    Revoke
                  </Button>
                </div>
              </div>
            );
          })}
          </QueryState>
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? "Edit volunteer" : "Assign volunteer"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Linked person</Label>
              <Select
                value={form.personId || "__none__"}
                onValueChange={(v) => {
                  setForm({ ...form, personId: v === "__none__" ? "" : v });
                  setFieldErrors((p) => withoutFieldErrors(p, "personId"));
                }}
                disabled={!!editingUser}
              >
                <SelectTrigger className={cn(fieldErrors.personId && "border-destructive")}>
                  <SelectValue placeholder="Select person" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Select person</SelectItem>
                  {people
                    .filter((p) => {
                      const linked = userByPersonId.get(p.id);
                      if (editingUser) return p.id === editingUser.personId;
                      return !linked || (!linked.admin && !linked.volunteer);
                    })
                    .map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.firstName} {p.lastName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.personId} />
              {portalMobile && (
                <p className="mt-1 text-xs text-muted-foreground">Sign-in mobile: {portalMobile}</p>
              )}
              {existingForPerson && !editingUser && (
                <p className="mt-1 text-xs text-muted-foreground">
                  This person already has a portal account. Saving will convert it to a volunteer.
                </p>
              )}
            </div>
            <div>
              <Label>
                {editingUser || existingForPerson ? "New password (optional)" : "Password"}
              </Label>
              <Input
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  setFieldErrors((p) => withoutFieldErrors(p, "password"));
                }}
                className={cn(fieldErrors.password && "border-destructive")}
              />
              <FieldError message={fieldErrors.password} />
            </div>
            <div className="flex items-center justify-between">
              <Label>Active</Label>
              <Switch
                checked={form.isActive}
                onCheckedChange={(c) => setForm({ ...form, isActive: c })}
              />
            </div>
            <div className="space-y-2">
              <Label>What can this volunteer do?</Label>
              <div className="max-h-72 overflow-y-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Area</th>
                      <th className="px-2 py-2 text-center font-medium">View</th>
                      <th className="px-2 py-2 text-center font-medium">Manage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PERMISSION_MODULES.map(({ module, label, view, manage }) => {
                      const toggle = (perm: string, on: boolean) => {
                        const next = on ? [...form.permissions, perm] : form.permissions.filter((p) => p !== perm);
                        setPermissions(next);
                      };
                      const readPerm = `${module}:read`;
                      const writePerm = `${module}:write`;
                      return (
                        <tr key={module} className="border-t">
                          <td className="px-3 py-2">{label}</td>
                          <td className="px-2 py-2 text-center">
                            {view && (
                              <Checkbox
                                aria-label={`${label}: ${view}`}
                                checked={form.permissions.includes(readPerm) || form.permissions.includes(writePerm)}
                                disabled={form.permissions.includes(writePerm)}
                                onCheckedChange={(c) => toggle(readPerm, !!c)}
                              />
                            )}
                          </td>
                          <td className="px-2 py-2 text-center">
                            {manage && (
                              <label className="inline-flex items-center gap-1.5">
                                <Checkbox
                                  aria-label={`${label}: ${manage}`}
                                  checked={form.permissions.includes(writePerm)}
                                  onCheckedChange={(c) => toggle(writePerm, !!c)}
                                />
                                <span className="hidden text-xs text-muted-foreground sm:inline">{manage}</span>
                              </label>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                Attendance also needs the people directory and events list so volunteers can mark who came.
              </p>
              <FieldError message={fieldErrors.permissions} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <LiquidMetalButton
              type="button"
              size="sm"
              disabled={createMutation.isPending || updateMutation.isPending}
              onClick={submit}
            >
              Save volunteer
            </LiquidMetalButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
