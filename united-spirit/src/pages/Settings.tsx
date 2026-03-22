import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Church, Users, Bell } from "lucide-react";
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
import { peopleAPI } from "@/api/people";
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

type ServiceRow = { name: string; day: string; startTime: string; endTime: string };

export default function Settings() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    churchName: "",
    contactEmail: "",
    phone: "",
    website: "",
    address: "",
  });
  const [notificationSettings, setNotificationSettings] = useState({
    newBlessingRequests: true,
    eventRSVPs: true,
    taskAssignments: true,
    weeklySummary: false,
  });
  const [pushNotificationSettings, setPushNotificationSettings] = useState({
    desktopEnabled: true,
    soundEnabled: false,
  });
  const [serviceTimesLocal, setServiceTimesLocal] = useState<ServiceRow[]>([]);
  const [settingsSynced, setSettingsSynced] = useState(false);

  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [userForm, setUserForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    admin: false,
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
    queryKey: ["people"],
    queryFn: () => peopleAPI.getAll({ limit: 2000 }),
  });

  const settings = settingsData?.data;
  const users = usersList?.data || [];
  const people = peopleData?.data || [];

  useEffect(() => {
    if (!settings) return;
    setFormData({
      churchName: settings.churchName || "",
      contactEmail: settings.contactEmail || "",
      phone: settings.phone || "",
      website: settings.website || "",
      address: settings.address || "",
    });
    if (settings.notificationSettings) {
      setNotificationSettings(settings.notificationSettings);
    }
    if (settings.pushNotificationSettings) {
      setPushNotificationSettings(settings.pushNotificationSettings);
    }
    setServiceTimesLocal(
      (settings.serviceTimes || []).map((s) => ({
        name: s.name,
        day: s.day,
        startTime: s.startTime,
        endTime: s.endTime,
      }))
    );
    setSettingsSynced(true);
  }, [settings?.id]);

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

  type UserCreateBody = {
    email: string;
    password: string;
    admin: boolean;
    firstName: string;
    lastName: string;
    personId?: string;
    isActive: boolean;
  };

  const userCreateMutation = useMutation({
    mutationFn: (body: UserCreateBody) => usersAPI.create(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("User created");
      setUserFieldErrors({});
      setUserDialogOpen(false);
      resetUserForm();
    },
    onError: () => toast.error("Failed to create user"),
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
    onError: () => toast.error("Failed to update user"),
  });

  const resetUserForm = () => {
    setUserForm({
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      admin: false,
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
      email: u.email,
      password: "",
      firstName: u.firstName,
      lastName: u.lastName,
      admin: u.admin,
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
    updateMutation.mutate(formData);
  };

  const handleSaveNotifications = () => {
    updateMutation.mutate({ notificationSettings });
  };

  const handleSavePush = () => {
    updateMutation.mutate({ pushNotificationSettings });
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
    const body: UserCreateBody = {
      email: userForm.email.trim(),
      password: userForm.password,
      admin: userForm.admin,
      firstName: userForm.firstName.trim(),
      lastName: userForm.lastName.trim(),
      personId: userForm.personId || undefined,
      isActive: userForm.isActive,
    };
    const v = validateWithFields(adminUserCreateSchema, body);
    if (v.ok === false) {
      setUserFieldErrors(v.fieldErrors);
      return;
    }
    setUserFieldErrors({});
    userCreateMutation.mutate(v.data);
  };

  const submitUserUpdate = () => {
    if (!editingUser) return;
    const validationPayload = {
      firstName: userForm.firstName.trim(),
      lastName: userForm.lastName.trim(),
      admin: userForm.admin,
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
      admin: userForm.admin,
      isActive: userForm.isActive,
      firstName: userForm.firstName.trim(),
      lastName: userForm.lastName.trim(),
      personId: userForm.personId || null,
    };
    if (userForm.password.trim()) body.password = userForm.password;
    setUserFieldErrors({});
    userUpdateMutation.mutate({ id: editingUser.id, body });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold font-display text-foreground">Settings</h1>
        <p className="text-muted-foreground">Manage your church settings and preferences</p>
      </div>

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
          <TabsTrigger value="notifications">
            <Bell className="h-4 w-4 mr-2" />
            Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Church Information</CardTitle>
              <CardDescription>Basic information about your church</CardDescription>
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
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    value={formData.website}
                    onChange={(e) => {
                      setFormData({ ...formData, website: e.target.value });
                      setGeneralFieldErrors((p) => withoutFieldErrors(p, "website"));
                    }}
                    className={cn(generalFieldErrors.website && "border-destructive")}
                  />
                  <FieldError message={generalFieldErrors.website} />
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
              <CardDescription>Configure your regular service schedule</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {serviceTimesLocal.map((row, index) => (
                <div key={index} className="grid gap-2 md:grid-cols-5 md:items-end border rounded-lg p-4">
                  <div>
                    <Label className="text-xs">Name</Label>
                    <Input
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
                    <Label className="text-xs">Day</Label>
                    <Input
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
                    <Label className="text-xs">Start</Label>
                    <Input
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
                    <Label className="text-xs">End</Label>
                    <Input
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
                <CardDescription>Accounts for admin portal and member portal</CardDescription>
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
                    <p className="text-sm text-muted-foreground">{u.email}</p>
                    {u.personId && (
                      <p className="text-xs text-muted-foreground">Linked person: {u.personId}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs px-2 py-1 rounded ${u.admin ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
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

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Email Notifications</CardTitle>
              <CardDescription>Configure email notification preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">New Blessing Requests</p>
                  <p className="text-sm text-muted-foreground">Receive email when new prayer requests are submitted</p>
                </div>
                <Switch
                  checked={notificationSettings.newBlessingRequests}
                  onCheckedChange={(checked) =>
                    setNotificationSettings({ ...notificationSettings, newBlessingRequests: checked })
                  }
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Event RSVPs</p>
                  <p className="text-sm text-muted-foreground">Receive email for new event registrations</p>
                </div>
                <Switch
                  checked={notificationSettings.eventRSVPs}
                  onCheckedChange={(checked) =>
                    setNotificationSettings({ ...notificationSettings, eventRSVPs: checked })
                  }
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Task Assignments</p>
                  <p className="text-sm text-muted-foreground">Notify when tasks are assigned or updated</p>
                </div>
                <Switch
                  checked={notificationSettings.taskAssignments}
                  onCheckedChange={(checked) =>
                    setNotificationSettings({ ...notificationSettings, taskAssignments: checked })
                  }
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Weekly Summary</p>
                  <p className="text-sm text-muted-foreground">Receive weekly summary of church activities</p>
                </div>
                <Switch
                  checked={notificationSettings.weeklySummary}
                  onCheckedChange={(checked) =>
                    setNotificationSettings({ ...notificationSettings, weeklySummary: checked })
                  }
                />
              </div>
              <Button onClick={handleSaveNotifications} className="mt-4" disabled={!settingsSynced}>
                Save Notification Settings
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Push Notifications</CardTitle>
              <CardDescription>In-app notification preferences stored with church settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Desktop Notifications</p>
                  <p className="text-sm text-muted-foreground">Preference for desktop-style alerts in the app</p>
                </div>
                <Switch
                  checked={pushNotificationSettings.desktopEnabled}
                  onCheckedChange={(checked) =>
                    setPushNotificationSettings({ ...pushNotificationSettings, desktopEnabled: checked })
                  }
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Sound Alerts</p>
                  <p className="text-sm text-muted-foreground">Preference for sound when showing in-app alerts</p>
                </div>
                <Switch
                  checked={pushNotificationSettings.soundEnabled}
                  onCheckedChange={(checked) =>
                    setPushNotificationSettings({ ...pushNotificationSettings, soundEnabled: checked })
                  }
                />
              </div>
              <Button onClick={handleSavePush} disabled={!settingsSynced}>
                Save push preferences
              </Button>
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
                <Label>Email</Label>
                <Input
                  value={userForm.email}
                  onChange={(e) => {
                    setUserForm({ ...userForm, email: e.target.value });
                    setUserFieldErrors((p) => withoutFieldErrors(p, "email"));
                  }}
                  className={cn(userFieldErrors.email && "border-destructive")}
                />
                <FieldError message={userFieldErrors.email} />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>First name</Label>
                <Input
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
                <Label>Last name</Label>
                <Input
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
                <Label>Password</Label>
                <Input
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
                <Label>New password (optional)</Label>
                <Input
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
            <div className="flex items-center justify-between">
              <Label>Admin portal access</Label>
              <Switch
                checked={userForm.admin}
                onCheckedChange={(c) => {
                  setUserForm({ ...userForm, admin: c });
                  setUserFieldErrors((p) => withoutFieldErrors(p, "admin"));
                }}
              />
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
            <div>
              <Label>Linked person (optional)</Label>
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
                      {p.firstName} {p.lastName} ({p.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={userFieldErrors.personId} />
            </div>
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
    </div>
  );
}
