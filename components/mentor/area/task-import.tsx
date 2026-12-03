"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n/client";
import { importSquadTasks, type SquadDetail, type TaskImport } from "@/lib/monitor-api";
import { cn } from "@/lib/utils";
import { Dialog, PrimaryButton, SecondaryButton } from "../mentor-area-ui";

/** A CSV the sheet starts from: the headers and one example row per member (Excel opens it with Arabic intact). */
function downloadTemplate(detail: SquadDetail, sprintEnd?: string) {
  const quote = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [
    ["Title", "Description", "Assignee", "Story points", "Deadline"],
    ...detail.members.map((m) => ["", "", m.fullName, "2", sprintEnd ?? ""]),
  ].map((row) => row.map(quote).join(","));
  const blob = new Blob(["﻿" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${detail.squad.name} tasks.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

/**
 * Adds a sprint's tasks from an Excel or CSV sheet (3 Dec 2026): the sheet is read and shown row by row first, and the
 * tasks are added only when every row is right.
 */
export function ImportTasksDialog({ detail, sprintEnd, onClose, onDone }: { detail: SquadDetail; sprintEnd?: string; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<TaskImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const read = (chosen: File) => {
    setFile(chosen);
    setPreview(null);
    setErr(null);
    setBusy(true);
    importSquadTasks(detail.squad.id, chosen, false)
      .then((p) => { setPreview(p); setBusy(false); }, (e) => { setErr(errorMessage(e)); setBusy(false); });
  };
  const save = () => {
    if (!file) return;
    setBusy(true);
    importSquadTasks(detail.squad.id, file, true).then(
      (p) => (p.created > 0 ? onDone() : (setPreview(p), setBusy(false))),
      (e) => { setErr(errorMessage(e)); setBusy(false); });
  };
  const ready = !!preview && !preview.hasErrors;

  return (
    <Dialog title={t("Import tasks from a sheet")} onClose={onClose}
      footer={<>
        <SecondaryButton onClick={onClose}>{t("Cancel")}</SecondaryButton>
        <PrimaryButton disabled={busy || !ready} onClick={save}>
          {preview ? t("Add {n} tasks", { n: preview.rows.length }) : t("Add tasks")}
        </PrimaryButton>
      </>}>
      <p className="text-[0.85em] text-[#475467]">
        {t("Upload an Excel (.xlsx) or CSV file. The first row holds the headers: Title, Description, Assignee (name or e-mail), Story points, Deadline (empty = end of the sprint).")}
      </p>
      <div className="flex flex-wrap gap-[0.5em]">
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          className="inline-flex items-center gap-[0.4em] rounded-full bg-[#1b2d54] px-[1em] py-[0.45em] text-[0.85em] font-semibold text-white hover:bg-[#14365a] disabled:opacity-60">
          <FileSpreadsheet className="size-[1em]" /> {file ? t("Choose another file") : t("Choose a file")}
        </button>
        <button type="button" onClick={() => downloadTemplate(detail, sprintEnd)}
          className="inline-flex items-center gap-[0.4em] rounded-full border border-[#d0d5dd] px-[1em] py-[0.45em] text-[0.85em] font-semibold text-[#1b2d54] hover:bg-[#f4f7fa]">
          <Download className="size-[1em]" /> {t("Download the template")}
        </button>
        <input ref={input} type="file" hidden accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) read(f); }} />
      </div>
      {file && <p className="text-[0.8em] text-[#64748b]">{file.name}{busy && ` · ${t("Reading…")}`}</p>}

      {preview && (
        <>
          <p className={cn("text-[0.85em] font-medium", preview.hasErrors ? "text-[#c81e1e]" : "text-[#067647]")}>
            {preview.hasErrors
              ? t("Fix the rows in red in the sheet and choose it again. Nothing was added.")
              : t("{n} tasks are ready for {sprint}.", { n: preview.rows.length, sprint: preview.sprintName })}
          </p>
          <ul className="max-h-[18em] space-y-[0.4em] overflow-y-auto pe-[0.3em]">
            {preview.rows.map((r) => (
              <li key={r.line} className={cn("rounded-[0.7em] border p-[0.6em] text-[0.8em]",
                r.errors.length ? "border-[#f5c2c2] bg-[#fdf2f2]" : "border-[#e6ebf1] bg-[#f7fafc]")}>
                <div className="flex items-start gap-[0.5em]">
                  <span className="shrink-0 text-[#94a3b8]">{t("Row {n}", { n: r.line })}</span>
                  <span className="min-w-0 flex-1 font-semibold text-[#1b2d54]">{r.title || "—"}</span>
                </div>
                <p className="mt-[0.2em] text-[#475467]">
                  {r.assigneeName ?? t("No one yet")} · {t("{n} pts", { n: r.storyPoints })} · {r.dueDate}
                </p>
                {r.errors.map((e) => <p key={e} className="mt-[0.2em] text-[#c81e1e]">{t(e)}</p>)}
              </li>
            ))}
          </ul>
        </>
      )}
      {err && <p className="text-[0.85em] text-[#c81e1e]">{err}</p>}
    </Dialog>
  );
}
