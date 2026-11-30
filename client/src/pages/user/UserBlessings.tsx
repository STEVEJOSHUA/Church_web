import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Send, CheckCircle, Clock, MessageCircle, Image } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { blessingsAPI } from "@/api/blessings";
import { uploadFile } from "@/api/uploads";
import { formatIst } from "@/utils/dateIst";
import { toast } from "sonner";
import { blessingRequestSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { SectionShell } from "@/components/section/SectionShell";

export default function UserBlessings() {
  const [requestMessage, setRequestMessage] = useState("");
  const [requestImageUrl, setRequestImageUrl] = useState<string | undefined>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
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
    <SectionShell
      tone="inbox"
      title="My blessings"
      description="Share a prayer or blessing request. Your pastors will reply here."
      action={
        <Button type="button" variant="outline" onClick={() => composerRef.current?.focus()}>
          Write a request
        </Button>
      }
    >
      <Card id="blessing-composer">
        <CardHeader>
          <CardTitle className="font-display text-lg">New prayer request</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="message">Request</Label>
            <Textarea
              ref={composerRef}
              id="message"
              placeholder="What can we pray for?"
              value={requestMessage}
              onChange={(e) => {
                setRequestMessage(e.target.value);
                setFieldErrors((p) => withoutFieldErrors(p, "requestMessage"));
              }}
              rows={4}
              className={cn(fieldErrors.requestMessage && "border-destructive")}
            />
            <FieldError message={fieldErrors.requestMessage} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Image className="mr-2 h-4 w-4" />
              Image
            </Button>
            {requestImageUrl ? <p className="max-w-[12rem] truncate text-xs text-muted-foreground">{requestImageUrl}</p> : null}
            <Button className="ml-auto" onClick={handleSubmit} disabled={createMutation.isPending}>
              <Send className="mr-2 h-4 w-4" />
              Submit
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {blessings.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Your requests will appear here after you submit.</p>
        ) : (
          blessings.map((blessing) => (
            <Card key={blessing.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="font-display text-lg">Prayer Request</CardTitle>
                  <Badge
                    variant={
                      blessing.status === "completed" ? "default" : blessing.status === "replied" ? "secondary" : "outline"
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
                <p className="whitespace-pre-wrap text-muted-foreground">{blessing.requestMessage}</p>
                {blessing.requestImageUrl && (
                  <img src={blessing.requestImageUrl} alt="Request" className="w-full max-w-md rounded-lg" />
                )}
                {blessing.adminReply && (
                  <div className="rounded-lg border bg-muted/50 p-4">
                    <p className="mb-2 text-sm font-medium">Response</p>
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">{blessing.adminReply}</p>
                    {blessing.adminReplyImageUrl && (
                      <img src={blessing.adminReplyImageUrl} alt="Response" className="mt-2 w-full max-w-md rounded-lg" />
                    )}
                    {blessing.repliedAt && (
                      <p className="mt-2 text-xs text-muted-foreground">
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
    </SectionShell>
  );
}
