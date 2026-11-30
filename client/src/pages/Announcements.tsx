import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  MoreHorizontal,
  Megaphone,
  Edit,
  Trash2,
  AlertTriangle,
  Bell,
  Image,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { announcementsAPI, Announcement } from "@/api/announcements";
import { peopleAPI, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { uploadFile } from "@/api/uploads";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { announcementBodySchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { SectionShell } from "@/components/section/SectionShell";
import { LiquidMetalButton } from "@/components/effects/liquid-metal";

const priorityConfig = {
  normal: { label: "Normal", color: "bg-muted text-muted-foreground", icon: Bell },
  important: { label: "Important", color: "bg-warning/10 text-warning border-warning/20", icon: Megaphone },
  urgent: { label: "Urgent", color: "bg-destructive/10 text-destructive border-destructive/20", icon: AlertTriangle },
};

export default function Announcements() {
  const { canWrite } = useStaffAccess();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: "",
    message: "",
    priority: "normal" as "normal" | "important" | "urgent",
    imageUrl: "" as string | undefined,
  });
  const [editForm, setEditForm] = useState({
    title: "",
    message: "",
    priority: "normal" as "normal" | "important" | "urgent",
    imageUrl: "" as string | undefined,
  });
  const createFileRef = useRef<HTMLInputElement>(null);
  const editFileRef = useRef<HTMLInputElement>(null);
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({});
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data: announcementsData, isLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: () => announcementsAPI.getAll({ limit: 1000 }),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const announcements = announcementsData?.data || [];
  const featured = announcements[0];
  const rest = announcements.slice(1);
  const people = peopleData?.data || [];

  const getPersonById = (id: string) => people.find((p: { id: string }) => p.id === id);

  const createMutation = useMutation({
    mutationFn: (announcement: Partial<Announcement>) => announcementsAPI.create(announcement),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement created successfully");
      setCreateFieldErrors({});
      setIsCreateDialogOpen(false);
      setNewAnnouncement({ title: "", message: "", priority: "normal", imageUrl: undefined });
    },
    onError: () => toast.error("Failed to create announcement"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Announcement> }) =>
      announcementsAPI.update(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement updated");
      setEditFieldErrors({});
      setEditOpen(false);
      setEditing(null);
    },
    onError: () => toast.error("Update failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => announcementsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Deleted");
    },
    onError: () => toast.error("Delete failed"),
  });

  const openEdit = (a: Announcement) => {
    setEditing(a);
    setEditFieldErrors({});
    setEditForm({
      title: a.title,
      message: a.message,
      priority: a.priority,
      imageUrl: a.imageUrl,
    });
    setEditOpen(true);
  };

  const onPickCreateImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const url = await uploadFile(f, "announcement");
      setNewAnnouncement((p) => ({ ...p, imageUrl: url }));
      toast.success("Image uploaded");
    } catch {
      toast.error("Upload failed");
    }
  };

  const onPickEditImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const url = await uploadFile(f, "announcement");
      setEditForm((p) => ({ ...p, imageUrl: url }));
      toast.success("Image uploaded");
    } catch {
      toast.error("Upload failed");
    }
  };

  return (
    <SectionShell
      tone="editorial"
      title="Announcements"
      description="Share news and notices with the whole church family."
      action={
        canWrite("announcements") ? (
          <LiquidMetalButton
            type="button"
            size="sm"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setCreateFieldErrors({});
              setIsCreateDialogOpen(true);
            }}
          >
            New announcement
          </LiquidMetalButton>
        ) : undefined
      }
    >

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading bulletin…</p>
      ) : featured ? (
        <article className="announcement-feature group relative rounded-2xl p-6 md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Lead story</p>
          <div className="mt-3 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl leading-tight">{featured.title}</h2>
              <Badge variant="outline" className={cn("mt-2", priorityConfig[featured.priority].color)}>
                {priorityConfig[featured.priority].label}
              </Badge>
              <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{featured.message}</p>
              {featured.imageUrl ? (
                <img src={featured.imageUrl} alt="" className="mt-4 max-h-64 rounded-md border" />
              ) : null}
              <p className="mt-4 text-sm text-muted-foreground">{formatIst(featured.createdAt, "MMM d, yyyy 'at' h:mm a")}</p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(featured)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(featured.id)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </article>
      ) : (
        <p className="py-8 text-center text-muted-foreground">No announcements yet</p>
      )}

      <div className="space-y-3">
        {rest.map((announcement: Announcement) => {
          const author = announcement.createdBy ? getPersonById(announcement.createdBy) : undefined;
          const authorName = author ? `${author.firstName} ${author.lastName}` : announcement.createdByName || "";
          const authorInitials = authorName.split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
          const PriorityIcon = priorityConfig[announcement.priority].icon;

          return (
            <Card key={announcement.id} className="group transition-all duration-200 hover:shadow-card-hover">
              <CardContent className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                        announcement.priority === "urgent"
                          ? "bg-destructive/10"
                          : announcement.priority === "important"
                            ? "bg-warning/10"
                            : "bg-primary/10"
                      }`}
                    >
                      <PriorityIcon
                        className={`h-6 w-6 ${
                          announcement.priority === "urgent"
                            ? "text-destructive"
                            : announcement.priority === "important"
                              ? "text-warning"
                              : "text-primary"
                        }`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-lg">{announcement.title}</h3>
                        <Badge variant="outline" className={priorityConfig[announcement.priority].color}>
                          {priorityConfig[announcement.priority].label}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground mt-2">{announcement.message}</p>
                      {announcement.imageUrl && (
                        <img src={announcement.imageUrl} alt="" className="mt-3 max-h-48 rounded-md border" />
                      )}
                      <div className="flex items-center gap-4 mt-4">
                        {authorName && (
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarFallback className="bg-primary/10 text-primary text-xs">{authorInitials}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm text-muted-foreground">{authorName}</span>
                          </div>
                        )}
                        <span className="text-sm text-muted-foreground">
                          {formatIst(announcement.createdAt, "MMM d, yyyy 'at' h:mm a")}
                        </span>
                        {announcement.expiresAt && (
                          <span className="text-sm text-muted-foreground">
                            Expires: {formatIst(announcement.expiresAt, "MMM d")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="touch-menu-trigger h-8 w-8 transition-opacity">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => openEdit(announcement)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          toast.message("Reminder sent", { description: announcement.title });
                        }}
                      >
                        <Megaphone className="mr-2 h-4 w-4" />
                        Resend
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(announcement.id)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setCreateFieldErrors({});
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Announcement</DialogTitle>
            <DialogDescription>Create a new announcement to broadcast to all church members</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                placeholder="Announcement title"
                value={newAnnouncement.title}
                onChange={(e) => {
                  setNewAnnouncement({ ...newAnnouncement, title: e.target.value });
                  setCreateFieldErrors((p) => withoutFieldErrors(p, "title"));
                }}
                className={cn(createFieldErrors.title && "border-destructive")}
              />
              <FieldError message={createFieldErrors.title} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">Message</Label>
              <Textarea
                id="message"
                placeholder="Write your announcement message..."
                rows={4}
                value={newAnnouncement.message}
                onChange={(e) => {
                  setNewAnnouncement({ ...newAnnouncement, message: e.target.value });
                  setCreateFieldErrors((p) => withoutFieldErrors(p, "message"));
                }}
                className={cn(createFieldErrors.message && "border-destructive")}
              />
              <FieldError message={createFieldErrors.message} />
            </div>

            <div className="space-y-2">
              <Label>Priority</Label>
              <Select
                value={newAnnouncement.priority}
                onValueChange={(value: "normal" | "important" | "urgent") => {
                  setNewAnnouncement({ ...newAnnouncement, priority: value });
                  setCreateFieldErrors((p) => withoutFieldErrors(p, "priority"));
                }}
              >
                <SelectTrigger className={cn(createFieldErrors.priority && "border-destructive")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="important">Important</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={createFieldErrors.priority} />
            </div>

            <div className="space-y-2">
              <Label>Image (optional)</Label>
              <input ref={createFileRef} type="file" accept="image/*" className="hidden" onChange={onPickCreateImage} />
              <Button type="button" variant="outline" className="w-full" onClick={() => createFileRef.current?.click()}>
                <Image className="mr-2 h-4 w-4" />
                Upload image
              </Button>
              {newAnnouncement.imageUrl && (
                <p className="text-xs text-muted-foreground truncate">{newAnnouncement.imageUrl}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const body = {
                  title: newAnnouncement.title,
                  message: newAnnouncement.message,
                  priority: newAnnouncement.priority,
                  imageUrl: newAnnouncement.imageUrl,
                };
                const v = validateWithFields(announcementBodySchema, body);
                if (v.ok === false) {
                  setCreateFieldErrors(v.fieldErrors);
                  return;
                }
                setCreateFieldErrors({});
                createMutation.mutate(body);
              }}
            >
              <Megaphone className="mr-2 h-4 w-4" />
              Post Announcement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editOpen}
        onOpenChange={(open) => {
          setEditOpen(open);
          if (!open) setEditFieldErrors({});
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit announcement</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="announcements-title-1">Title</Label>
              <Input id="announcements-title-1"
                value={editForm.title}
                onChange={(e) => {
                  setEditForm({ ...editForm, title: e.target.value });
                  setEditFieldErrors((p) => withoutFieldErrors(p, "title"));
                }}
                className={cn(editFieldErrors.title && "border-destructive")}
              />
              <FieldError message={editFieldErrors.title} />
            </div>
            <div>
              <Label htmlFor="announcements-message-2">Message</Label>
              <Textarea id="announcements-message-2"
                rows={4}
                value={editForm.message}
                onChange={(e) => {
                  setEditForm({ ...editForm, message: e.target.value });
                  setEditFieldErrors((p) => withoutFieldErrors(p, "message"));
                }}
                className={cn(editFieldErrors.message && "border-destructive")}
              />
              <FieldError message={editFieldErrors.message} />
            </div>
            <div>
              <Label>Priority</Label>
              <Select
                value={editForm.priority}
                onValueChange={(value: "normal" | "important" | "urgent") => {
                  setEditForm({ ...editForm, priority: value });
                  setEditFieldErrors((p) => withoutFieldErrors(p, "priority"));
                }}
              >
                <SelectTrigger className={cn(editFieldErrors.priority && "border-destructive")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="important">Important</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={editFieldErrors.priority} />
            </div>
            <input ref={editFileRef} type="file" accept="image/*" className="hidden" onChange={onPickEditImage} />
            <Button type="button" variant="outline" onClick={() => editFileRef.current?.click()}>
              Replace image
            </Button>
            {editForm.imageUrl && <p className="text-xs truncate text-muted-foreground">{editForm.imageUrl}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!editing) return;
                const body = {
                  title: editForm.title,
                  message: editForm.message,
                  priority: editForm.priority,
                  imageUrl: editForm.imageUrl,
                };
                const v = validateWithFields(announcementBodySchema, body);
                if (v.ok === false) {
                  setEditFieldErrors(v.fieldErrors);
                  return;
                }
                setEditFieldErrors({});
                updateMutation.mutate({ id: editing.id, body });
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionShell>
  );
}
