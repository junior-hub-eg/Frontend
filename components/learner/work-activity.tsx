"use client";

import { useEffect, useState } from "react";
import { GitCommitHorizontal, GitMerge, GitPullRequest, MessageCircle, PenTool } from "lucide-react";
import { getSquadActivity, type SquadWorkActivity, type WorkActivityKind } from "@/lib/interns-api";
import { useT } from "@/lib/i18n/client";
import { currentLocale, tk } from "@/lib/i18n/translate";

const KIND: Record<WorkActivityKind, { label: string; Icon: typeof PenTool; tone: string }> = {
  Commit: { label: tk("pushed a commit"), Icon: GitCommitHorizontal, tone: "bg-[#14365a]" },
  PullRequestOpened: { label: tk("opened a pull request"), Icon: GitPullRequest, tone: "bg-[#12939b]" },
  PullRequestMerged: { label: tk("merged a pull request"), Icon: GitMerge, tone: "bg-[#7c3aed]" },
  FigmaVersion: { label: tk("saved a Figma version"), Icon: PenTool, tone: "bg-[#f24e1e]" },
  FigmaComment: { label: tk("commented in Figma"), Icon: MessageCircle, tone: "bg-[#a259ff]" },
};

const SHOWN = 6;

/**
 * The squad's code and design activity from the GitHub and Figma webhooks (phase C, 2 Dec 2026), with the student's XP
 * from it today against the daily most the admin allows.
 */
export function WorkActivityCard({ className = "" }: { className?: string }) {
  const t = useT();
  const [data, setData] = useState<SquadWorkActivity | null>(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let active = true;
    getSquadActivity().then(
      (d) => active && setData(d),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  if (!data) return null;
  const items = all ? data.items : data.items.slice(0, SHOWN);
  const xp = data.xpToday ?? 0;
  const max = data.xpDailyMax;
  const when = (iso: string) =>
    new Date(iso).toLocaleString(currentLocale() === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <section className={`min-w-0 p-[1.1em] ${className}`}>
      <div className="flex flex-wrap items-center gap-[0.6em]">
        <h2 className="text-[1.3em] font-extrabold text-[#14365a]">{t("Code & design activity")}</h2>
        <span className="ms-auto rounded-full bg-[#dff7ea] px-[0.8em] py-[0.2em] text-[0.8em] font-bold text-[#17935f]" dir="ltr">
          {max ? `${xp} / ${max} XP` : `${xp} XP`}
        </span>
      </div>
      <p className="mt-[0.2em] text-[0.78em] text-[#14365a]/65">
        {max ? t("Your XP today from commits, merged pull requests and Figma versions. It stops at the daily limit.") : t("Your XP today from commits, merged pull requests and Figma versions.")}
      </p>
      {max !== null && max > 0 && (
        <div className="mt-[0.5em] h-[0.45em] overflow-hidden rounded-full bg-[#14365a]/10">
          <div className="h-full rounded-full bg-[#17935f]" style={{ width: `${Math.min(100, (xp / max) * 100)}%` }} />
        </div>
      )}
      {items.length === 0 ? (
        <p className="mt-[0.8em] text-[0.8em] text-[#14365a]/55">{t("No commits or Figma versions yet. They show here as soon as GitHub or Figma reports them.")}</p>
      ) : (
        <ul className="mt-[0.8em] grid gap-[0.55em]">
          {items.map((a) => {
            const k = KIND[a.kind];
            return (
              <li key={a.id} className="flex min-w-0 items-start gap-[0.55em]">
                <span className={`mt-[0.1em] grid size-[1.5em] shrink-0 place-items-center rounded-full text-white ${k.tone}`}>
                  <k.Icon className="size-[0.85em]" />
                </span>
                <div className="min-w-0 flex-1 text-[0.82em] leading-snug text-[#14365a]">
                  <p>
                    <span className="font-semibold">{a.studentName ?? a.actor ?? t("Someone outside the squad")}</span> {t(k.label)}
                    {a.xpAwarded > 0 && <span className="ms-[0.4em] font-bold text-[#17935f]">+{a.xpAwarded} XP</span>}
                  </p>
                  {a.url ? (
                    <a href={a.url} target="_blank" rel="noopener noreferrer" className="block truncate text-[#12939b] hover:underline">
                      {a.title}
                    </a>
                  ) : (
                    <p className="truncate text-[#14365a]/75">{a.title}</p>
                  )}
                  <p className="text-[0.85em] text-[#14365a]/50">{when(a.occurredUtc)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {data.items.length > SHOWN && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-[0.7em] text-[0.8em] font-semibold text-[#12939b] hover:underline">
          {all ? t("Show less") : t("Show all ({count})", { count: data.items.length })}
        </button>
      )}
    </section>
  );
}
