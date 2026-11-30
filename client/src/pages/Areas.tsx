import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { areasAPI, Area } from "@/api/areas";
import { toast } from "sonner";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { SectionShell } from "@/components/section/SectionShell";

export default function Areas() {
  const { canWrite } = useStaffAccess();
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [selected, setSelected] = useState<Area | null>(null);
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["areas"],
    queryFn: () => areasAPI.getAll(),
  });

  const areas = data?.data || [];

  const saveMutation = useMutation({
    mutationFn: async () => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error("Area name is required");
      if (formMode === "create") {
        return areasAPI.create({ name: trimmed, isActive });
      }
      if (!selected) throw new Error("No area selected");
      return areasAPI.update(selected.id, { name: trimmed, isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["areas"] });
      toast.success(formMode === "create" ? "Area created" : "Area updated");
      setFormOpen(false);
      setSelected(null);
    },
    onError: (e: Error) => toast.error(e.message || "Save failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => areasAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["areas"] });
      toast.success("Area deleted");
    },
    onError: (e: Error) => toast.error(e.message || "Delete failed"),
  });

  const openCreate = () => {
    setFormMode("create");
    setSelected(null);
    setName("");
    setIsActive(true);
    setFormOpen(true);
  };

  const openEdit = (area: Area) => {
    setFormMode("edit");
    setSelected(area);
    setName(area.name);
    setIsActive(area.isActive);
    setFormOpen(true);
  };

  return (
    <SectionShell
      tone="directory"
      title="Areas"
      description="Manage geographic or ministry areas assigned to people"
      action={
        canWrite("areas") ? (
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Add area
          </Button>
        ) : undefined
      }
    >

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            All areas ({areas.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {areas.length === 0 ? (
            <p className="text-sm text-muted-foreground">No areas yet. Add one to assign people.</p>
          ) : (
            areas.map((area) => (
              <div
                key={area.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{area.name}</span>
                  <Badge variant={area.isActive ? "default" : "secondary"}>
                    {area.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  {canWrite("areas") && (
                  <Button variant="outline" size="sm" onClick={() => openEdit(area)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  )}
                  {canWrite("areas") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive"
                    onClick={() => {
                      if (confirm(`Delete area "${area.name}"?`)) {
                        deleteMutation.mutate(area.id);
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{formMode === "create" ? "Add area" : "Edit area"}</DialogTitle>
            <DialogDescription>People can be assigned to an area from the People screen</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="areas-name-1">Name</Label>
              <Input id="areas-name-1" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="area-active"
                checked={isActive}
                onCheckedChange={(c) => setIsActive(c === true)}
              />
              <Label htmlFor="area-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
