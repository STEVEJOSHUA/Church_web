import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Download, ShieldCheck, KeyRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { peopleAPI } from "@/api/people";
import { useAuth } from "@/hooks/useAuth";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { userProfileUpdateSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { QueryState } from "@/components/QueryState";
import { FormSkeleton } from "@/components/PageSkeletons";
import { SectionShell } from "@/components/section/SectionShell";
import { DeviceCard } from "@/components/AppControls";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";

export default function UserProfile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    mobilePhone: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const personId = user?.personId || localStorage.getItem("person_id") || "";
  const personQuery = useQuery({
    queryKey: ["person", personId],
    queryFn: () => peopleAPI.getById(personId || ""),
    enabled: !!personId,
  });
  const personData = personQuery.data;

  const person = personData?.data;

  useEffect(() => {
    if (!person) return;
    setFormData({
      firstName: person.firstName || "",
      lastName: person.lastName || "",
      email: person.email || "",
      phone: person.phone || "",
      mobilePhone: person.mobilePhone || "",
    });
  }, [person]);

  const updateMutation = useMutation({
    mutationFn: (data: Record<string, string>) => peopleAPI.update(personId || "", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["person", personId] });
      toast.success("Profile updated successfully");
      setFieldErrors({});
      setIsEditing(false);
    },
    onError: () => {
      toast.error("Failed to update profile");
    },
  });

  const handleSave = () => {
    const v = validateWithFields(userProfileUpdateSchema, formData);
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    updateMutation.mutate(formData);
  };

  const downloadCertificate = async () => {
    try {
      const blob = await peopleAPI.downloadBaptismCertificate(personId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `baptism-certificate-${person?.lastName || "member"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed");
    }
  };

  if (!person) {
    return (
      <SectionShell tone="directory" title="Profile">
        <QueryState
          isLoading={personQuery.isLoading}
          isError={personQuery.isError}
          onRetry={() => personQuery.refetch()}
          skeleton={<FormSkeleton />}
          isEmpty={!personQuery.isLoading}
          emptyTitle="Profile unavailable"
        >
          {null}
        </QueryState>
      </SectionShell>
    );
  }

  return (
    <SectionShell
      tone="directory"
      title="My Profile"
      description="View and edit your personal information"
      action={
        !isEditing ? (
          <Button
            onClick={() => {
              setFieldErrors({});
              setIsEditing(true);
            }}
          >
            Edit Profile
          </Button>
        ) : undefined
      }
    >

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Avatar className="h-20 w-20">
              {person.avatar ? <AvatarImage src={person.avatar} alt="" /> : null}
              <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                {person.firstName[0]}
                {person.lastName[0]}
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-2xl font-display">
                {person.firstName} {person.lastName}
              </CardTitle>
              <p className="text-muted-foreground">{person.email}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label>First Name</Label>
              {isEditing ? (
                <>
                  <Input
                    value={formData.firstName}
                    onChange={(e) => {
                      setFormData({ ...formData, firstName: e.target.value });
                      setFieldErrors((p) => withoutFieldErrors(p, "firstName"));
                    }}
                    className={cn(fieldErrors.firstName && "border-destructive")}
                  />
                  <FieldError message={fieldErrors.firstName} />
                </>
              ) : (
                <p className="text-sm">{person.firstName}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Last Name</Label>
              {isEditing ? (
                <>
                  <Input
                    value={formData.lastName}
                    onChange={(e) => {
                      setFormData({ ...formData, lastName: e.target.value });
                      setFieldErrors((p) => withoutFieldErrors(p, "lastName"));
                    }}
                    className={cn(fieldErrors.lastName && "border-destructive")}
                  />
                  <FieldError message={fieldErrors.lastName} />
                </>
              ) : (
                <p className="text-sm">{person.lastName}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              {isEditing ? (
                <>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      setFieldErrors((p) => withoutFieldErrors(p, "email"));
                    }}
                    className={cn(fieldErrors.email && "border-destructive")}
                  />
                  <FieldError message={fieldErrors.email} />
                </>
              ) : (
                <p className="text-sm">{person.email}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              {isEditing ? (
                <>
                  <Input
                    value={formData.phone}
                    onChange={(e) => {
                      setFormData({ ...formData, phone: e.target.value });
                      setFieldErrors((p) => withoutFieldErrors(p, "phone"));
                    }}
                    className={cn(fieldErrors.phone && "border-destructive")}
                  />
                  <FieldError message={fieldErrors.phone} />
                </>
              ) : (
                <p className="text-sm">{person.phone}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Mobile Phone</Label>
              {isEditing ? (
                <>
                  <Input
                    value={formData.mobilePhone}
                    onChange={(e) => {
                      setFormData({ ...formData, mobilePhone: e.target.value });
                      setFieldErrors((p) => withoutFieldErrors(p, "mobilePhone"));
                    }}
                    className={cn(fieldErrors.mobilePhone && "border-destructive")}
                  />
                  <FieldError message={fieldErrors.mobilePhone} />
                </>
              ) : (
                <p className="text-sm">{person.mobilePhone || "—"}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Birth Date</Label>
              <p className="text-sm">{person.birthDate ? formatIst(person.birthDate, "MMMM d, yyyy") : "Not added yet"}</p>
            </div>
            {person.maritalStatus === "married" && person.weddingDate && (
              <div className="space-y-2">
                <Label>Wedding Date</Label>
                <p className="text-sm">{formatIst(person.weddingDate, "MMMM d, yyyy")}</p>
              </div>
            )}
            <div className="space-y-2">
              <Label>Gender</Label>
              <p className="text-sm capitalize">{person.gender}</p>
            </div>
            <div className="space-y-2">
              <Label>Marital Status</Label>
              <p className="text-sm capitalize">{person.maritalStatus}</p>
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <p className="text-sm">
                {person.address.street}
                <br />
                {person.address.city}, {person.address.state} {person.address.zip}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Join Date</Label>
              <p className="text-sm">{formatIst(person.joinDate, "MMMM d, yyyy")}</p>
            </div>
          </div>

          {person.baptismCertificate && (
            <div className="rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="font-medium">Baptism certificate</p>
                <p className="text-sm text-muted-foreground">Available for download</p>
              </div>
              <Button type="button" variant="outline" onClick={downloadCertificate}>
                <Download className="mr-2 h-4 w-4" />
                Download certificate
              </Button>
            </div>
          )}

          {isEditing && (
            <div className="flex gap-2">
              <Button onClick={handleSave}>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setFieldErrors({});
                  setIsEditing(false);
                }}
              >
                Cancel
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">This device</CardTitle>
          </CardHeader>
          <CardContent>
            <DeviceCard />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">How you sign in</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p>
                Sign in with a one-time code sent to your mobile number or email, or with your mobile number or email and your password.
              </p>
            </div>
            <p>Keep your email address above up to date so you can always receive your code. Never share a code with anyone, including church staff.</p>
            <Button type="button" variant="outline" onClick={() => setPasswordOpen(true)}>
              <KeyRound className="mr-2 h-4 w-4" />
              Change password
            </Button>
            <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
          </CardContent>
        </Card>
      </div>
    </SectionShell>
  );
}
