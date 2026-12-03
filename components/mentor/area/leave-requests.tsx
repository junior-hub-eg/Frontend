"use client";

import { useState } from "react";
import { AlertTriangle, CalendarOff, Check, X } from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n/client";
import { decideLeave, getLeaveRequests, type LeaveRequestRow, type RiskReason, type SquadRow } from "@/lib/monitor-api";
import { Card, CardTitle, Pill, inputCls } from "../mentor-area-ui";
import { useApi } from "../use-api";

const RISK_TEXT: Record<RiskReason, string> = {
  BehindSchedule: "Behind the sprint schedule",
  LateTasks: "Two or more late tasks",
  BlockedTasks: "A task has been blocked for 2 days",
  InactiveMembers: "Half the members have been inactive for 5 days",
};

/** The hourly watch flagged the squad (phase D): why, so the monitor can step in. */
export function AtRiskBanner({ squad }: { squad: SquadRow }) {
  const { t } = useI18n();
  if (!squad.atRiskSinceUtc || !squad.riskReasons?.length) return null;
  return (
    <div role="alert" className="mt-[1em] flex items-start gap-[0.7em] rounded-[0.9em] border border-[#f5c2c2] bg-[#fdecec] px-[1em] py-[0.8em] text-[0.88em] text-[#9b1c1c]">
      <AlertTriangle className="mt-[0.1em] size-[1.2em] shrink-0" aria-hidden="true" />
      <div>
        <p className="font-bold">{t("This squad is at risk")}</p>
        <ul className="mt-[0.3em] list-disc space-y-[0.15em] ps-[1.2em]">
          {squad.riskReasons.map((r) => <li key={r}>{t(RISK_TEXT[r] ?? r)}</li>)}
        </ul>
      </div>
    </div>
  );
}

const STATUS_TONE = { Pending: "orange", Approved: "green", Rejected: "red", Cancelled: "gray" } as const;
const STATUS_TEXT = { Pending: "Waiting for you", Approved: "Approved", Rejected: "Not approved", Cancelled: "Withdrawn" } as const;

/** Leave requests of one squad: the monitor approves (deadlines move later) or rejects with a note. */
export function LeaveRequestsCard({ squadId, onChanged }: { squadId: string; onChanged: () => void }) {
  const { t } = useI18n();
  const { data, reload } = useApi(() => getLeaveRequests(), []);
  const rows = (data ?? []).filter((r) => r.squadId === squadId && r.status !== "Cancelled");
  if (rows.length === 0) return null;
  const pending = rows.filter((r) => r.status === "Pending");
  const shown = [...pending, ...rows.filter((r) => r.status !== "Pending").slice(0, 3)];
  return (
    <Card>
      <CardTitle hint={t("An approved leave moves the student's open deadlines later by its length.")}>
        <span className="flex items-center gap-[0.4em]"><CalendarOff className="size-[1em]" /> {t("Leave requests")}</span>
      </CardTitle>
      <ul className="space-y-[0.8em]">
        {shown.map((r) => <LeaveRow key={r.id} row={r} onDone={() => { reload(); onChanged(); }} />)}
      </ul>
    </Card>
  );
}

function LeaveRow({ row, onDone }: { row: LeaveRequestRow; onDone: () => void }) {
  const { t } = useI18n();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const decide = (approve: boolean) => {
    setBusy(true);
    setErr(null);
    decideLeave(row.id, approve, note.trim()).then(onDone, (e) => { setErr(errorMessage(e)); setBusy(false); });
  };
  return (
    <li className="rounded-[0.9em] border border-[#e6ebf1] px-[1em] py-[0.8em] text-[0.88em]">
      <div className="flex flex-wrap items-center justify-between gap-[0.5em]">
        <p className="font-semibold text-[#1b2d54]">
          {row.studentName} · {row.startDate} → {row.endDate} ({t(row.days === 1 ? "1 day" : "{n} days", { n: row.days })})
        </p>
        <Pill tone={STATUS_TONE[row.status]}>{t(STATUS_TEXT[row.status])}</Pill>
      </div>
      <p className="mt-[0.3em] text-[#475467]">{row.reason}</p>
      {row.decisionNote && <p className="mt-[0.3em] text-[#64748b]">{t("Note:")} {row.decisionNote}</p>}
      {row.status === "Pending" && !rejecting && (
        <div className="mt-[0.6em] flex gap-[0.4em]">
          <button type="button" disabled={busy} onClick={() => decide(true)}
            className="flex items-center gap-[0.3em] rounded-full bg-[#16a34a] px-[0.9em] py-[0.3em] font-semibold text-white disabled:opacity-50">
            <Check className="size-[1em]" /> {t("Approve")}
          </button>
          <button type="button" disabled={busy} onClick={() => setRejecting(true)}
            className="flex items-center gap-[0.3em] rounded-full border border-[#e6ebf1] px-[0.9em] py-[0.3em] font-semibold text-[#475467]">
            <X className="size-[1em]" /> {t("Reject")}
          </button>
        </div>
      )}
      {rejecting && (
        <div className="mt-[0.6em] space-y-[0.4em]">
          <textarea value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} className={inputCls} placeholder={t("Why not? (optional)")} />
          <div className="flex gap-[0.4em]">
            <button type="button" disabled={busy} onClick={() => decide(false)}
              className="rounded-full bg-[#c81e1e] px-[0.9em] py-[0.3em] font-semibold text-white disabled:opacity-50">{t("Reject")}</button>
            <button type="button" onClick={() => setRejecting(false)} className="px-[0.5em] font-semibold text-[#475467]">{t("Cancel")}</button>
          </div>
        </div>
      )}
      {err && <p className="mt-[0.4em] text-[#c81e1e]">{err}</p>}
    </li>
  );
}
