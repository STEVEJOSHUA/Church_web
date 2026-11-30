import { useState, useRef, useEffect } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { blessingsAPI, BlessingRequest } from "@/api/blessings";
import { peopleAPI, PEOPLE_DIRECTORY_LIST_PARAMS } from "@/api/people";
import { uploadFile } from "@/api/uploads";
import { formatIst } from "@/utils/dateIst";
import { blessingReplySchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { SectionShell } from "@/components/section/SectionShell";

const EMPTY_LIST: never[] = [];

const statusConfig = {
  pending: { label: "Pending", color: "bg-warning/10 text-warning border-warning/20", icon: Clock },
  replied: { label: "Replied", color: "bg-info/10 text-info border-info/20", icon: MessageCircle },
  completed: { label: "Completed", color: "bg-success/10 text-success border-success/20", icon: CheckCircle },
};

export default function Blessings() {
  const { canWrite } = useStaffAccess();
  const [selectedRequest, setSelectedRequest] = useState<BlessingRequest | null>(null);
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
    queryKey: ["people", "list", PEOPLE_DIRECTORY_LIST_PARAMS],
    queryFn: () => peopleAPI.getAll({ ...PEOPLE_DIRECTORY_LIST_PARAMS }),
  });

  const blessingRequests = blessingsData?.data ?? EMPTY_LIST;
  const people = peopleData?.data || [];

  const getPersonById = (id: string) => {
    return people.find((p) => p.id === id);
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
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["blessings"] });
      const previous = queryClient.getQueryData<{ success: boolean; data: BlessingRequest[] }>(["blessings"]);
      queryClient.setQueryData(["blessings"], (old: { success: boolean; data: BlessingRequest[] } | undefined) => {
        if (!old?.data) return old;
        return { ...old, data: old.data.map((r) => (r.id === id ? { ...r, status: "completed" as const } : r)) };
      });
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["blessings"], ctx.previous);
      toast.error("Update failed");
    },
    onSuccess: () => toast.success("Marked complete"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["blessings"] }),
  });

  const handleReply = (request: BlessingRequest) => {
    setSelectedRequest(request);
    setReplyFieldErrors({});
    setReplyMessage("");
    setReplyImageUrl(undefined);
  };

  useEffect(() => {
    setSelectedRequest((current) => {
      const still = current ? blessingRequests.find((r: BlessingRequest) => r.id === current.id) : null;
      if (still) return still;
      const isNarrow = typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;
      if (isNarrow) return null;
      return (
        blessingRequests.find((r: BlessingRequest) => r.status === "pending") ||
        blessingRequests.find((r: BlessingRequest) => r.status === "replied") ||
        blessingRequests[0] ||
        null
      );
    });
  }, [blessingRequests]);

  const sendReply = () => {
    if (!selectedRequest) return;
    const reply = { adminReply: replyMessage, adminReplyImageUrl: replyImageUrl };
    const v = validateWithFields(blessingReplySchema, reply);
    if (v.ok === false) {
      setReplyFieldErrors(v.fieldErrors);
      return;
    }
    setReplyFieldErrors({});
    replyMutation.mutate({ id: selectedRequest.id, reply });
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
                    <Button variant="ghost" size="icon" className="touch-menu-trigger h-8 w-8 transition-opacity">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {canWrite("blessings") && request.status === "pending" && (
                      <DropdownMenuItem onClick={() => handleReply(request)}>
                        <MessageCircle className="mr-2 h-4 w-4" />
                        Reply
                      </DropdownMenuItem>
                    )}
                    {canWrite("blessings") && request.status === "replied" && (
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

              <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                <p className="text-sm font-medium mb-1">Prayer Request</p>
                <p className="text-muted-foreground">{request.requestMessage}</p>
                {request.requestImageUrl && (
                  <img src={request.requestImageUrl} alt="" className="mt-2 max-h-48 rounded-md border" />
                )}
              </div>

              {request.adminReply && (
                <div className="mt-4 p-4 bg-primary/5 rounded-lg border-l-4 border-primary">
                  <div className="flex items-center gap-2 mb-2">
                    <p className="text-sm font-medium">Response</p>
                    {(repliedByPerson || request.repliedByName) && (
                      <span className="text-xs text-muted-foreground">
                        by {repliedByPerson ? `${repliedByPerson.firstName} ${repliedByPerson.lastName}` : request.repliedByName}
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

              {canWrite("blessings") && request.status === "replied" && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => completeMutation.mutate(request.id)}
                >
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Mark complete
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <SectionShell
      tone="inbox"
      title="Blessing requests"
      description="Read prayer and blessing requests and reply with care."
    >
      <div className="blessing-inbox" data-open={selectedRequest ? "true" : "false"}>
        <Card className="inbox-list overflow-hidden">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="font-display text-sm">Inbox</p>
            <Badge variant="secondary">{pendingRequests.length} pending</Badge>
          </div>
          <div className="blessing-thread">
            {blessingRequests.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                <Heart className="mx-auto mb-3 h-8 w-8" />
                No blessing requests yet
              </div>
            ) : (
              [...pendingRequests, ...repliedRequests, ...completedRequests].map((request) => {
                const person = getPersonById(request.personId);
                const active = selectedRequest?.id === request.id;
                return (
                  <button
                    key={request.id}
                    type="button"
                    onClick={() => handleReply(request)}
                    className={cn(
                      "flex w-full items-start gap-3 border-b px-4 py-3 text-left transition-colors hover:bg-muted/50",
                      active && "bg-primary/5"
                    )}
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-primary/10 text-xs text-primary">
                        {person?.firstName[0]}
                        {person?.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium">
                          {person?.firstName} {person?.lastName}
                        </p>
                        <Badge variant="outline" className={cn("shrink-0 text-[10px]", statusConfig[request.status].color)}>
                          {statusConfig[request.status].label}
                        </Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{request.requestMessage}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        <div className="inbox-detail space-y-4">
          {selectedRequest ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2 lg:hidden"
                onClick={() => setSelectedRequest(null)}
              >
                Back to inbox
              </Button>
              <RequestCard request={selectedRequest} />
              {canWrite("blessings") && selectedRequest.status === "pending" ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="font-display text-lg">Reply here</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Textarea
                      id="reply"
                      placeholder="Write a pastoral response…"
                      rows={5}
                      value={replyMessage}
                      onChange={(e) => {
                        setReplyMessage(e.target.value);
                        setReplyFieldErrors((p) => withoutFieldErrors(p, "adminReply"));
                      }}
                      className={cn(replyFieldErrors.adminReply && "border-destructive")}
                    />
                    <FieldError message={replyFieldErrors.adminReply} />
                    <div className="flex flex-wrap items-center gap-2">
                      <input ref={replyFileRef} type="file" accept="image/*" className="hidden" onChange={onReplyImagePick} />
                      <Button type="button" variant="outline" size="sm" onClick={() => replyFileRef.current?.click()}>
                        <Image className="mr-2 h-4 w-4" />
                        Image
                      </Button>
                      {replyImageUrl ? <p className="max-w-[12rem] truncate text-xs text-muted-foreground">{replyImageUrl}</p> : null}
                      <Button className="ml-auto" onClick={sendReply} disabled={replyMutation.isPending}>
                        <Send className="mr-2 h-4 w-4" />
                        Send response
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </>
          ) : (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                Select a request to read and reply.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </SectionShell>
  );
}

