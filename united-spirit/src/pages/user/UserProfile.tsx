import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { User, Mail, Phone, Calendar, MapPin, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { peopleAPI } from "@/api/people";
import { useAuth } from "@/hooks/useAuth";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { userProfileUpdateSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";

export default function UserProfile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    mobilePhone: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const personId = user?.personId || localStorage.getItem("person_id") || "";
  const { data: personData } = useQuery({
    queryKey: ["person", personId],
    queryFn: () => peopleAPI.getById(personId || ""),
    enabled: !!personId,
  });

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
  }, [person?.id]);

  const updateMutation = useMutation({
    mutationFn: (data: any) => peopleAPI.update(personId || "", data),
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

  if (!person) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold font-display text-foreground">Profile</h1>
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-muted-foreground">Loading profile...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">My Profile</h1>
          <p className="text-muted-foreground">View and edit your personal information</p>
        </div>
        {!isEditing && (
          <Button
            onClick={() => {
              setFieldErrors({});
              setIsEditing(true);
            }}
          >
            Edit Profile
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <Avatar className="h-20 w-20">
              <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                {person.firstName[0]}{person.lastName[0]}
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
          <div className="grid gap-6 md:grid-cols-2">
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
              <p className="text-sm">{formatIst(person.birthDate, "MMMM d, yyyy")}</p>
            </div>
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
                {person.address.street}<br />
                {person.address.city}, {person.address.state} {person.address.zip}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Join Date</Label>
              <p className="text-sm">{formatIst(person.joinDate, "MMMM d, yyyy")}</p>
            </div>
          </div>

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
    </div>
  );
}

