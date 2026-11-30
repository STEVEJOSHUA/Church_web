import { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { householdsAPI } from "@/api/households";
import { peopleAPI, Person, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { SectionShell } from "@/components/section/SectionShell";
import { istCalendarDateString } from "@/utils/dateIst";

export default function Marriage() {
  const { canWrite } = useStaffAccess();
  const [personId, setPersonId] = useState("");
  const [spouseMode, setSpouseMode] = useState<"existing" | "new">("existing");
  const [spousePersonId, setSpousePersonId] = useState("");
  const [weddingDate, setWeddingDate] = useState(istCalendarDateString());
  const [newSpouse, setNewSpouse] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    birthDate: "1990-01-01",
    gender: "female" as Person["gender"],
    maritalStatus: "single" as Person["maritalStatus"],
    role: "spouse" as Person["role"],
    street: "",
    city: "",
    state: "",
    zip: "",
    joinDate: istCalendarDateString(),
  });

  const queryClient = useQueryClient();
  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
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
  const unmarriedPeople = people.filter((p) => p.maritalStatus !== "married");
  const spouseCandidates = unmarriedPeople.filter((p) => p.id !== personId);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!personId) throw new Error("Select a person");
      if (!weddingDate) throw new Error("Wedding date is required");
      if (spouseMode === "existing") {
        if (!spousePersonId) throw new Error("Select the spouse from the directory");
        return householdsAPI.fromMarriage({ personId, spousePersonId, weddingDate });
      }
      const payload = {
        firstName: newSpouse.firstName.trim(),
        lastName: newSpouse.lastName.trim(),
        email: newSpouse.email.trim(),
        phone: newSpouse.phone.trim(),
        birthDate: newSpouse.birthDate,
        gender: newSpouse.gender,
        maritalStatus: newSpouse.maritalStatus,
        role: newSpouse.role,
        groups: [] as string[],
        address: {
          street: newSpouse.street,
          city: newSpouse.city,
          state: newSpouse.state,
          zip: newSpouse.zip,
        },
        joinDate: newSpouse.joinDate,
        isActive: true,
      };
      return householdsAPI.fromMarriage({ personId, newSpouse: payload, weddingDate });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["people"] });
      queryClient.invalidateQueries({ queryKey: ["households"] });
      queryClient.invalidateQueries({ queryKey: ["familyTree"] });
      toast.success("Household created from marriage");
      setPersonId("");
      setSpousePersonId("");
      setSpouseMode("existing");
    },
    onError: (e: Error) => toast.error(e.message || "Request failed"),
  });

  return (
    <SectionShell
      tone="family"
      title="Marriage"
      description="Record a wedding. The couple is moved into a new household together."
    >

      <Card>
        <CardHeader>
          <CardTitle>Create household from marriage</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Person</Label>
            <Select
              value={personId || undefined}
              onValueChange={(v) => {
                setPersonId(v);
                setSpousePersonId("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select person (not married)" />
              </SelectTrigger>
              <SelectContent position="popper" className="z-[100]">
                {unmarriedPeople.length === 0 ? (
                  <SelectItem value="__none__" disabled>
                    No unmarried people available
                  </SelectItem>
                ) : (
                  unmarriedPeople.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.firstName} {p.lastName}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="marriage-wedding-date-1">Wedding date</Label>
            <Input id="marriage-wedding-date-1" type="date" value={weddingDate} onChange={(e) => setWeddingDate(e.target.value)} />
          </div>

          <div>
            <Label>Spouse</Label>
            <Select
              value={spouseMode}
              onValueChange={(v) => setSpouseMode(v as "existing" | "new")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="z-[100]">
                <SelectItem value="existing">Existing person</SelectItem>
                <SelectItem value="new">New person</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {spouseMode === "existing" ? (
            <div>
              <Label>Spouse in directory</Label>
              <Select value={spousePersonId || undefined} onValueChange={setSpousePersonId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select spouse" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[100]">
                  {spouseCandidates.length === 0 ? (
                    <SelectItem value="__none2__" disabled>
                      No eligible spouse in directory
                    </SelectItem>
                  ) : (
                    spouseCandidates.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.firstName} {p.lastName}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="grid gap-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <Label htmlFor="marriage-first-name-2">First name</Label>
                  <Input id="marriage-first-name-2"
                    value={newSpouse.firstName}
                    onChange={(e) => setNewSpouse((s) => ({ ...s, firstName: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="marriage-last-name-3">Last name</Label>
                  <Input id="marriage-last-name-3"
                    value={newSpouse.lastName}
                    onChange={(e) => setNewSpouse((s) => ({ ...s, lastName: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="marriage-email-4">Email</Label>
                <Input id="marriage-email-4"
                  type="email"
                  value={newSpouse.email}
                  onChange={(e) => setNewSpouse((s) => ({ ...s, email: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="marriage-phone-5">Phone</Label>
                <Input id="marriage-phone-5"
                  value={newSpouse.phone}
                  onChange={(e) => setNewSpouse((s) => ({ ...s, phone: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="marriage-birth-date-6">Birth date</Label>
                <Input id="marriage-birth-date-6"
                  type="date"
                  value={newSpouse.birthDate}
                  onChange={(e) => setNewSpouse((s) => ({ ...s, birthDate: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <Label>Gender</Label>
                  <Select
                    value={newSpouse.gender}
                    onValueChange={(v) =>
                      setNewSpouse((s) => ({ ...s, gender: v as Person["gender"] }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" className="z-[100]">
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Role</Label>
                  <Select
                    value={newSpouse.role}
                    onValueChange={(v) =>
                      setNewSpouse((s) => ({ ...s, role: v as Person["role"] }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" className="z-[100]">
                      <SelectItem value="spouse">Spouse</SelectItem>
                      <SelectItem value="head">Head</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <Label htmlFor="marriage-street-7">Street</Label>
                  <Input id="marriage-street-7"
                    value={newSpouse.street}
                    onChange={(e) => setNewSpouse((s) => ({ ...s, street: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="marriage-city-8">City</Label>
                  <Input id="marriage-city-8"
                    value={newSpouse.city}
                    onChange={(e) => setNewSpouse((s) => ({ ...s, city: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <Label htmlFor="marriage-state-9">State</Label>
                  <Input id="marriage-state-9"
                    value={newSpouse.state}
                    onChange={(e) => setNewSpouse((s) => ({ ...s, state: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="marriage-zip-10">ZIP</Label>
                  <Input id="marriage-zip-10"
                    value={newSpouse.zip}
                    onChange={(e) => setNewSpouse((s) => ({ ...s, zip: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          )}

          {canWrite("households") && (
          <Button
            type="button"
            onClick={() => submitMutation.mutate()}
            disabled={submitMutation.isPending}
          >
            Create household
          </Button>
          )}
        </CardContent>
      </Card>
    </SectionShell>
  );
}
