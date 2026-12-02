"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, ImagePlus, X } from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import type { SquadTask } from "@/lib/interns-api";
import { useT } from "@/lib/i18n/client";

/** The deadline on a task card (2 Dec 2026): days left, due today, or late. */
export function TaskDeadline({ task }: { task: Pick<SquadTask, "dueDate" | "daysLeft" | "isLate" | "extended" | "status"> }) {
  const t = useT();
  if (!task.dueDate || task.daysLeft == null) return null;
  if (task.status === "Done" || task.status === "Review")
    return (
      <p className="mt-[0.3em] flex items-center gap-[0.3em] text-[0.68em] text-[#14365a]/55">
        <Clock className="h-[1em] w-[1em]" aria-hidden="true" /> {t("Due {date}", { date: task.dueDate })}
      </p>
    );

  const late = !!task.isLate;
  const label = late
    ? t("Late")
    : task.daysLeft <= 0
      ? t("Last day today")
      : task.daysLeft === 1
        ? t("1 day left")
        : t("{n} days left", { n: task.daysLeft });
  const tone = late ? "bg-[#fdecec] text-[#b83232]" : task.daysLeft <= 1 ? "bg-[#fff4e0] text-[#a35f00]" : "bg-[#eef2f7] text-[#14365a]/75";
  return (
    <p className="mt-[0.3em] flex flex-wrap items-center gap-[0.3em]">
      <span className={`flex items-center gap-[0.3em] rounded-[0.4em] px-[0.5em] py-[0.15em] text-[0.68em] font-bold ${tone}`}>
        <Clock className="h-[1em] w-[1em]" aria-hidden="true" /> {label}
      </span>
      {task.extended && <span className="text-[0.62em] font-semibold text-[#a35f00]">{t("Extended once")}</span>}
    </p>
  );
}

const MAX_BYTES = 5 * 1024 * 1024;

/** Sends a task to Review: the link to the work and a screenshot, both required (decision of 2 Dec 2026). */
export function TaskEvidenceDialog({
  task,
  onClose,
  onSend,
}: {
  task: SquadTask;
  onClose: () => void;
  onSend: (url: string, screenshot: File) => Promise<void>;
}) {
  const t = useT();
  const [url, setUrl] = useState(task.evidenceUrl ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const validUrl = /^https?:\/\/\S+$/i.test(url.trim());

  return (
    <div role="dialog" aria-modal="true" aria-label={t("Send to Review")} className="fixed inset-0 z-50 grid place-items-center bg-[#0d2b5a]/40 p-4">
      <form
        className="w-full max-w-md rounded-2xl bg-white p-5 text-[#14365a] shadow-xl"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!validUrl) return setError(t("Add the link to your work (https://…)."));
          if (!file) return setError(t("Add a screenshot of your work (a picture up to 5 MB)."));
          setSending(true);
          setError(null);
          try {
            await onSend(url.trim(), file);
          } catch (err) {
            setError(errorMessage(err, "We couldn't send your work. Please try again."));
          } finally {
            setSending(false);
          }
        }}
      >
        <div className="mb-3 flex items-start gap-2">
          <div>
            <h2 className="text-lg font-extrabold">{t("Send to Review")}</h2>
            <p className="text-sm text-[#14365a]/65">{task.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("Close")} className="ms-auto rounded-lg p-1 hover:bg-[#eef2f7]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mb-1 block text-sm font-semibold" htmlFor="evidence-url">
          {t("Link to your work")}
        </label>
        <input
          id="evidence-url"
          type="url"
          dir="ltr"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          maxLength={500}
          placeholder="https://github.com/…/pull/1"
          className="mb-1 w-full rounded-xl border border-[#14365a]/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#12939b]/30"
        />
        <p className="mb-3 text-xs text-[#14365a]/55">{t("A commit, a pull request, a Figma frame or a report.")}</p>

        <span className="mb-1 block text-sm font-semibold">{t("Screenshot")}</span>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#14365a]/20 p-3 text-sm text-[#14365a]/70 hover:bg-[#f6f8fb]">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file
            <img src={preview} alt="" className="max-h-40 rounded-lg object-contain" />
          ) : (
            <>
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
              {t("Choose a picture (PNG, JPG, WEBP or GIF, up to 5 MB)")}
            </>
          )}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            onChange={(e) => {
              const chosen = e.target.files?.[0] ?? null;
              if (chosen && chosen.size > MAX_BYTES) return setError(t("Add a screenshot of your work (a picture up to 5 MB)."));
              setError(null);
              setFile(chosen);
            }}
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-[#fdecec] px-3 py-2 text-sm font-semibold text-[#b83232]">
            {error}
          </p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold hover:bg-[#eef2f7]">
            {t("Cancel")}
          </button>
          <button
            type="submit"
            disabled={sending || !validUrl || !file}
            className="rounded-xl bg-[#14365a] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {sending ? t("Sending…") : t("Send to Review")}
          </button>
        </div>
      </form>
    </div>
  );
}
