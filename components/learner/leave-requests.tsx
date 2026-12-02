"use client";

import { useEffect, useState } from "react";
import { CalendarOff, LoaderCircle } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api-client";
import { askLeave, cancelLeave, getMyLeave, type LeaveRequest } from "@/lib/interns-api";
import { useT } from "@/lib/i18n/client";
import { currentLocale, tk } from "@/lib/i18n/translate";

const STATUS: Record<LeaveRequest["status"], { label: string; tone: string }> = {
  Pending: { label: tk("Waiting for your monitor"), tone: "bg-[#fff4e0] text-[#a35f00]" },
  Approved: { label: tk("Approved"), tone: "bg-[#dff7ea] text-[#17935f]" },
  Rejected: { label: tk("Not approved"), tone: "bg-[#fdecec] text-[#b83232]" },
  Cancelled: { label: tk("Withdrawn"), tone: "bg-[#eef2f7] text-[#14365a]/70" },
};

const MAX_DAYS = 14;

function isoDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Days off (phase D, 1 Dec 2026): the student asks with the dates and a reason, the monitor answers, and an approved
 * leave moves their open deadlines later by its length. No reminders are sent during it.
 */
export function LeaveCard({ className = "", onChanged }: { className?: string; onChanged: () => void }) {
  const t = useT();
  const [leaves, setLeaves] = useState<LeaveRequest[] | null>(null);
  const [asking, setAsking] = useState(false);
  const today = isoDay(new Date());
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => getMyLeave().then(setLeaves, () => setLeaves([]));
  useEffect(() => {
    let active = true;
    getMyLeave().then(
      (l) => active && setLeaves(l),
      () => active && setLeaves([]),
    );
    return () => {
      active = false;
    };
  }, []);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await askLeave({ startDate: start, endDate: end, reason: reason.trim() });
      setAsking(false);
      setReason("");
      await load();
    } catch (e) {
      const fields = e instanceof ApiError ? e.problem?.errors : undefined;
      setError(fields ? t(Object.values(fields).flat()[0]) : errorMessage(e, "We couldn't send your request. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(id: string) {
    setBusy(true);
    try {
      await cancelLeave(id);
      await load();
      onChanged();
    } catch (e) {
      setError(errorMessage(e, "We couldn't withdraw this request. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  if (!leaves) return null;
  const days = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000) + 1;
  const fmt = (d: string) =>
    new Date(`${d}T00:00:00`).toLocaleDateString(currentLocale() === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short" });
  const input = "rounded-[0.7em] border border-[#14365a]/15 bg-white px-[0.7em] py-[0.4em] font-normal outline-none focus:ring-2 focus:ring-[#12939b]/30";

  return (
    <section className={`min-w-0 p-[1.1em] ${className}`}>
      <div className="flex items-center gap-[0.6em]">
        <h2 className="flex items-center gap-[0.4em] text-[1.3em] font-extrabold text-[#14365a]">
          <CalendarOff className="h-[0.9em] w-[0.9em] text-[#12939b]" /> {t("Leave requests")}
        </h2>
        {!asking && (
          <button type="button" onClick={() => setAsking(true)} className="ms-auto text-[0.85em] font-semibold text-[#12939b] hover:underline">
            {t("Ask for days off")}
          </button>
        )}
      </div>
      <p className="mt-[0.2em] text-[0.78em] text-[#14365a]/65">
        {t("Exams or travel? Ask your monitor. When they approve, your open deadlines move later by the same number of days.")}
      </p>

      {asking && (
        <form
          className="mt-[0.7em] grid gap-[0.6em] rounded-[0.9em] bg-[#eef6fb] p-[0.8em] text-[0.85em]"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="grid gap-[0.6em] sm:grid-cols-2">
            <label className="grid gap-[0.2em] font-semibold text-[#14365a]">
              {t("First day")}
              <input type="date" value={start} min={today} onChange={(e) => setStart(e.target.value)} className={input} />
            </label>
            <label className="grid gap-[0.2em] font-semibold text-[#14365a]">
              {t("Last day")}
              <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={input} />
            </label>
          </div>
          <label className="grid gap-[0.2em] font-semibold text-[#14365a]">
            {t("Reason")}
            <textarea value={reason} maxLength={500} rows={2} onChange={(e) => setReason(e.target.value)} className={input} />
          </label>
          {days > MAX_DAYS && <p className="text-[0.85em] font-semibold text-[#b83232]">{t("A leave is at most {n} days.", { n: MAX_DAYS })}</p>}
          {error && (
            <p role="alert" className="rounded-[0.6em] bg-[#fdecec] px-[0.7em] py-[0.4em] font-semibold text-[#b83232]">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-[0.5em]">
            <button type="button" onClick={() => setAsking(false)} className="rounded-[0.7em] px-[1em] py-[0.45em] font-semibold text-[#14365a]/70">
              {t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={busy || !reason.trim() || days < 1 || days > MAX_DAYS}
              className="flex items-center gap-[0.4em] rounded-[0.7em] bg-[#14365a] px-[1em] py-[0.45em] font-semibold text-white disabled:opacity-50"
            >
              {busy && <LoaderCircle className="h-4 w-4 animate-spin" />} {t("Send to my monitor")}
            </button>
          </div>
        </form>
      )}

      {leaves.length > 0 && (
        <ul className="mt-[0.8em] grid gap-[0.5em]">
          {leaves.map((l) => (
            <li key={l.id} className="rounded-[0.9em] border border-[#14365a]/10 p-[0.6em] text-[0.82em] text-[#14365a]">
              <div className="flex flex-wrap items-center gap-[0.4em]">
                <span className="font-bold">
                  {fmt(l.startDate)} – {fmt(l.endDate)}
                </span>
                <span className="text-[#14365a]/60">· {t("{n} days", { n: l.days })}</span>
                <span className={`ms-auto rounded-full px-[0.6em] py-[0.1em] text-[0.85em] font-semibold ${STATUS[l.status].tone}`}>{t(STATUS[l.status].label)}</span>
              </div>
              <p className="mt-[0.2em] text-[#14365a]/75">{l.reason}</p>
              {l.decisionNote && (
                <p className="mt-[0.2em] text-[#14365a]/75">
                  <span className="font-semibold">{t("Your monitor:")}</span> {l.decisionNote}
                </p>
              )}
              {l.status === "Pending" && (
                <button type="button" disabled={busy} onClick={() => void withdraw(l.id)} className="mt-[0.3em] text-[0.9em] font-semibold text-[#b83232] hover:underline">
                  {t("Withdraw")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
