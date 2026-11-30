import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Church, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { settingsAPI, Settings as ChurchSettings } from "@/api/settings";
import { usersAPI, AppUser } from "@/api/users";
import { peopleAPI, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { toast } from "sonner";
import {
  validateWithFields,
  withoutFieldErrors,
  settingsGeneralSchema,
  serviceTimesArraySchema,
  adminUserCreateSchema,
  adminUserUpdateSchema,
} from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { digitsOnly } from "@/utils/permissions";
import { SectionShell } from "@/components/section/SectionShell";

type ServiceRow = { name: string; day: string; startTime: string; endTime: string };

export default function Settings() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    churchName: "",
    contactEmail: "",
    phone: "",
    address: "",
  });
  const [serviceTimesLocal, setServiceTimesLocal] = useState<ServiceRow[]>([]);
  const [settingsSynced, setSettingsSynced] = useState(false);

  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [userForm, setUserForm] = useState({
    mobile: "",
    password: "",
    firstName: "",
    lastName: "",
    accountType: "member" as "admin" | "member",
    personId: "" as string,
    isActive: true,
  });
  const [generalFieldErrors, setGeneralFieldErrors] = useState<Record<string, string>>({});
  const [serviceFieldErrors, setServiceFieldErrors] = useState<Record<string, string>>({});
  const [userFieldErrors, setUserFieldErrors] = useState<Record<string, string>>({});

  const { data: settingsData } = useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsAPI.get(),
  });

  const { data: usersList } = useQuery({
    queryKey: ["users"],
    queryFn: () => usersAPI.getAll(),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const settings = settingsData?.data;
  const users = (usersList?.data || []).filter((u) => !u.volunteer);
  const people = peopleData?.data || [];

  useEffect(() => {
    if (!settings) return;
    setFormData({
      churchName: settings.churchName || "",
      contactEmail: settings.contactEmail || "",
      phone: settings.phone || "",
      address: settings.address || "",
    });
    setServiceTimesLocal(
      (settings.serviceTimes || []).map((s) => ({
        name: s.name,
        day: s.day,
        startTime: s.startTime,
        endTime: s.endTime,
      }))
    );
    setSettingsSynced(true);
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<ChurchSettings>) => settingsAPI.update(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Settings updated successfully");
      setGeneralFieldErrors({});
      setServiceFieldErrors({});
    },
    onError: () => toast.error("Failed to update settings"),
  });

  const userCreateMutation = useMutation({
    mutationFn: (body: Parameters<typeof usersAPI.create>[0]) => usersAPI.create(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("User created");
      setUserFieldErrors({});
      setUserDialogOpen(false);
      resetUserForm();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to create user"),
  });

  const userUpdateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof usersAPI.update>[1] }) =>
      usersAPI.update(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("User updated");
      setUserFieldErrors({});
      setUserDialogOpen(false);
      setEditingUser(null);
      resetUserForm();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update user"),
  });

  const resetUserForm = () => {
    setUserForm({
      mobile: "",
      password: "",
      firstName: "",
      lastName: "",
      accountType: "member",
      personId: "",
      isActive: true,
    });
  };

  const openCreateUser = () => {
    setEditingUser(null);
    setUserFieldErrors({});
    resetUserForm();
    setUserDialogOpen(true);
  };

  const openEditUser = (u: AppUser) => {
    setEditingUser(u);
    setUserFieldErrors({});
    setUserForm({
      mobile: u.mobile || "",
      password: "",
      firstName: u.firstName,
      lastName: u.lastName,
      accountType: u.admin ? "admin" : "member",
      personId: u.personId || "",
      isActive: u.isActive,
    });
    setUserDialogOpen(true);
  };

  const svcKey = (index: number, field: keyof ServiceRow) => `${index}.${field}`;

  const handleSaveGeneral = () => {
    const v = validateWithFields(settingsGeneralSchema, formData);
    if (v.ok === false) {
      setGeneralFieldErrors(v.fieldErrors);
      return;
    }
    setGeneralFieldErrors({});
    updateMutation.mutate(v.data);
  };

  const handleSaveServiceTimes = () => {
    const v = validateWithFields(serviceTimesArraySchema, serviceTimesLocal);
    if (v.ok === false) {
      setServiceFieldErrors(v.fieldErrors);
      return;
    }
    setServiceFieldErrors({});
    updateMutation.mutate({ serviceTimes: serviceTimesLocal });
  };

  const submitUserCreate = () => {
    const isAdmin = userForm.accountType === "admin";
    const body = {
      mobile: digitsOnly(userForm.mobile) || userForm.mobile.trim(),
      password: userForm.password,
      admin: isAdmin,
      volunteer: false,
      permissions: [] as string[],
      firstName: userForm.firstName.trim(),
      lastName: userForm.lastName.trim(),
      personId: isAdmin ? undefined : userForm.personId || undefined,
      isActive: userForm.isActive,
    };
    const v = validateWithFields(adminUserCreateSchema, body);
    if (v.ok === false) {
      setUserFieldErrors(v.fieldErrors);
      return;
    }
    setUserFieldErrors({});
    userCreateMutation.mutate(v.data as Parameters<typeof usersAPI.create>[0]);
  };

  const submitUserUpdate = () => {
    if (!editingUser) return;
    const isAdmin = userForm.accountType === "admin";
    const validationPayload = {
      firstName: userForm.firstName.trim(),
      lastName: userForm.lastName.trim(),
      admin: isAdmin,
      volunteer: false,
      permissions: [] as string[],
      personId: userForm.personId,
      isActive: userForm.isActive,
      password: userForm.password,
    };
    const v = validateWithFields(adminUserUpdateSchema, validationPayload);
    if (v.ok === false) {
      setUserFieldErrors(v.fieldErrors);
      return;
    }
    const body: Parameters<typeof usersAPI.update>[1] = {
      admin: isAdmin,
      volunteer: false,
      permissions: [],
      isActive: userForm.isActive,
      firstName: userForm.firstName.trim(),
      lastName: userForm.lastName.trim(),
      personId: isAdmin ? null : userForm.personId || null,
    };
    if (userForm.password.trim()) body.password = userForm.password;
    setUserFieldErrors({});
    userUpdateMutation.mutate({ id: editingUser.id, body });
  };

  return (
    <SectionShell
      tone="session"
      title="Settings"
      description="Church details, service times and sign-in accounts"
    >

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList>
          <TabsTrigger value="general">
            <Church className="h-4 w-4 mr-2" />
            General
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="h-4 w-4 mr-2" />
            Users
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Church Information</CardTitle>
              <CardDescription>Name, contact, and address for this church</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="churchName">Church Name</Label>
                  <Input
                    id="churchName"
                    value={formData.churchName}
                    onChange={(e) => {
                      setFormData({ ...formData, churchName: e.target.value });
                      setGeneralFieldErrors((p) => withoutFieldErrors(p, "churchName"));
                    }}
                    className={cn(generalFieldErrors.churchName && "border-destructive")}
                  />
                  <FieldError message={generalFieldErrors.churchName} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Contact Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.contactEmail}
                    onChange={(e) => {
                      setFormData({ ...formData, contactEmail: e.target.value });
                      setGeneralFieldErrors((p) => withoutFieldErrors(p, "contactEmail"));
                    }}
                    className={cn(generalFieldErrors.contactEmail && "border-destructive")}
                  />
                  <FieldError message={generalFieldErrors.contactEmail} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => {
                      setFormData({ ...formData, phone: e.target.value });
                      setGeneralFieldErrors((p) => withoutFieldErrors(p, "phone"));
                    }}
                    className={cn(generalFieldErrors.phone && "border-destructive")}
                  />
                  <FieldError message={generalFieldErrors.phone} />
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => {
                    setFormData({ ...formData, address: e.target.value });
                    setGeneralFieldErrors((p) => withoutFieldErrors(p, "address"));
                  }}
                  className={cn(generalFieldErrors.address && "border-destructive")}
                />
                <FieldError message={generalFieldErrors.address} />
              </div>
              <Button onClick={handleSaveGeneral} disabled={!settingsSynced}>
                Save Changes
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Service Times</CardTitle>
              <CardDescription>Regular gathering schedule</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {serviceTimesLocal.map((row, index) => (
                <div key={index} className="grid gap-2 md:grid-cols-5 md:items-end border rounded-lg p-4">
                  <div>
                    <Label htmlFor="settings-name-1" className="text-xs">Name</Label>
                    <Input id="settings-name-1"
                      value={row.name}
                      onChange={(e) => {
                        const next = [...serviceTimesLocal];
                        next[index] = { ...next[index], name: e.target.value };
                        setServiceTimesLocal(next);
                        setServiceFieldErrors((p) => withoutFieldErrors(p, svcKey(index, "name")));
                      }}
                      className={cn(serviceFieldErrors[svcKey(index, "name")] && "border-destructive")}
                    />
                    <FieldError message={serviceFieldErrors[svcKey(index, "name")]} />
                  </div>
                  <div>
                    <Label htmlFor="settings-day-2" className="text-xs">Day</Label>
                    <Input id="settings-day-2"
                      value={row.day}
                      onChange={(e) => {
                        const next = [...serviceTimesLocal];
                        next[index] = { ...next[index], day: e.target.value };
                        setServiceTimesLocal(next);
                        setServiceFieldErrors((p) => withoutFieldErrors(p, svcKey(index, "day")));
                      }}
                      className={cn(serviceFieldErrors[svcKey(index, "day")] && "border-destructive")}
                    />
                    <FieldError message={serviceFieldErrors[svcKey(index, "day")]} />
                  </div>
                  <div>
                    <Label htmlFor="settings-start-3" className="text-xs">Start</Label>
                    <Input id="settings-start-3"
                      value={row.startTime}
                      onChange={(e) => {
                        const next = [...serviceTimesLocal];
                        next[index] = { ...next[index], startTime: e.target.value };
                        setServiceTimesLocal(next);
                        setServiceFieldErrors((p) => withoutFieldErrors(p, svcKey(index, "startTime")));
                      }}
                      className={cn(serviceFieldErrors[svcKey(index, "startTime")] && "border-destructive")}
                    />
                    <FieldError message={serviceFieldErrors[svcKey(index, "startTime")]} />
                  </div>
                  <div>
                    <Label htmlFor="settings-end-4" className="text-xs">End</Label>
                    <Input id="settings-end-4"
                      value={row.endTime}
                      onChange={(e) => {
                        const next = [...serviceTimesLocal];
                        next[index] = { ...next[index], endTime: e.target.value };
                        setServiceTimesLocal(next);
                        setServiceFieldErrors((p) => withoutFieldErrors(p, svcKey(index, "endTime")));
                      }}
                      className={cn(serviceFieldErrors[svcKey(index, "endTime")] && "border-destructive")}
                    />
                    <FieldError message={serviceFieldErrors[svcKey(index, "endTime")]} />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setServiceTimesLocal(serviceTimesLocal.filter((_, i) => i !== index));
                      setServiceFieldErrors({});
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setServiceTimesLocal([
                    ...serviceTimesLocal,
                    { name: "", day: "Sunday", startTime: "", endTime: "" },
                  ]);
                }}
              >
                Add Service Time
              </Button>
              <Button onClick={handleSaveServiceTimes} disabled={!settingsSynced}>
                Save Service Times
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Users</CardTitle>
                <CardDescription>Admin and member portal accounts. Volunteers are managed separately.</CardDescription>
              </div>
              <Button onClick={openCreateUser}>Add user</Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {users.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 p-4 border rounded-lg">
                  <div>
                    <p className="font-medium">
                      {u.firstName} {u.lastName}
                    </p>
                    <p className="text-sm text-muted-foreground">{u.mobile}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        u.admin ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {u.admin ? "Admin" : "Member"}
                    </span>
                    <span
                      className={`text-xs px-2 py-1 rounded ${u.isActive ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}
                    >
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                    <Button variant="outline" size="sm" onClick={() => openEditUser(u)}>
                      Edit
                    </Button>
                  </div>
                </div>
              ))}
              {users.length === 0 && <p className="text-sm text-muted-foreground">No users loaded.</p>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={userDialogOpen}
        onOpenChange={(open) => {
          setUserDialogOpen(open);
          if (!open) setUserFieldErrors({});
        }}
      >
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? "Edit user" : "New user"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {!editingUser && (
              <div>
                <Label htmlFor="settings-mobile-number-5">Mobile number</Label>
                <Input id="settings-mobile-number-5"
                  value={userForm.mobile}
                  onChange={(e) => {
                    setUserForm({ ...userForm, mobile: e.target.value });
                    setUserFieldErrors((p) => withoutFieldErrors(p, "mobile"));
                  }}
                  className={cn(userFieldErrors.mobile && "border-destructive")}
                />
                <FieldError message={userFieldErrors.mobile} />
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="settings-first-name-6">First name</Label>
                <Input id="settings-first-name-6"
                  value={userForm.firstName}
                  onChange={(e) => {
                    setUserForm({ ...userForm, firstName: e.target.value });
                    setUserFieldErrors((p) => withoutFieldErrors(p, "firstName"));
                  }}
                  className={cn(userFieldErrors.firstName && "border-destructive")}
                />
                <FieldError message={userFieldErrors.firstName} />
              </div>
              <div>
                <Label htmlFor="settings-last-name-7">Last name</Label>
                <Input id="settings-last-name-7"
                  value={userForm.lastName}
                  onChange={(e) => {
                    setUserForm({ ...userForm, lastName: e.target.value });
                    setUserFieldErrors((p) => withoutFieldErrors(p, "lastName"));
                  }}
                  className={cn(userFieldErrors.lastName && "border-destructive")}
                />
                <FieldError message={userFieldErrors.lastName} />
              </div>
            </div>
            {!editingUser && (
              <div>
                <Label htmlFor="settings-password-8">Password</Label>
                <Input id="settings-password-8"
                  type="password"
                  value={userForm.password}
                  onChange={(e) => {
                    setUserForm({ ...userForm, password: e.target.value });
                    setUserFieldErrors((p) => withoutFieldErrors(p, "password"));
                  }}
                  className={cn(userFieldErrors.password && "border-destructive")}
                />
                <FieldError message={userFieldErrors.password} />
              </div>
            )}
            {editingUser && (
              <div>
                <Label htmlFor="settings-new-password-optional-9">New password (optional)</Label>
                <Input id="settings-new-password-optional-9"
                  type="password"
                  value={userForm.password}
                  onChange={(e) => {
                    setUserForm({ ...userForm, password: e.target.value });
                    setUserFieldErrors((p) => withoutFieldErrors(p, "password"));
                  }}
                  className={cn(userFieldErrors.password && "border-destructive")}
                />
                <FieldError message={userFieldErrors.password} />
              </div>
            )}
            <div>
              <Label>Account type</Label>
              <Select
                value={userForm.accountType}
                onValueChange={(v: "admin" | "member") => {
                  setUserForm({
                    ...userForm,
                    accountType: v,
                    personId: v === "member" ? userForm.personId : "",
                  });
                  setUserFieldErrors((p) => withoutFieldErrors(p, "admin", "volunteer"));
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="member">Member</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={userFieldErrors.volunteer || userFieldErrors.admin} />
            </div>
            <div className="flex items-center justify-between">
              <Label>Active</Label>
              <Switch
                checked={userForm.isActive}
                onCheckedChange={(c) => {
                  setUserForm({ ...userForm, isActive: c });
                  setUserFieldErrors((p) => withoutFieldErrors(p, "isActive"));
                }}
              />
            </div>
            {userForm.accountType === "member" && (
              <div>
                <Label>Linked person</Label>
                <Select
                  value={userForm.personId || "__none__"}
                  onValueChange={(v) => {
                    setUserForm({ ...userForm, personId: v === "__none__" ? "" : v });
                    setUserFieldErrors((p) => withoutFieldErrors(p, "personId"));
                  }}
                >
                  <SelectTrigger className={cn(userFieldErrors.personId && "border-destructive")}>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {people.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.firstName} {p.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError message={userFieldErrors.personId} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUserDialogOpen(false)}>
              Cancel
            </Button>
            {editingUser ? (
              <Button onClick={submitUserUpdate} disabled={userUpdateMutation.isPending}>
                Save
              </Button>
            ) : (
              <Button onClick={submitUserCreate} disabled={userCreateMutation.isPending}>
                Create
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
