import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, Send, CheckCircle, Clock, MessageCircle, Image } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { blessingsAPI } from "@/api/blessings";
import { uploadFile } from "@/api/uploads";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { blessingRequestSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";

export default function UserBlessings() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requestImageUrl, setRequestImageUrl] = useState<string | undefined>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: blessingsData } = useQuery({
    queryKey: ["blessings"],
    queryFn: () => blessingsAPI.getAll(),
  });

  const blessings = blessingsData?.data || [];

  const createMutation = useMutation({
    mutationFn: (blessing: { requestMessage: string; requestImageUrl?: string }) => blessingsAPI.create(blessing),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blessings"] });
      toast.success("Blessing request submitted successfully");
      setFieldErrors({});
      setIsCreateDialogOpen(false);
      setRequestMessage("");
      setRequestImageUrl(undefined);
    },
    onError: () => {
      toast.error("Failed to submit blessing request");
    },
  });

  const handleSubmit = () => {
    const body = { requestMessage, requestImageUrl };
    const v = validateWithFields(blessingRequestSchema, body);
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    createMutation.mutate(body);
  };

  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const url = await uploadFile(f, "blessing_request");
      setRequestImageUrl(url);
      toast.success("Image uploaded");
    } catch {
      toast.error("Upload failed");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">My Blessings</h1>
          <p className="text-muted-foreground">Submit prayer requests and view responses</p>
        </div>
        <Button
          onClick={() => {
            setFieldErrors({});
            setIsCreateDialogOpen(true);
          }}
        >
          <Heart className="mr-2 h-4 w-4" />
          New Request
        </Button>
      </div>

      <div className="space-y-4">
        {blessings.length === 0 ? (
          <Card>
            <CardContent className="p-6">
              <p className="text-center text-muted-foreground">No blessing requests yet</p>
            </CardContent>
          </Card>
        ) : (
          blessings.map((blessing: any) => (
            <Card key={blessing.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg font-display">Prayer Request</CardTitle>
                  <Badge
                    variant={
                      blessing.status === "completed" ? "default" :
                      blessing.status === "replied" ? "secondary" : "outline"
                    }
                  >
                    {blessing.status === "pending" && (
                      <>
                        <Clock className="mr-1 h-3 w-3" />
                        Pending
                      </>
                    )}
                    {blessing.status === "replied" && (
                      <>
                        <MessageCircle className="mr-1 h-3 w-3" />
                        Replied
                      </>
                    )}
                    {blessing.status === "completed" && (
                      <>
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Completed
                      </>
                    )}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground whitespace-pre-wrap">{blessing.requestMessage}</p>
                {blessing.requestImageUrl && (
                  <img
                    src={blessing.requestImageUrl}
                    alt="Request"
                    className="rounded-lg w-full max-w-md"
                  />
                )}
                {blessing.adminReply && (
                  <div className="rounded-lg border p-4 bg-muted/50">
                    <p className="text-sm font-medium mb-2">Admin Response:</p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {blessing.adminReply}
                    </p>
                    {blessing.adminReplyImageUrl && (
                      <img
                        src={blessing.adminReplyImageUrl}
                        alt="Response"
                        className="mt-2 rounded-lg w-full max-w-md"
                      />
                    )}
                    {blessing.repliedAt && (
                      <p className="text-xs text-muted-foreground mt-2">
                        {formatIst(blessing.repliedAt, "MMMM d, yyyy 'at' h:mm a")}
                      </p>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Submitted {formatIst(blessing.createdAt, "MMMM d, yyyy 'at' h:mm a")}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setFieldErrors({});
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Prayer Request</DialogTitle>
            <DialogDescription>
              Share your prayer request with the church leadership
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="message">Request Message</Label>
              <Textarea
                id="message"
                placeholder="Enter your prayer request..."
                value={requestMessage}
                onChange={(e) => {
                  setRequestMessage(e.target.value);
                  setFieldErrors((p) => withoutFieldErrors(p, "requestMessage"));
                }}
                rows={6}
                className={cn(fieldErrors.requestMessage && "border-destructive")}
              />
              <FieldError message={fieldErrors.requestMessage} />
            </div>
            <div className="space-y-2">
              <Label>Image (optional)</Label>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
              <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
                <Image className="mr-2 h-4 w-4" />
                Upload image
              </Button>
              {requestImageUrl && <p className="text-xs text-muted-foreground truncate">{requestImageUrl}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>
              <Send className="mr-2 h-4 w-4" />
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

