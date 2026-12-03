"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, LoaderCircle, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n/client";
import {
  addUseCase, completeSquadSprint,
  finishSquadProject, deleteMonitorTask, deleteUseCase, getProjectLinks, getSquadFull, markProjectLinkAccess, removeSquadStudent,
  saveProjectLinks, syncProjectLinks, updateMonitorTask, updateSquadProject, updateSquadSprint, updateUseCase,
  type BoardTask, type ProjectLinkKind, type ProjectLinks, type SquadDetail, type SquadRoleName, type SquadUseCase, type UseCaseInput,
} from "@/lib/monitor-api";
import { Card, Dialog, Field, PrimaryButton, SecondaryButton, inputCls } from "../mentor-area-ui";

/*
 * Decision of 3 Dec 2026: the mentor controls their own squads like the admin: the squad and its project, use cases,
 * tasks, sprints, project links and members. Creating or deleting a squad, choosing its mentor and moving a student
 * to another squad stay with the admin.
 */

const today = () => new Date().toISOString().slice(0, 10);

/** Runs a save: busy while it runs, the error in words when it fails. */
function useSave() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = (work: () => Promise<unknown>, then: () => void) => {
    setBusy(true);
    setErr(null);
    work().then(
      () => { setBusy(false); then(); },
      (e) => { setErr(errorMessage(e)); setBusy(false); },
    );
  };
  return { busy, err, run };
}

const ErrorLine = ({ err }: { err: string | null }) => (err ? <p role="alert" className="text-[0.85em] text-[#c81e1e]">{err}</p> : null);

