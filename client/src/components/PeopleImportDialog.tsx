import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, Download, Home, IdCard, Info, Link2, Loader2, RefreshCw, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImportCheck, ImportFamily, ImportRowResult, peopleAPI } from "@/api/people";
import { ImportRow, downloadImportResult, readPeopleSheet } from "@/utils/peopleImportTemplate";

type Stage =
  | { kind: "checking" }
  | { kind: "review"; rows: ImportRow[]; check: ImportCheck }
  | { kind: "saving"; done: number; total: number }
  | { kind: "done"; people: number; updated: number; households: number; logins: number; saved: ImportRowResult[]; problems: ImportRowResult[] }
  | { kind: "failed"; message: string };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function message(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong";
}

function saveLabel(ready: number, update: number) {
  if (ready && update) return `Import ${ready} and update ${update}`;
  if (update) return `Update ${plural(update, "person", "people")}`;
  return `Import ${plural(ready, "person", "people")}`;
}

function idRange(rows: ImportRowResult[]) {
  const ids = rows.filter((r) => r.status === "imported" && r.memberId).map((r) => r.memberId as string);
  if (!ids.length) return "";
  const sorted = [...ids].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  return sorted.length === 1 ? sorted[0] : `${sorted[0]} to ${sorted[sorted.length - 1]}`;
}

