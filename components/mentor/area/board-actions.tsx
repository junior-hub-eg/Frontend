"use client";

import { useState } from "react";
import { Check, Clock, ExternalLink, OctagonAlert, RotateCcw } from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import { apiHref } from "@/lib/interns-api";
import { useI18n } from "@/lib/i18n/client";
import { addMonitorTask, approveTask, extendTask, returnTask, unblockTask, type BoardTask, type SquadDetail } from "@/lib/monitor-api";
import { cn } from "@/lib/utils";
import { Dialog, Field, PrimaryButton, SecondaryButton, inputCls } from "../mentor-area-ui";

const today = () => new Date().toISOString().slice(0, 10);

/** The monitor writes a task for a member, with a deadline (decisions of 1–2 Dec 2026). */
export function AddTaskDialog({ detail, sprintEnd, onClose, onDone }: { detail: SquadDetail; sprintEnd?: string; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState(detail.members[0]?.studentId ?? "");
  const [points, setPoints] = useState(2);
  const [due, setDue] = useState(sprintEnd && sprintEnd >= today() ? sprintEnd : today());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    if (!title.trim() || !assignee) return setErr(t("Write the task and choose a student."));
    setBusy(true);
    addMonitorTask(detail.squad.id, { title: title.trim(), description: description.trim() || undefined, assigneeStudentId: assignee, storyPoints: points, dueDate: due })
      .then(onDone, (e) => { setErr(errorMessage(e)); setBusy(false); });
  };
  return (
    <Dialog title={t("Add task")} onClose={onClose}
      footer={<><SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton><PrimaryButton disabled={busy || !title.trim()} onClick={save}>{t("Add task")}</PrimaryButton></>}>
      <Field label={t("Task")} hint={`${title.length}/150`}>
        <input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder={t("Build the login page")} />
      </Field>
      <Field label={t("Details (optional)")}>
        <textarea value={description} maxLength={1000} rows={3} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Field>
      <Field label={t("Student")}>
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={inputCls}>
          {detail.members.map((m) => <option key={m.studentId} value={m.studentId}>{m.fullName} · {t(m.role === "UIUX" ? "UI/UX" : m.role)}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Deadline")}>
          <input type="date" value={due} min={today()} onChange={(e) => setDue(e.target.value)} className={inputCls} />
        </Field>
        <Field label={t("Story points")}>
          <input type="number" min={1} max={13} value={points} onChange={(e) => setPoints(Math.min(13, Math.max(1, Number(e.target.value) || 1)))} className={inputCls} />
        </Field>
      </div>
      {err && <p className="text-[0.85em] text-[#c81e1e]">{err}</p>}
    </Dialog>
  );
}

/** Deadline, evidence and the monitor's actions on a board card. */
export function TaskCardExtras({ task, onChanged }: { task: BoardTask; onChanged: () => void }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"return" | "extend" | null>(null);
  const [comment, setComment] = useState("");
  const [due, setDue] = useState(today());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = (p: Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    p.then(() => { setMode(null); setBusy(false); onChanged(); }, (e) => { setErr(errorMessage(e)); setBusy(false); });
  };

  const late = !!task.isLate;
  const open = task.status === "ToDo" || task.status === "InProgress";
  const label = task.daysLeft == null ? null
    : late ? t("Late")
    : task.daysLeft <= 0 ? t("Last day today")
    : task.daysLeft === 1 ? t("1 day left")
    : t("{n} days left", { n: task.daysLeft });

  return (
    <div className="mt-[0.6em] space-y-[0.5em] text-[0.78em]">
      {task.dueDate && (
        <p className="flex flex-wrap items-center gap-[0.4em]">
          <span className={cn("flex items-center gap-[0.3em] rounded-full px-[0.6em] py-[0.15em] font-semibold",
            late ? "bg-[#fdecec] text-[#c81e1e]" : open && (task.daysLeft ?? 9) <= 1 ? "bg-[#fff4e0] text-[#a35f00]" : "bg-[#eef1f5] text-[#475467]")}>
            <Clock className="size-[1em]" aria-hidden="true" /> {open && label ? label : t("Due {date}", { date: task.dueDate })}
          </span>
          {task.extended && <span className="font-semibold text-[#a35f00]">{t("Extended once")}</span>}
        </p>
      )}
      {task.blockedReason && (
        <div className="space-y-[0.4em] rounded-[0.6em] bg-[#fdecec] px-[0.6em] py-[0.45em] text-[#9b1c1c]">
          <p className="flex items-start gap-[0.35em]">
            <OctagonAlert className="mt-[0.15em] size-[1em] shrink-0" aria-hidden="true" />
            <span><span className="font-semibold">{t("Blocked:")}</span> {task.blockedReason}</span>
          </p>
          <button type="button" disabled={busy} onClick={() => run(unblockTask(task.id))}
            className="rounded-full bg-[#c81e1e] px-[0.8em] py-[0.25em] font-semibold text-white disabled:opacity-50">{t("Mark as unblocked")}</button>
        </div>
      )}
      {task.returnComment && task.status !== "Done" && (
        <p className="rounded-[0.6em] bg-[#fff4e0] px-[0.6em] py-[0.4em] text-[#8a5300]">{t("You asked:")} {task.returnComment}</p>
      )}
      {task.evidenceUrl && (
        <a href={task.evidenceUrl} target="_blank" rel="noreferrer" className="flex items-center gap-[0.3em] truncate font-semibold text-[#0e7c86] hover:underline">
          <ExternalLink className="size-[1em] shrink-0" /> <span className="truncate">{task.evidenceUrl}</span>
        </a>
      )}
      {task.evidenceImageUrl && (
        <a href={apiHref(task.evidenceImageUrl)} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element -- a signed API link */}
          <img src={apiHref(task.evidenceImageUrl)} alt={t("Screenshot of the work")} className="max-h-[8em] w-full rounded-[0.6em] border border-[#e6ebf1] object-cover" />
        </a>
      )}

      {task.status === "Review" && mode === null && (
        <div className="flex gap-[0.4em]">
          <button type="button" disabled={busy} onClick={() => run(approveTask(task.id))}
            className="flex items-center gap-[0.3em] rounded-full bg-[#16a34a] px-[0.8em] py-[0.3em] font-semibold text-white disabled:opacity-50">
            <Check className="size-[1em]" /> {t("Approve")}
          </button>
          <button type="button" disabled={busy} onClick={() => setMode("return")}
            className="flex items-center gap-[0.3em] rounded-full border border-[#e6ebf1] px-[0.8em] py-[0.3em] font-semibold text-[#475467]">
            <RotateCcw className="size-[1em]" /> {t("Return")}
          </button>
        </div>
      )}
      {mode === "return" && (
        <div className="space-y-[0.4em]">
          <textarea value={comment} maxLength={1000} rows={2} onChange={(e) => setComment(e.target.value)} className={inputCls} placeholder={t("What should they change?")} />
          <div className="flex gap-[0.4em]">
            <button type="button" disabled={busy || !comment.trim()} onClick={() => run(returnTask(task.id, comment.trim()))}
              className="rounded-full bg-[#1b2d54] px-[0.8em] py-[0.3em] font-semibold text-white disabled:opacity-50">{t("Send back")}</button>
            <button type="button" onClick={() => setMode(null)} className="px-[0.5em] font-semibold text-[#475467]">{t("Cancel")}</button>
          </div>
        </div>
      )}

      {task.canExtend && mode === null && (
        <button type="button" onClick={() => setMode("extend")}
          className="rounded-full border border-[#f59e0b] px-[0.8em] py-[0.3em] font-semibold text-[#a35f00]">{t("Extend once")}</button>
      )}
      {late && !task.canExtend && <p className="font-semibold text-[#c81e1e]">{t("Locked: the one extension was used.")}</p>}
      {mode === "extend" && (
        <div className="flex flex-wrap items-center gap-[0.4em]">
          <input type="date" value={due} min={today()} onChange={(e) => setDue(e.target.value)} className={cn(inputCls, "w-auto")} />
          <button type="button" disabled={busy} onClick={() => run(extendTask(task.id, due))}
            className="rounded-full bg-[#1b2d54] px-[0.8em] py-[0.3em] font-semibold text-white disabled:opacity-50">{t("Extend")}</button>
          <button type="button" onClick={() => setMode(null)} className="px-[0.5em] font-semibold text-[#475467]">{t("Cancel")}</button>
        </div>
      )}
      {err && <p className="text-[#c81e1e]">{err}</p>}
    </div>
  );
}
