import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Heart,
  MoreHorizontal,
  MessageCircle,
  CheckCircle,
  Clock,
  Send,
  Image,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { blessingsAPI, BlessingRequest } from "@/api/blessings";
import { peopleAPI } from "@/api/people";
import { uploadFile } from "@/api/uploads";
import { formatIst } from "@/utils/dateIst";
import { blessingReplySchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const statusConfig = {
  pending: { label: "Pending", color: "bg-warning/10 text-warning border-warning/20", icon: Clock },
  replied: { label: "Replied", color: "bg-info/10 text-info border-info/20", icon: MessageCircle },
  completed: { label: "Completed", color: "bg-success/10 text-success border-success/20", icon: CheckCircle },
};

export default function Blessings() {
  const [selectedRequest, setSelectedRequest] = useState<BlessingRequest | null>(null);
  const [isReplyDialogOpen, setIsReplyDialogOpen] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [replyImageUrl, setReplyImageUrl] = useState<string | undefined>();
  const [replyFieldErrors, setReplyFieldErrors] = useState<Record<string, string>>({});
  const replyFileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: blessingsData } = useQuery({
    queryKey: ["blessings"],
    queryFn: () => blessingsAPI.getAll({ limit: 1000 }),
  });

  const { data: peopleData } = useQuery({
    queryKey: ["people"],
    queryFn: () => peopleAPI.getAll({ limit: 1000 }),
  });

  const blessingRequests = blessingsData?.data || [];
  const people = peopleData?.data || [];

  const getPersonById = (id: string) => {
    return people.find((p: any) => p.id === id);
  };

  const pendingRequests = blessingRequests.filter((r: BlessingRequest) => r.status === "pending");
  const repliedRequests = blessingRequests.filter((r: BlessingRequest) => r.status === "replied");
  const completedRequests = blessingRequests.filter((r: BlessingRequest) => r.status === "completed");

  const replyMutation = useMutation({
    mutationFn: ({
      id,
      reply,
    }: {
      id: string;
      reply: { adminReply: string; adminReplyImageUrl?: string };
    }) => blessingsAPI.reply(id, reply),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blessings"] });
      toast.success("Reply sent successfully");
      setReplyFieldErrors({});
      setIsReplyDialogOpen(false);
      setReplyMessage("");
      setReplyImageUrl(undefined);
      setSelectedRequest(null);
    },
    onError: () => {
      toast.error("Failed to send reply");
    },
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => blessingsAPI.updateStatus(id, "completed"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blessings"] });
      toast.success("Marked complete");
    },
    onError: () => toast.error("Update failed"),
  });

  const handleReply = (request: BlessingRequest) => {
    setSelectedRequest(request);
    setReplyFieldErrors({});
    setReplyMessage("");
    setReplyImageUrl(undefined);
    setIsReplyDialogOpen(true);
  };

  const onReplyImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const url = await uploadFile(f, "blessing_reply");
      setReplyImageUrl(url);
      toast.success("Image uploaded");
    } catch {
      toast.error("Upload failed");
    }
  };

  const RequestCard = ({ request }: { request: BlessingRequest }) => {
    const person = getPersonById(request.personId);
    const repliedByPerson = request.repliedBy ? getPersonById(request.repliedBy) : null;
    const StatusIcon = statusConfig[request.status].icon;

    return (
      <Card className="group transition-all duration-200 hover:shadow-card-hover">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="bg-primary/10 text-primary">
                {person?.firstName[0]}{person?.lastName[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{person?.firstName} {person?.lastName}</h3>
                  <Badge variant="outline" className={statusConfig[request.status].color}>
                    <StatusIcon className="mr-1 h-3 w-3" />
                    {statusConfig[request.status].label}
                  </Badge>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {request.status === "pending" && (
                      <DropdownMenuItem onClick={() => handleReply(request)}>
                        <MessageCircle className="mr-2 h-4 w-4" />
                        Reply
                      </DropdownMenuItem>
                    )}
                    {request.status === "replied" && (
                      <DropdownMenuItem onClick={() => completeMutation.mutate(request.id)}>
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Mark Complete
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <p className="text-sm text-muted-foreground mt-1">
                {formatIst(request.createdAt, "MMMM d, yyyy 'at' h:mm a")}
              </p>

              {/* Request Message */}
              <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                <p className="text-sm font-medium mb-1">Prayer Request</p>
                <p className="text-muted-foreground">{request.requestMessage}</p>
                {request.requestImageUrl && (
                  <img src={request.requestImageUrl} alt="" className="mt-2 max-h-48 rounded-md border" />
                )}
              </div>

              {/* Admin Reply */}
              {request.adminReply && (
                <div className="mt-4 p-4 bg-primary/5 rounded-lg border-l-4 border-primary">
                  <div className="flex items-center gap-2 mb-2">
                    <p className="text-sm font-medium">Response</p>
                    {repliedByPerson && (
                      <span className="text-xs text-muted-foreground">
                        by {repliedByPerson.firstName} {repliedByPerson.lastName}
                      </span>
                    )}
                  </div>
                  <p className="text-muted-foreground">{request.adminReply}</p>
                  {request.adminReplyImageUrl && (
                    <img src={request.adminReplyImageUrl} alt="" className="mt-2 max-h-48 rounded-md border" />
                  )}
                  {request.repliedAt && (
                    <p className="text-xs text-muted-foreground mt-2">
                      {formatIst(request.repliedAt, "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  )}
                </div>
              )}

              {/* Action Button for Pending */}
              {request.status === "pending" && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => handleReply(request)}
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Send Response
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">Blessing Requests</h1>
          <p className="text-muted-foreground">
            Respond to prayer requests from church members
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/10">
                <Clock className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold">{pendingRequests.length}</p>
                <p className="text-sm text-muted-foreground">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-info/10">
                <MessageCircle className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-2xl font-bold">{repliedRequests.length}</p>
                <p className="text-sm text-muted-foreground">Replied</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10">
                <CheckCircle className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold">{completedRequests.length}</p>
                <p className="text-sm text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Requests Tabs */}
      <Tabs defaultValue="pending" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pending" className="relative">
            Pending
            {pendingRequests.length > 0 && (
              <Badge className="ml-2 h-5 w-5 p-0 flex items-center justify-center bg-warning text-warning-foreground">
                {pendingRequests.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="replied">Replied ({repliedRequests.length})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({completedRequests.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-4">
          {pendingRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Heart className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No pending blessing requests</p>
              </CardContent>
            </Card>
          ) : (
            pendingRequests.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))
          )}
        </TabsContent>

        <TabsContent value="replied" className="space-y-4">
          {repliedRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No replied requests
              </CardContent>
            </Card>
          ) : (
            repliedRequests.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))
          )}
        </TabsContent>

        <TabsContent value="completed" className="space-y-4">
          {completedRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No completed requests
              </CardContent>
            </Card>
          ) : (
            completedRequests.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Reply Dialog */}
      <Dialog
        open={isReplyDialogOpen}
        onOpenChange={(open) => {
          setIsReplyDialogOpen(open);
          if (!open) setReplyFieldErrors({});
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Respond to Blessing Request</DialogTitle>
            <DialogDescription>
              Send a response to {selectedRequest && getPersonById(selectedRequest.personId)?.firstName}'s prayer request
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4 py-4">
              {/* Original Request */}
              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm font-medium mb-2">Original Request</p>
                <p className="text-sm text-muted-foreground">{selectedRequest.requestMessage}</p>
              </div>

              {/* Reply Message */}
              <div className="space-y-2">
                <Label htmlFor="reply">Your Response</Label>
                <Textarea
                  id="reply"
                  placeholder="Write your response message..."
                  rows={4}
                  value={replyMessage}
                  onChange={(e) => {
                    setReplyMessage(e.target.value);
                    setReplyFieldErrors((p) => withoutFieldErrors(p, "adminReply"));
                  }}
                  className={cn(replyFieldErrors.adminReply && "border-destructive")}
                />
                <FieldError message={replyFieldErrors.adminReply} />
              </div>

              <div className="space-y-2">
                <Label>Image (optional)</Label>
                <input ref={replyFileRef} type="file" accept="image/*" className="hidden" onChange={onReplyImagePick} />
                <Button type="button" variant="outline" onClick={() => replyFileRef.current?.click()}>
                  <Image className="mr-2 h-4 w-4" />
                  Upload image
                </Button>
                {replyImageUrl && <p className="text-xs text-muted-foreground truncate">{replyImageUrl}</p>}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setReplyFieldErrors({});
                setIsReplyDialogOpen(false);
                setReplyMessage("");
                setReplyImageUrl(undefined);
                setSelectedRequest(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!selectedRequest) return;
                const reply = { adminReply: replyMessage, adminReplyImageUrl: replyImageUrl };
                const v = validateWithFields(blessingReplySchema, reply);
                if (v.ok === false) {
                  setReplyFieldErrors(v.fieldErrors);
                  return;
                }
                setReplyFieldErrors({});
                replyMutation.mutate({ id: selectedRequest.id, reply });
              }}
            >
              <Send className="mr-2 h-4 w-4" />
              Send Response
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