function ProblemList({ rows }: { rows: ImportRowResult[] }) {
  return (
    <ul className="space-y-2 text-sm" aria-label="Rows with problems">
      {rows.map((r) => (
        <li key={r.row} className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2">
          <div className="font-medium">
            Row {r.row} · {r.name}
          </div>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {r.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function PeopleImportDialog({ file, onClose }: { file: File | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<Stage>({ kind: "checking" });
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    setStage({ kind: "checking" });
    setShowNotes(false);
    (async () => {
      try {
        const rows = await readPeopleSheet(file);
        if (!rows.length) throw new Error("The sheet has no rows under the header row");
        const res = await peopleAPI.checkImport(rows);
        if (!cancelled) setStage({ kind: "review", rows, check: res.data });
      } catch (err) {
        if (!cancelled) setStage({ kind: "failed", message: message(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  const save = async (rows: ImportRow[], check: ImportCheck) => {
    const total = check.batches.reduce((n, b) => n + b.length, 0);
    let done = 0;
    const totals = { people: 0, updated: 0, households: 0, logins: 0 };
    const saved: ImportRowResult[] = [];
    const problems: ImportRowResult[] = [];
    setStage({ kind: "saving", done, total });
    try {
      for (const batch of check.batches) {
        const res = await peopleAPI.commitImport(rows, batch);
        totals.people += res.data.summary.people;
        totals.updated += res.data.summary.updated;
        totals.households += res.data.summary.households;
        totals.logins += res.data.summary.logins;
        saved.push(...res.data.rows.filter((r) => r.status === "imported" || r.status === "updated"));
        problems.push(...res.data.rows.filter((r) => r.status === "error" && batch.includes(r.row)));
        done += batch.length;
        setStage({ kind: "saving", done, total });
      }
      setStage({ kind: "done", ...totals, saved, problems });
    } catch (err) {
      setStage({
        kind: "failed",
        message: `${message(err)}. ${totals.people} people were added and ${totals.updated} updated before this; import the same file again to save the rest (nothing is added twice).`,
      });
    } finally {
      for (const key of ["people", "households", "groups", "dashboard"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    }
  };

  const busy = stage.kind === "checking" || stage.kind === "saving";
  const toSave = stage.kind === "review" ? stage.check.summary.ready + stage.check.summary.update : 0;

  return (
    <Dialog open={!!file} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bulk import people</DialogTitle>
          <DialogDescription className="break-all">{file?.name}</DialogDescription>
        </DialogHeader>

        {stage.kind === "checking" && (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking every row…
          </div>
        )}

        {stage.kind === "failed" && (
          <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
            {stage.message}
          </p>
        )}

        {stage.kind === "review" && <Review check={stage.check} showNotes={showNotes} onToggleNotes={() => setShowNotes((v) => !v)} />}

        {stage.kind === "saving" && (
          <div className="space-y-3 py-4" aria-live="polite">
            <p className="text-sm">
              Saving {stage.done} of {stage.total} people…
            </p>
            <Progress value={stage.total ? (stage.done / stage.total) * 100 : 0} className="h-2" />
          </div>
        )}

        {stage.kind === "done" && (
          <div className="space-y-4" aria-live="polite">
            <div className="flex items-start gap-2 text-sm">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <ul className="space-y-1">
                {stage.people > 0 && (
                  <li>
                    Added <strong>{plural(stage.people, "person", "people")}</strong> with member IDs <strong>{idRange(stage.saved)}</strong>.
                  </li>
                )}
                {stage.updated > 0 && (
                  <li>
                    Updated <strong>{plural(stage.updated, "person", "people")}</strong> (only empty details were filled in).
                  </li>
                )}
                {stage.households > 0 && (
                  <li>
                    Set up <strong>{plural(stage.households, "new family", "new families")}</strong>.
                  </li>
                )}
                {stage.logins > 0 && <li>Made {plural(stage.logins, "portal login", "portal logins")}.</li>}
                {stage.people + stage.updated === 0 && <li>Nothing needed saving.</li>}
              </ul>
            </div>
            {stage.saved.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => downloadImportResult(stage.saved, file?.name)}>
                  <Download className="mr-2 h-4 w-4" /> Download member ID list
                </Button>
                <Button type="button" variant="ghost" size="sm" asChild>
                  <Link to="/admin/member-ids" onClick={onClose}>
                    <IdCard className="mr-2 h-4 w-4" /> Open Member IDs page
                  </Link>
                </Button>
              </div>
            )}
            {stage.problems.length > 0 && (
              <>
                <p className="text-sm text-muted-foreground">These could not be saved:</p>
                <div className="max-h-64 overflow-y-auto">
                  <ProblemList rows={stage.problems} />
                </div>
              </>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {stage.kind === "review" ? (
            <>
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button disabled={toSave === 0} onClick={() => save(stage.rows, stage.check)}>
                {toSave === 0 ? "Nothing to save" : saveLabel(stage.check.summary.ready, stage.check.summary.update)}
              </Button>
            </>
          ) : (
            <Button variant={stage.kind === "done" ? "default" : "outline"} disabled={busy} onClick={onClose}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FamilyItem({ family }: { family: ImportFamily }) {
  return (
    <li className="rounded-md border px-3 py-2">
      <div className="flex flex-wrap items-center gap-2 font-medium">
        {family.name}
        <span className="text-xs font-normal text-muted-foreground">({family.label})</span>
        {family.status === "waiting" && (
          <Badge variant="outline" className="gap-1 font-normal">
            <Clock className="h-3 w-3" /> waiting
          </Badge>
        )}
        {family.status === "existing" && (
          <Badge variant="outline" className="font-normal">
            already in the portal
          </Badge>
        )}
      </div>
      <div className="text-muted-foreground">
        {family.members.map((m) => (m.role && family.status !== "waiting" ? `${m.name} (${m.role})` : m.name)).join(", ")}
      </div>
      {family.status === "waiting" && <div className="mt-1 text-xs text-muted-foreground">Not set up yet: {family.reason}.</div>}
      {family.parentFamilies.length > 0 && (
        <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Link2 className="h-3.5 w-3.5" /> Linked to parents' family {family.parentFamilies.join(", ")}
        </div>
      )}
    </li>
  );
}

function Review({ check, showNotes, onToggleNotes }: { check: ImportCheck; showNotes: boolean; onToggleNotes: () => void }) {
  const s = check.summary;
  const problems = check.rows.filter((r) => r.status === "error");
  const updates = check.rows.filter((r) => r.status === "update");
  const noted = check.rows.filter((r) => r.warnings.length && r.status !== "error");
  const newFamilies = check.families.filter((f) => f.status === "new");
  const waiting = check.families.filter((f) => f.status === "waiting");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm" aria-label="Import summary">
        <Badge variant="secondary" className="gap-1">
          <UserCheck className="h-3.5 w-3.5" /> {s.ready} new
        </Badge>
        {s.update > 0 && (
          <Badge variant="secondary" className="gap-1">
            <RefreshCw className="h-3.5 w-3.5" /> {s.update} to update
          </Badge>
        )}
        <Badge variant="secondary" className="gap-1">
          <Home className="h-3.5 w-3.5" /> {plural(s.families, "new family", "new families")}
        </Badge>
        {s.waiting > 0 && (
          <Badge variant="outline" className="gap-1">
            <Clock className="h-3.5 w-3.5" /> {plural(s.waiting, "family waits", "families wait")} for roles
          </Badge>
        )}
        {s.unchanged > 0 && <Badge variant="outline">{s.unchanged} already up to date</Badge>}
        {s.errors > 0 && (
          <Badge variant="destructive" className="gap-1">
            <AlertTriangle className="h-3.5 w-3.5" /> {s.errors} need fixing
          </Badge>
        )}
        {s.logins > 0 && <Badge variant="outline">{plural(s.logins, "login", "logins")}</Badge>}
      </div>

      {problems.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Fix these in the sheet (they are not saved)</h3>
          <div className="max-h-56 overflow-y-auto pr-1">
            <ProblemList rows={problems} />
          </div>
        </section>
      )}

      {updates.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">People already in the portal</h3>
          <p className="text-xs text-muted-foreground">Only details that are still empty in the portal are filled in. Nothing already entered is changed.</p>
          <ul className="max-h-40 space-y-1 overflow-y-auto pr-1 text-sm" aria-label="People to update">
            {updates.map((r) => (
              <li key={r.row}>
                <span className="font-medium">{r.name}</span>
                {r.memberId && <span className="text-muted-foreground"> ({r.memberId})</span>}: adds {(r.changes || []).join(", ")}
              </li>
            ))}
          </ul>
        </section>
      )}

      {newFamilies.length + waiting.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Families</h3>
          {waiting.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Waiting families: the people are saved now, but the family (and family tree) is set up only when you import the file again with every role filled in.
            </p>
          )}
          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1 text-sm" aria-label="Families to create">
            {[...newFamilies, ...waiting].map((f) => (
              <FamilyItem key={f.label} family={f} />
            ))}
          </ul>
        </section>
      )}

      {noted.length > 0 && (
        <section>
          <button type="button" className="flex items-center gap-1 text-sm text-muted-foreground underline-offset-2 hover:underline" onClick={onToggleNotes} aria-expanded={showNotes}>
            <Info className="h-4 w-4" /> {showNotes ? "Hide" : "Show"} notes ({noted.reduce((n, r) => n + r.warnings.length, 0)})
          </button>
          {showNotes && (
            <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1 text-xs text-muted-foreground">
              {noted.map((r) => (
                <li key={r.row}>
                  Row {r.row} · {r.name}: {r.warnings.join("; ")}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <p className="text-xs text-muted-foreground">
        New people get a member ID. Details not known yet (birth date, last name, wedding date) are saved empty and listed under "Details missing" on the People page. Import the
        same file again any time: people already in the portal are matched, never added twice.
      </p>
    </div>
  );
}