/** The squad's name, project title and description. */
export function EditSquadDialog({ detail, onClose, onDone }: { detail: SquadDetail; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(detail.squad.name);
  const [title, setTitle] = useState(detail.squad.projectTitle);
  const [description, setDescription] = useState(detail.projectDescription);
  const { busy, err, run } = useSave();
  const save = () =>
    run(() => updateSquadProject(detail.squad.id, { name: name.trim(), projectTitle: title.trim(), projectDescription: description.trim() }), onDone);
  return (
    <Dialog title={t("Edit squad")} onClose={onClose}
      footer={<><SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton><PrimaryButton disabled={busy || !name.trim() || !title.trim()} onClick={save}>{t("Save")}</PrimaryButton></>}>
      <Field label={t("Squad name")}><input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>
      <Field label={t("Project title")}><input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className={inputCls} /></Field>
      <Field label={t("Project description")}>
        <textarea value={description} maxLength={2000} rows={4} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Field>
      <ErrorLine err={err} />
    </Dialog>
  );
}

/** The active sprint's name and dates. */
export function EditSprintDialog({ detail, onClose, onDone }: { detail: SquadDetail; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const sprint = detail.sprints.find((s) => s.status === "Active") ?? detail.sprints[detail.sprints.length - 1];
  const [name, setName] = useState(sprint?.name ?? "");
  const [start, setStart] = useState(sprint?.startDate ?? today());
  const [end, setEnd] = useState(sprint?.endDate ?? today());
  const { busy, err, run } = useSave();
  if (!sprint) return null;
  const save = () => run(() => updateSquadSprint(sprint.id, { name: name.trim(), startDate: start, endDate: end }), onDone);
  return (
    <Dialog title={t("Edit sprint")} onClose={onClose}
      footer={<><SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton><PrimaryButton disabled={busy || !name.trim() || end < start} onClick={save}>{t("Save")}</PrimaryButton></>}>
      <Field label={t("Sprint name")}><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Starts")}><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputCls} /></Field>
        <Field label={t("Ends")}><input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={inputCls} /></Field>
      </div>
      <ErrorLine err={err} />
    </Dialog>
  );
}

/** Closes the active sprint today and starts the next one; open tasks move to it. */
export function CompleteSprintDialog({ detail, onClose, onDone }: { detail: SquadDetail; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { busy, err, run } = useSave();
  const sprint = detail.sprints.find((s) => s.status === "Active");
  const open = detail.board.filter((task) => task.sprintId === sprint?.id && task.status !== "Done").length;
  return (
    <Dialog title={t("Complete sprint")} onClose={onClose}
      footer={<><SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton><PrimaryButton disabled={busy || !sprint} onClick={() => run(() => completeSquadSprint(detail.squad.id), onDone)}>{t("Complete sprint")}</PrimaryButton></>}>
      <p className="text-[0.9em] text-[#475467]">
        {sprint
          ? t("{sprint} closes today and the next sprint starts for 14 days. {n} open tasks move to it.", { sprint: sprint.name, n: open })
          : t("This squad has no active sprint yet.")}
      </p>
      <ErrorLine err={err} />
    </Dialog>
  );
}

/** "Finish project" (3 Dec 2026): the squad is done early, so no new sprint; the project goes straight to review. */
export function FinishProjectDialog({ detail, onClose, onDone }: { detail: SquadDetail; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { busy, err, run } = useSave();
  const open = detail.board.filter((task) => task.status !== "Done").length;
  return (
    <Dialog title={t("Finish project")} onClose={onClose}
      footer={<><SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton><PrimaryButton disabled={busy} onClick={() => run(() => finishSquadProject(detail.squad.id), onDone)}>{t("Finish project")}</PrimaryButton></>}>
      <p className="text-[0.9em] text-[#475467]">
        {t("No new sprint: the project goes straight to review, without waiting for each student to submit. Then approve it, or request changes if something is missing.")}
      </p>
      {open > 0 && <p className="text-[0.85em] font-medium text-[#b54708]">{t("{n} tasks are not done yet.", { n: open })}</p>}
      <ErrorLine err={err} />
    </Dialog>
  );
}

/** Edits or deletes a task on the board. */
export function EditTaskDialog({ detail, task, onClose, onDone }: { detail: SquadDetail; task: BoardTask; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [assignee, setAssignee] = useState(task.assigneeId ?? "");
  const [points, setPoints] = useState(task.storyPoints);
  const [due, setDue] = useState(task.dueDate ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, err, run } = useSave();
  const save = () =>
    run(
      () =>
        updateMonitorTask(task.id, {
          title: title.trim(),
          description: description.trim(),
          storyPoints: points,
          ...(assignee && assignee !== task.assigneeId ? { assigneeStudentId: assignee } : {}),
          ...(due && due !== task.dueDate ? { dueDate: due } : {}),
        }),
      onDone,
    );
  return (
    <Dialog title={t("Edit task")} onClose={onClose}
      footer={
        confirmDelete ? (
          <>
            <SecondaryButton onClick={() => setConfirmDelete(false)}>{t("Cancel")}</SecondaryButton>
            <SecondaryButton danger disabled={busy} onClick={() => run(() => deleteMonitorTask(task.id), onDone)}>{t("Delete the task")}</SecondaryButton>
          </>
        ) : (
          <>
            <SecondaryButton danger className="me-auto" onClick={() => setConfirmDelete(true)}><Trash2 className="size-[1em]" /> {t("Delete")}</SecondaryButton>
            <SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton>
            <PrimaryButton disabled={busy || !title.trim()} onClick={save}>{t("Save")}</PrimaryButton>
          </>
        )
      }>
      {confirmDelete ? (
        <p className="text-[0.9em] text-[#475467]">{t("Delete “{title}”? This cannot be undone.", { title: task.title })}</p>
      ) : (
        <>
          <Field label={t("Task")} hint={`${title.length}/150`}>
            <input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("Details (optional)")}>
            <textarea value={description} maxLength={1000} rows={3} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("Student")}>
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={inputCls}>
              {!task.assigneeId && <option value="">{t("Whole squad")}</option>}
              {detail.members.map((m) => <option key={m.studentId} value={m.studentId}>{m.fullName}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Deadline")}>
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputCls} />
            </Field>
            <Field label={t("Story points")}>
              <input type="number" min={1} max={20} value={points} onChange={(e) => setPoints(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} className={inputCls} />
            </Field>
          </div>
        </>
      )}
      <ErrorLine err={err} />
    </Dialog>
  );
}

/** "Remove from squad" on a member row. */
export function RemoveMemberDialog({ squadId, member, onClose, onDone }: { squadId: string; member: { studentId: string; fullName: string }; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { busy, err, run } = useSave();
  return (
    <Dialog title={t("Remove from squad")} onClose={onClose}
      footer={<><SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton><SecondaryButton danger disabled={busy} onClick={() => run(() => removeSquadStudent(squadId, member.studentId), onDone)}>{t("Remove")}</SecondaryButton></>}>
      <p className="text-[0.9em] text-[#475467]">
        {t("{name} leaves the squad. Their done work stays in the project's history. Only the admin can move them to another squad.", { name: member.fullName })}
      </p>
      <ErrorLine err={err} />
    </Dialog>
  );
}

const ROLES: SquadRoleName[] = ["Frontend", "Backend", "UIUX", "AI", "Testing", "Data", "Mobile", "Gaming"];
const roleLabel = (r: SquadRoleName) => (r === "UIUX" ? "UI/UX" : r);

function UseCaseDialog({ squadId, useCase, onClose, onDone }: { squadId: string; useCase: SquadUseCase | null; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState<UseCaseInput>({
    title: useCase?.title ?? "",
    actor: useCase?.actor ?? "",
    description: useCase?.description ?? "",
    preconditions: useCase?.preconditions ?? "",
    mainFlow: useCase?.mainFlow ?? "",
    acceptanceCriteria: useCase?.acceptanceCriteria ?? "",
    role: useCase?.role ?? null,
  });
  const set = (patch: Partial<UseCaseInput>) => setForm((f) => ({ ...f, ...patch }));
  const { busy, err, run } = useSave();
  const save = () => run(() => (useCase ? updateUseCase(useCase.id, form) : addUseCase(squadId, form)), onDone);
  return (
    <Dialog title={useCase ? t("Edit use case") : t("Add use case")} onClose={onClose}
      footer={<><SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton><PrimaryButton disabled={busy || !form.title.trim()} onClick={save}>{t("Save")}</PrimaryButton></>}>
      <Field label={t("Title")}><input value={form.title} maxLength={150} onChange={(e) => set({ title: e.target.value })} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Actor")}><input value={form.actor} maxLength={80} onChange={(e) => set({ actor: e.target.value })} className={inputCls} /></Field>
        <Field label={t("Role")}>
          <select value={form.role ?? ""} onChange={(e) => set({ role: (e.target.value || null) as SquadRoleName | null })} className={inputCls}>
            <option value="">{t("Whole squad")}</option>
            {ROLES.map((r) => <option key={r} value={r}>{t(roleLabel(r))}</option>)}
          </select>
        </Field>
      </div>
      <Field label={t("Description")}><textarea value={form.description} rows={2} onChange={(e) => set({ description: e.target.value })} className={inputCls} /></Field>
      <Field label={t("Main flow (one step per line)")}><textarea value={form.mainFlow} rows={3} onChange={(e) => set({ mainFlow: e.target.value })} className={inputCls} /></Field>
      <Field label={t("Acceptance criteria")}><textarea value={form.acceptanceCriteria} rows={2} onChange={(e) => set({ acceptanceCriteria: e.target.value })} className={inputCls} /></Field>
      <ErrorLine err={err} />
    </Dialog>
  );
}

/** The project's use cases, which the mentor adds, edits and deletes. */
export function UseCasesCard({ squadId, locked }: { squadId: string; locked: boolean }) {
  const { t } = useI18n();
  const [items, setItems] = useState<SquadUseCase[] | null>(null);
  const [editing, setEditing] = useState<SquadUseCase | "new" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    getSquadFull(squadId).then((full) => setItems(full.useCases), (e) => setErr(errorMessage(e)));
  }, [squadId]);
  useEffect(load, [load]);
  const remove = (u: SquadUseCase) => deleteUseCase(u.id).then(load, (e) => setErr(errorMessage(e)));

  return (
    <section className="space-y-[0.6em]">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold text-[#1b2d54]">{t("Use cases")}</h3>
        {!locked && <SecondaryButton onClick={() => setEditing("new")}><Plus className="size-[1em]" /> {t("Add use case")}</SecondaryButton>}
      </div>
      <ErrorLine err={err} />
      {items && items.length === 0 && <p className="text-[0.85em] text-[#64748b]">{t("No use cases yet.")}</p>}
      <ul className="divide-y divide-[#e6ebf1] rounded-[1em] border border-[#e6ebf1]">
        {items?.map((u) => (
          <li key={u.id} className="flex items-start gap-3 px-[1em] py-[0.75em] text-[0.85em]">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#1b2d54]">{u.title}</p>
              <p className="text-[#64748b]">{[u.actor, u.role ? t(roleLabel(u.role)) : null].filter(Boolean).join(" · ")}</p>
              {u.description && <p className="mt-[0.2em] text-[#475467]">{u.description}</p>}
            </div>
            {!locked && (
              <div className="flex shrink-0 gap-1">
                <button type="button" onClick={() => setEditing(u)} aria-label={t("Edit use case")} className="grid size-[2em] place-items-center rounded-[0.5em] text-[#1b2d54] hover:bg-[#f4f7fa]"><Pencil className="size-[1em]" /></button>
                <button type="button" onClick={() => void remove(u)} aria-label={t("Delete use case")} className="grid size-[2em] place-items-center rounded-[0.5em] text-[#c81e1e] hover:bg-[#fdecec]"><Trash2 className="size-[1em]" /></button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <UseCaseDialog squadId={squadId} useCase={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); load(); }} />
      )}
    </section>
  );
}

const KINDS: { kind: ProjectLinkKind; label: string }[] = [
  { kind: "GitHub", label: "GitHub" },
  { kind: "Figma", label: "Figma" },
  { kind: "LiveSite", label: "Live site" },
  { kind: "Api", label: "API / server" },
  { kind: "Demo", label: "Demo" },
  { kind: "TestReport", label: "Test report" },
  { kind: "Standup", label: "Standup" },
  { kind: "Grooming", label: "Grooming" },
  { kind: "Other", label: "Other" },
];
const ACCESS_LABEL: Record<string, string> = {
  None: "Not shared", Pending: "Pending", Invited: "Invited", Granted: "Has access", ReadOnly: "Read-only", Failed: "Failed",
};

type Row = { studentId: string; kind: ProjectLinkKind; url: string };

/** Each member's project links (repository, Figma file…). GitHub links invite the member; Figma is shared by hand and marked. */
export function ProjectLinksCard({ squadId }: { squadId: string }) {
  const { t } = useI18n();
  const [data, setData] = useState<ProjectLinks | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    getProjectLinks(squadId).then(setData, (e) => setErr(errorMessage(e)));
  }, [squadId]);

  const run = async (key: string, work: () => Promise<ProjectLinks>) => {
    setBusy(key);
    setErr(null);
    try {
      setData(await work());
      return true;
    } catch (e) {
      setErr(errorMessage(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (!data) return <Card><ErrorLine err={err} /></Card>;
  const current = data.members.filter((m) => m.current);
  const update = (i: number, row: Partial<Row>) => setRows((r) => r!.map((x, j) => (j === i ? { ...x, ...row } : x)));

  return (
    <Card className="space-y-[1em]">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h3 className="text-[1.05em] font-bold text-[#1b2d54]">{t("Project links & access")}</h3>
          <p className="text-[0.8em] text-[#64748b]">{t("GitHub links invite the member with their GitHub username. Share the Figma file in Figma, then mark it here.")}</p>
        </div>
        {!rows && (
          <div className="ms-auto flex gap-2">
            <SecondaryButton disabled={busy !== null} onClick={() => void run("sync", () => syncProjectLinks(squadId))}>
              {busy === "sync" ? <LoaderCircle className="size-[1em] animate-spin" /> : <RefreshCw className="size-[1em]" />} {t("Sync GitHub access")}
            </SecondaryButton>
            <PrimaryButton onClick={() => setRows(data.members.flatMap((m) => m.links.map((l) => ({ studentId: m.studentId, kind: l.kind, url: l.url }))))}>
              {t("Edit links")}
            </PrimaryButton>
          </div>
        )}
      </div>
      <ErrorLine err={err} />

      {rows ? (
        <form
          className="grid gap-2 text-[0.85em]"
          onSubmit={async (e) => {
            e.preventDefault();
            const sent = rows.filter((r) => r.url.trim()).map((r) => ({ ...r, url: r.url.trim() }));
            if (await run("save", () => saveProjectLinks(squadId, sent))) setRows(null);
          }}
        >
          {rows.map((row, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[11em_9em_minmax(0,1fr)_auto]">
              <select value={row.studentId} onChange={(e) => update(i, { studentId: e.target.value })} aria-label={t("Student")} className={inputCls}>
                {current.map((m) => <option key={m.studentId} value={m.studentId}>{m.fullName}</option>)}
              </select>
              <select value={row.kind} onChange={(e) => update(i, { kind: e.target.value as ProjectLinkKind })} aria-label={t("Kind")} className={inputCls}>
                {KINDS.map((k) => <option key={k.kind} value={k.kind}>{t(k.label)}</option>)}
              </select>
              <input dir="ltr" value={row.url} maxLength={500} onChange={(e) => update(i, { url: e.target.value })} aria-label={t("Link")} placeholder="https://…" className={inputCls} />
              <button type="button" onClick={() => setRows((r) => r!.filter((_, j) => j !== i))} aria-label={t("Remove link")}
                className="grid size-[2.4em] place-items-center rounded-[0.6em] bg-[#fdecec] text-[#c81e1e]"><Trash2 className="size-[1em]" /></button>
            </div>
          ))}
          <button type="button" disabled={current.length === 0}
            onClick={() => setRows((r) => [...r!, { studentId: current[0]?.studentId ?? "", kind: "GitHub", url: "" }])}
            className="inline-flex items-center gap-1 justify-self-start rounded-[0.6em] border border-dashed border-[#b9c8d8] px-[0.9em] py-[0.45em] font-semibold text-[#475467]">
            <Plus className="size-[1em]" /> {t("Add a link")}
          </button>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setRows(null)}>{t("Cancel")}</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy !== null}>{t("Save links")}</PrimaryButton>
          </div>
        </form>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.members.map((m) => (
            <li key={m.studentId} className="grid min-w-0 gap-2 rounded-[1em] border border-[#e6ebf1] p-[0.9em] text-[0.85em]">
              <p className="font-bold text-[#1b2d54]">
                {m.fullName} {!m.current && <span className="text-[0.85em] font-medium text-[#94a3b8]">· {t("Left the squad")}</span>}
              </p>
              <p dir="ltr" className="text-start text-[0.85em] text-[#64748b]">
                GitHub: {m.githubUsername ? `@${m.githubUsername}` : t("Not given yet")} · Figma: {m.figmaEmail ?? t("Not given yet")}
              </p>
              {m.links.length === 0 ? (
                <p className="text-[#94a3b8]">{t("No links yet")}</p>
              ) : (
                <ul className="grid gap-1">
                  {m.links.map((l) => (
                    <li key={l.id} className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 font-semibold text-[#1b2d54]">{t(KINDS.find((k) => k.kind === l.kind)?.label ?? l.kind)}</span>
                      <a href={l.url} target="_blank" rel="noreferrer" dir="ltr" className="flex min-w-0 items-center gap-1 truncate text-[#0e7c86] hover:underline">
                        <ExternalLink className="size-[0.9em] shrink-0" /> <span className="truncate">{l.url}</span>
                      </a>
                      <span className="ms-auto shrink-0 rounded-full bg-[#eef1f5] px-[0.6em] py-[0.1em] text-[0.8em] text-[#475467]">{t(ACCESS_LABEL[l.access] ?? l.access)}</span>
                      {l.kind !== "GitHub" && (
                        <button type="button" disabled={busy !== null} onClick={() => void run(l.id, () => markProjectLinkAccess(l.id, l.access !== "Granted"))}
                          className="shrink-0 text-[0.8em] font-semibold text-[#0e7c86] hover:underline disabled:opacity-50">
                          {l.access === "Granted" ? t("Mark not shared") : t("Mark shared")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
