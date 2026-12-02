"use client";

import { ExternalLink, Lock, PlayCircle, Star, Users } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { getSubmissionExtras, type PeerSummary } from "@/lib/monitor-api";
import { Card, CardTitle, MentorAvatar, Pill } from "../mentor-area-ui";
import { useApi } from "../use-api";

function Score({ label, value }: { label: string; value: number | null }) {
  return (
    <span className="flex items-center justify-between gap-[0.5em] text-[0.78em]">
      <span className="text-[#475467]">{label}</span>
      <span className="flex items-center gap-[0.2em] font-semibold text-[#1b2d54]">
        <Star className="size-[0.95em] fill-[#f5b400] text-[#f5b400]" /> {value?.toFixed(1) ?? "—"}
      </span>
    </span>
  );
}

function PeerRow({ peer }: { peer: PeerSummary }) {
  const { t } = useI18n();
  return (
    <li className="rounded-[0.9em] border border-[#e6ebf1] p-[0.8em]">
      <div className="flex items-center gap-[0.6em]">
        <MentorAvatar name={peer.fullName} photoUrl={peer.photoUrl} className="size-[2em]" />
        <span className="min-w-0 flex-1 truncate text-[0.85em] font-semibold text-[#1b2d54]">{peer.fullName}</span>
        <span className="text-[0.72em] text-[#64748b]">{peer.count === 1 ? t("1 rating") : t("{n} ratings", { n: peer.count })}</span>
      </div>
      {peer.count > 0 && (
        <div className="mt-[0.5em] grid gap-[0.2em]">
          <Score label={t("Teamwork")} value={peer.teamwork} />
          <Score label={t("Communication")} value={peer.communication} />
          <Score label={t("Delivery")} value={peer.delivery} />
        </div>
      )}
      {peer.comments.length > 0 && (
        <ul className="mt-[0.5em] grid gap-[0.3em]">
          {peer.comments.map((c, i) => (
            <li key={i} className="rounded-[0.6em] bg-[#f7f9fc] px-[0.6em] py-[0.35em] text-[0.78em] text-[#475467]">“{c}”</li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Phase E (3 Dec 2026): the squad's demo video and its members' anonymous peer evaluations, for the monitor. */
export function SubmissionCard({ squadId }: { squadId: string }) {
  const { t } = useI18n();
  const { data } = useApi(() => getSubmissionExtras(squadId), [squadId]);
  if (!data) return null;
  return (
    <Card>
      <CardTitle hint={t("Anonymous: you see the averages and comments, never who wrote them. Students never see theirs.")}>
        <span className="flex items-center gap-[0.4em]"><Users className="size-[1em]" /> {t("Demo and peer evaluation")}</span>
      </CardTitle>
      {data.demoVideoUrl ? (
        <a href={data.demoVideoUrl} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-[0.5em] rounded-[0.9em] bg-[#eef6f6] px-[1em] py-[0.7em] text-[0.88em] font-semibold text-[#0f7378] hover:bg-[#e0f4f2]">
          <PlayCircle className="size-[1.2em] shrink-0" />
          <span className="min-w-0 flex-1 truncate" dir="ltr">{data.demoVideoUrl}</span>
          <ExternalLink className="size-[1em] shrink-0" />
        </a>
      ) : (
        <p className="rounded-[0.9em] bg-[#fff4e0] px-[1em] py-[0.7em] text-[0.85em] font-semibold text-[#a35f00]">{t("No demo video yet.")}</p>
      )}
      {data.demoSetByName && <p className="mt-[0.3em] text-[0.75em] text-[#64748b]">{t("Added by {name}", { name: data.demoSetByName })}</p>}
      <div className="mt-[1em] flex items-center justify-between gap-[0.5em]">
        <h3 className="flex items-center gap-[0.3em] text-[0.9em] font-semibold text-[#1b2d54]"><Lock className="size-[0.9em]" /> {t("Peer evaluation")}</h3>
        <Pill tone="purple" dot={false}>{t("{a} of {b} members rated", { a: data.reviewersDone, b: data.reviewersTotal })}</Pill>
      </div>
      <ul className="mt-[0.6em] grid gap-[0.6em] sm:grid-cols-2">
        {data.peerReviews.map((p) => <PeerRow key={p.studentId} peer={p} />)}
      </ul>
    </Card>
  );
}
