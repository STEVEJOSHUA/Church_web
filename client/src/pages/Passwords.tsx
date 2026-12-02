import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Eye, EyeOff, KeyRound, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { passwordsAPI, PasswordRow } from "@/api/users";
import { SectionShell } from "@/components/section/SectionShell";
import { QueryState } from "@/components/QueryState";
import { CardListSkeleton } from "@/components/PageSkeletons";
import { formatIst } from "@/utils/dateIst";

const ROLE_LABEL: Record<PasswordRow["role"], string> = { admin: "Admin", volunteer: "Volunteer", member: "Member" };
const ACTION_LABEL = { view: "viewed the password of", reset: "reset the password of", generate: "created a password for" } as const;

function fullName(row: PasswordRow) {
  return row.displayName || `${row.firstName} ${row.lastName}`.trim();
}

export default function Passwords() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState<Record<string, string>>({});
  const [resetTarget, setResetTarget] = useState<PasswordRow | null>(null);

  const listQuery = useQuery({ queryKey: ["passwords"], queryFn: () => passwordsAPI.list() });
  const logQuery = useQuery({ queryKey: ["passwords", "log"], queryFn: () => passwordsAPI.log() });
  const rows = useMemo(() => listQuery.data?.data ?? [], [listQuery.data]);
  const missing = rows.filter((r) => !r.hasPassword).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => [fullName(r), r.mobile, r.email || ""].some((v) => v.toLowerCase().includes(q)));
  }, [rows, search]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["passwords"] });
  };

  const reveal = useMutation({
    mutationFn: (id: string) => passwordsAPI.reveal(id),
    onSuccess: (res) => {
      const { userId, password } = res.data;
      if (!password) {
        toast.info("This account has no password yet.");
        return;
      }
      setShown((s) => ({ ...s, [userId]: password }));
      queryClient.invalidateQueries({ queryKey: ["passwords", "log"] });
    },
    onError: (err: Error) => toast.error(err.message || "Could not show the password"),
  });

  const reset = useMutation({
    mutationFn: (id: string) => passwordsAPI.reset(id),
    onSuccess: (res) => {
      setShown((s) => ({ ...s, [res.data.userId]: res.data.password || "" }));
      toast.success("New temporary password created");
      setResetTarget(null);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message || "Could not reset the password"),
  });

  const generate = useMutation({
    mutationFn: () => passwordsAPI.generateMissing(),
    onSuccess: (res) => {
      toast.success(res.message);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message || "Could not create passwords"),
  });

  const hide = (id: string) =>
    setShown((s) => {
      const next = { ...s };
      delete next[id];
      return next;
    });

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Password copied");
    } catch {
      toast.error("Could not copy. Select the password and copy it instead.");
    }
  };

  return (
    <SectionShell
      tone="directory"
      title="Passwords"
      description="Sign-in passwords for every account. Only administrators can open this page, and every password shown or reset is recorded below."
      action={
        missing > 0 ? (
          <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
            <KeyRound className="mr-2 h-4 w-4" />
            {generate.isPending ? "Creating..." : `Create passwords for ${missing} account${missing === 1 ? "" : "s"}`}
          </Button>
        ) : undefined
      }
    >
      <Card>
        <CardHeader className="space-y-3">
          <div>
            <CardTitle>Accounts</CardTitle>
            <CardDescription>New accounts get a temporary password. Members can change it from their account menu.</CardDescription>
          </div>
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, mobile or email"
              aria-label="Search accounts"
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <QueryState
            isLoading={listQuery.isLoading}
            isError={listQuery.isError}
            onRetry={() => listQuery.refetch()}
            skeleton={<CardListSkeleton count={4} />}
            isEmpty={!listQuery.isLoading && filtered.length === 0}
            emptyTitle={search ? "No matching accounts" : "No accounts yet"}
          >
            {filtered.map((row) => {
              const value = shown[row.id];
              return (
                <div key={row.id} className="flex flex-col gap-3 rounded-lg border p-4 md:flex-row md:items-center md:justify-between" data-testid="password-row">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{fullName(row)}</p>
                      <Badge variant="secondary">{ROLE_LABEL[row.role]}</Badge>
                      {!row.isActive && <Badge variant="outline">Inactive</Badge>}
                    </div>
                    <p className="break-all text-sm text-muted-foreground">
                      {row.mobile}
                      {row.email ? ` · ${row.email}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {!row.hasPassword
                        ? "No password yet"
                        : row.passwordTemporary
                          ? "Temporary password"
                          : `Changed by the user${row.passwordUpdatedAt ? ` on ${formatIst(row.passwordUpdatedAt, "dd MMM yyyy")}` : ""}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {row.hasPassword && (
                      <span
                        className="min-w-[7.5rem] rounded-md border bg-muted/40 px-3 py-1.5 font-mono text-sm"
                        aria-label={value ? `Password for ${fullName(row)}` : "Hidden password"}
                      >
                        {value ?? "••••••••"}
                      </span>
                    )}
                    {row.hasPassword &&
                      (value ? (
                        <>
                          <Button size="sm" variant="outline" onClick={() => copy(value)} aria-label={`Copy password for ${fullName(row)}`}>
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => hide(row.id)}>
                            <EyeOff className="mr-1 h-4 w-4" />
                            Hide
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => reveal.mutate(row.id)} disabled={reveal.isPending && reveal.variables === row.id}>
                          <Eye className="mr-1 h-4 w-4" />
                          Show
                        </Button>
                      ))}
                    <Button size="sm" variant="ghost" onClick={() => setResetTarget(row)}>
                      <RotateCcw className="mr-1 h-4 w-4" />
                      Reset
                    </Button>
                  </div>
                </div>
              );
            })}
          </QueryState>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Recent access</CardTitle>
          <CardDescription>Every time an administrator shows, resets or creates a password.</CardDescription>
        </CardHeader>
        <CardContent>
          <QueryState
            isLoading={logQuery.isLoading}
            isError={logQuery.isError}
            onRetry={() => logQuery.refetch()}
            skeleton={<CardListSkeleton count={2} />}
            isEmpty={!logQuery.isLoading && (logQuery.data?.data.length ?? 0) === 0}
            emptyTitle="No password has been viewed yet"
          >
            <ul className="divide-y text-sm" aria-label="Password access log">
              {(logQuery.data?.data ?? []).slice(0, 50).map((e) => (
                <li key={e.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                  <span>
                    <strong>{e.viewerName}</strong> {ACTION_LABEL[e.action] ?? e.action} <strong>{e.targetName}</strong>
                  </span>
                  <span className="text-muted-foreground">{formatIst(e.at, "dd MMM yyyy, h:mm a")}</span>
                </li>
              ))}
            </ul>
          </QueryState>
        </CardContent>
      </Card>

      <AlertDialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset password?</AlertDialogTitle>
            <AlertDialogDescription>
              {resetTarget ? fullName(resetTarget) : "This person"} gets a new temporary password and their current one stops working. Give them the new
              password so they can sign in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => resetTarget && reset.mutate(resetTarget.id)} disabled={reset.isPending}>
              Reset password
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SectionShell>
  );
}
