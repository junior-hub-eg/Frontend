"use client";

import { useEffect, useState, type DragEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  ListChecks,
  MoreHorizontal,
  OctagonAlert,
  Plane,
  Plus,
  Star,
  Target,
  Timer,
  Trophy,
} from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import {
  apiHref,
  blockTask,
  getSquadLinks,
  moveTask,
  sendTaskEvidence,
  type SquadLinks,
  type Leaderboard as LeaderboardData,
  type Squad,
  type SquadTask,
  type Sprint,
  type TaskBoard as TaskBoardData,
  type TaskStatus,
  unblockTask,
} from "@/lib/interns-api";
import { mentorAvatar } from "@/lib/avatars";
import { avatarFor, memberIndex, ROLE_TITLE, ROLE_TAG, useInterns } from "./interns-data";
import { LinkChips, MyAccountsEditor } from "./work-links";
import { WorkActivityCard } from "./work-activity";
import { LeaveCard } from "./leave-requests";
import { ProjectSubmitCard } from "./ProjectSubmitCard";
import { DemoVideoCard, PeerReviewCard } from "./submission-extras";
import { ProjectClockCard } from "./project-clock-card";
import { useT } from "@/lib/i18n/client";
import { currentLocale, tk } from "@/lib/i18n/translate";
import RedirectToSquad, { SQUAD_PAGE } from "./RedirectToSquad";
import { TeamChatButton } from "./TeamChat";
import { SquadCompetitorDialog } from "./SquadCompetitorDialog";
import { getConversations, openChat } from "@/lib/chat-api";
import { CatalogLinks, ProjectLogo } from "@/components/learner/ProjectCatalogParts";
import { TaskDeadline, TaskEvidenceDialog } from "./task-evidence";

const IMG = "/images/Intern";
const BG = `${IMG}/bg-park.png`;

const STATS = [
  { key: "total", label: tk("Total Tasks"), icon: ListChecks, color: "#4a9df8", bg: "#eaf4fe" },
  { key: "done", label: tk("Completed"), icon: CheckCircle2, color: "#2fb36b", bg: "#e6f6ee" },
  { key: "left", label: tk("Remaining"), icon: Timer, color: "#ef5b5b", bg: "#fdecec" },
  { key: "points", label: tk("Story Points"), icon: Star, color: "#f5a623", bg: "#fff6dc" },
] as const;

const COLUMN_STYLE: Record<TaskStatus, { title: string; bg: string; dot: string; add: string }> = {
  ToDo: { title: tk("To Do"), bg: "#eceef3", dot: "#64748b", add: "#14365a" },
  InProgress: { title: tk("In Progress"), bg: "#dcecfb", dot: "#3b82f6", add: "#2f7fd6" },
  Review: { title: tk("Review"), bg: "#ffefd9", dot: "#ff9a1f", add: "#f08a00" },
  Done: { title: tk("Done"), bg: "#d8f0df", dot: "#2fb36b", add: "#2fb36b" },
};

const ORDER: TaskStatus[] = ["ToDo", "InProgress", "Review", "Done"];

/** The board's columns: the task statuses, plus Blocked (3 Dec 2026), which holds blocked tasks whatever their status. */
type BoardColumn = TaskStatus | "Blocked";
const BLOCKED_STYLE = { title: tk("Blocked"), bg: "#fbe3e3", dot: "#d64545", add: "#d64545" };

const SQUAD_COLORS = ["#b07fd6", "#3b9cf5", "#52d6b0", "#7fe8d6", "#3b9cf5", "#a31818", "#f9a8b8"];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/** "sep 21 - sep 27, 2026", like the Figma ("21 سبتمبر - 27 سبتمبر 2026" in Arabic). */
function sprintDates(start: string, end: string) {
  const [, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (currentLocale() === "ar") return `${sd} ${MONTHS_AR[sm - 1]} - ${ed} ${MONTHS_AR[em - 1]} ${ey}`;
  return `${MONTHS[sm - 1]} ${sd} - ${MONTHS[em - 1]} ${ed}, ${ey}`;
}

const glass = "rounded-[1.6em] border border-white/80 bg-white/40 shadow-lg shadow-[#14365a]/10 backdrop-blur-md";
const solid = "rounded-[1.6em] border border-white bg-white shadow-lg shadow-[#14365a]/10";

/** Unread messages on a teammate's or the monitor's avatar. */
function AvatarBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -end-[0.2em] -top-[0.2em] z-10 grid h-[1.6em] min-w-[1.6em] place-items-center rounded-full bg-[#ef5b5b] px-[0.35em] text-[0.7em] font-bold text-white ring-2 ring-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * The team: the squad's monitor, then the members. Clicking the monitor or a teammate opens a private chat with them
 * (decision of 22 Oct 2026); "Team chat" opens the list with the squad's group chat.
 */
function TeamCard({
  squad,
  unreadFor,
  unreadTotal,
  onChat,
}: {
  squad: Squad | null;
  unreadFor: (key: string) => number;
  unreadTotal: number;
  /** A person's id for a private chat; undefined for the squad's chat. */
  onChat: (key: string | undefined) => void;
}) {
  const t = useT();
  return (
    <section className="flex min-w-0 flex-col gap-[0.8em]">
      <div className={`${glass} flex items-center gap-[1em] p-[1em]`}>
        {squad?.projectLogoUrl ? (
          <ProjectLogo src={squad.projectLogoUrl} title={squad.projectTitle ?? ""} className="h-[4.6em] w-[4.6em] rounded-[1em]" />
        ) : (
          <span className="grid h-[4.6em] w-[4.6em] shrink-0 place-items-center rounded-[1em] bg-gradient-to-br from-[#d4f6f3] to-[#b4e8f2] text-[#12939b]">
            <BrainCircuit className="h-[2.6em] w-[2.6em]" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-[0.5em] text-[2.1em] font-extrabold leading-tight text-[#14365a]">
            {squad ? t("{name} Team", { name: squad.name }) : "\u00a0"}
            <span className="flex items-center gap-[0.3em] rounded-full bg-[#d7f5e4] px-[0.6em] py-[0.15em] text-[0.38em] font-bold text-[#1f9d5b]">
              <span className="h-[0.7em] w-[0.7em] rounded-full bg-[#2fb36b]" /> {t("Active")}
            </span>
          </h1>
          <p className="text-[1.25em] font-bold text-[#14365a]">{squad?.projectTitle}</p>
          <p className="mt-[0.2em] text-[0.8em] text-[#14365a]/75">
            {squad?.projectDescription}
          </p>
          {squad && (
            <p className="mt-[0.4em] flex flex-wrap items-center gap-[0.4em] text-[0.72em] font-semibold text-[#14365a]/80">
              <span className="rounded-full bg-[#e4f1fb] px-[0.7em] py-[0.15em]">{t("{level} level", { level: t(squad.level) })}</span>
              {squad.projectDurationWeeks ? (
                <span className="rounded-full bg-[#e4f1fb] px-[0.7em] py-[0.15em]">{t("{n} weeks", { n: squad.projectDurationWeeks })}</span>
              ) : null}
              <Link href={`/learner/projects/${encodeURIComponent(squad.id)}/brief`} className="rounded-full bg-[#14757d] px-[0.8em] py-[0.15em] text-white hover:opacity-90">
                {t("Project brief (PRD)")}
              </Link>
            </p>
          )}
          <CatalogLinks links={squad?.projectLinks} className="mt-[0.5em]" />
        </div>
        {squad && (
          <div className="ms-auto shrink-0 self-start">
            <TeamChatButton unread={unreadTotal} onClick={() => onChat(undefined)} />
          </div>
        )}
      </div>

      <div className={`${solid} min-w-0 p-[1em]`}>
        <ul className="flex items-center gap-[1.2em] overflow-x-auto pb-[0.2em]">
          {/* The project's monitor (a mentor picked for the squad), then the members. */}
          {squad?.monitor && (
            <li className="flex min-w-[9em] shrink-0 flex-col items-center border-e border-[#e3ebf3] pe-[1.2em] text-center">
              <button
                type="button"
                onClick={() => onChat(squad.monitor!.id)}
                aria-label={t("Chat with {name}", { name: squad.monitor.fullName })}
                title={t("Chat with {name}", { name: squad.monitor.fullName })}
                className="relative rounded-full transition-transform hover:scale-105"
              >
                <AvatarBadge count={unreadFor(squad.monitor.id)} />
                <span
                  className="relative block h-[5.2em] w-[5.2em] overflow-hidden rounded-full shadow-md ring-[0.25em] ring-[#12939b]"
                  style={{ backgroundColor: mentorAvatar(squad.monitor).bg }}
                >
                  <Image src={mentorAvatar(squad.monitor).src} alt="" fill sizes="96px" className="object-cover" />
                </span>
              </button>
              <span className="mt-[0.5em] whitespace-nowrap text-[0.95em] font-bold text-[#14365a]">{squad.monitor.fullName}</span>
              <span className="mt-[0.15em] rounded-full bg-[#e9f7f4] px-[0.7em] py-[0.1em] text-[0.7em] font-bold text-[#12939b]">{t("Monitor")}</span>
              <span className="mt-[0.15em] max-w-[11em] truncate text-[0.7em] text-[#14365a]/60">{t(squad.monitor.title)}</span>
            </li>
          )}
          {squad?.members.map((m, i) => {
            const avatar = avatarFor(m.photoUrl, i);
            return (
              <li key={m.studentId} className="flex min-w-[9em] shrink-0 flex-col items-center text-center">
                {m.isMe ? (
                  <span
                    className="relative h-[5.2em] w-[5.2em] overflow-hidden rounded-full shadow-md ring-[0.25em] ring-white"
                    style={{ backgroundColor: avatar.bg }}
                  >
                    <Image src={avatar.src} alt="" fill sizes="96px" className="object-cover" />
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onChat(m.studentId)}
                    aria-label={t("Chat with {name}", { name: m.fullName })}
                    title={t("Chat with {name}", { name: m.fullName })}
                    className="relative rounded-full transition-transform hover:scale-105"
                  >
                    <AvatarBadge count={unreadFor(m.studentId)} />
                    <span
                      className="relative block h-[5.2em] w-[5.2em] overflow-hidden rounded-full shadow-md ring-[0.25em] ring-white"
                      style={{ backgroundColor: avatar.bg }}
                    >
                      <Image src={avatar.src} alt="" fill sizes="96px" className="object-cover" />
                    </span>
                  </button>
                )}
                <span className="mt-[0.5em] whitespace-nowrap text-[0.95em] font-bold text-[#14365a]">{m.fullName}</span>
                <span className="text-[0.75em] text-[#14365a]/60">{t(ROLE_TITLE[m.role])}</span>
              </li>
            );
          })}
          <li className="flex shrink-0 flex-col items-center">
            <button
              type="button"
              aria-label={t("Add members")}
              className="grid h-[5.2em] w-[5.2em] place-items-center rounded-[1.2em] bg-[#e8f1fb] text-[#14365a] hover:bg-[#d9e8f8]"
            >
              <Plus className="h-[1.8em] w-[1.8em]" />
            </button>
            <span className="mt-[0.5em] text-[0.7em] text-[#14365a]/60">{t("Add Members")}</span>
          </li>
        </ul>
      </div>
    </section>
  );
}

function SprintCard({ sprint }: { sprint: Sprint | null }) {
  const t = useT();
  const percent = sprint?.progressPercent ?? 0;
  const values = {
    total: sprint?.tasksTotal,
    done: sprint?.tasksDone,
    left: sprint ? sprint.tasksTotal - sprint.tasksDone : undefined,
    points: sprint?.storyPointsTotal,
  };
  return (
    <section className={`${solid} min-w-0 p-[1.1em]`}>
      <div className="flex flex-wrap items-start gap-[1em]">
        <span className="grid h-[3.4em] w-[3.4em] place-items-center rounded-[0.9em] bg-[#d6f3f0] text-[#12939b]">
          <Target className="h-[1.8em] w-[1.8em]" />
        </span>
        <div>
          <h2 className="text-[1.7em] font-extrabold leading-tight text-[#14365a]">{sprint?.name ?? "\u00a0"}</h2>
          <p className="text-[0.8em] text-[#14365a]/60">{sprint ? sprintDates(sprint.startDate, sprint.endDate) : "\u00a0"}</p>
        </div>
        <div className="ms-auto text-end">
          <span className="inline-flex items-center gap-[0.4em] rounded-[0.6em] bg-[#eef2f7] px-[0.7em] py-[0.25em] text-[0.75em] text-[#14365a]/70">
            <Calendar className="h-[1em] w-[1em]" /> {sprint?.daysLeft === 1 ? t("1 day left") : t("{n} days left", { n: sprint?.daysLeft ?? 0 })}
          </span>
          <p className="mt-[0.2em] text-[2em] font-extrabold leading-none text-[#14365a]">{percent}%</p>
          <p className="mt-[0.2em] text-[0.75em] text-[#14365a]/70">
            {t("{n} of {total} tasks done", { n: sprint?.tasksDone ?? 0, total: sprint?.tasksTotal ?? 0 })}
          </p>
        </div>
      </div>

      <div className="mt-[0.6em] h-[0.9em] overflow-hidden rounded-full bg-[#cfeee9]">
        <div className="h-full rounded-full bg-[#138a8a]" style={{ width: `${percent}%` }} />
      </div>

      <ul className="mt-[0.9em] grid grid-cols-2 gap-[0.7em] sm:grid-cols-4">
        {STATS.map((s) => (
          <li key={s.label} className="flex items-center gap-[0.7em] rounded-[1em] p-[0.7em]" style={{ backgroundColor: s.bg }}>
            <span
              className="grid h-[2.4em] w-[2.4em] shrink-0 place-items-center rounded-[0.6em]"
              style={{ backgroundColor: `${s.color}26`, color: s.color }}
            >
              <s.icon className="h-[1.2em] w-[1.2em]" />
            </span>
            <span className="leading-tight">
              <span className="block text-[0.75em] text-[#14365a]/70">{t(s.label)}</span>
              <span className="block text-[1.05em] font-bold text-[#14365a]">{values[s.key] ?? "–"}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TaskCard({
  task,
  avatarIndex,
  onMove,
  onChanged,
}: {
  task: SquadTask;
  avatarIndex: number;
  onMove: (task: SquadTask, to: TaskStatus) => void;
  onChanged: () => void;
}) {
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  // Decisions of 1–2 Dec 2026: Done is the monitor's, and a late task is locked.
  const locked = task.status === "Done" || !!task.isLate;
  const moves = locked ? [] : BOARD_COLUMNS.filter((s) => s !== task.status && s !== "Done");
  // Phase D: the assignee says what blocks an open task; the monitor is told.
  const canBlock = task.isMine && !task.isLate && (task.status === "ToDo" || task.status === "InProgress");

  async function saveBlock(clear: boolean) {
    setBusy(true);
    setBlockError(null);
    try {
      if (clear) await unblockTask(task.id);
      else await blockTask(task.id, reason.trim());
      setBlocking(false);
      setReason("");
      onChanged();
    } catch (e) {
      setBlockError(errorMessage(e, "We couldn't save this. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  const tag = task.assignee ? ROLE_TAG[task.assignee.role] : null;
  const avatar = task.assignee ? avatarFor(task.assignee.photoUrl, avatarIndex) : null;

  return (
    <li
      draggable={task.isMine && !locked}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`relative min-w-0 rounded-[0.9em] bg-white p-[0.7em] shadow-sm ${task.isMine && !locked ? "cursor-grab active:cursor-grabbing" : ""} ${
        task.isMine && task.status === "Review" ? "border-s-[0.3em] border-s-[#ff9a1f]" : ""
      } ${task.isLate || task.blockedReason ? "border-s-[0.3em] border-s-[#d64545]" : ""}`}
    >
      <p className="text-[0.85em] font-semibold text-[#14365a]">{task.title}</p>
      <TaskDeadline task={task} />
      {task.blockedReason && (
        <p className="mt-[0.4em] flex items-start gap-[0.3em] rounded-[0.5em] bg-[#fdecec] px-[0.5em] py-[0.3em] text-[0.7em] text-[#b83232]">
          <OctagonAlert className="mt-[0.1em] h-[1.1em] w-[1.1em] shrink-0" />
          <span>
            <span className="font-bold">{t("Blocked:")}</span> {task.blockedReason}
          </span>
        </p>
      )}
      {blocking && (
        <form
          className="mt-[0.4em] grid gap-[0.3em]"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) void saveBlock(false);
          }}
        >
          <textarea
            value={reason}
            maxLength={500}
            rows={2}
            autoFocus
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("What stops you? Your monitor will see it.")}
            aria-label={t("What blocks this task")}
            className="w-full rounded-[0.5em] border border-[#14365a]/15 px-[0.5em] py-[0.3em] text-[0.75em] outline-none focus:ring-2 focus:ring-[#d64545]/30"
          />
          <div className="flex justify-end gap-[0.3em] text-[0.7em]">
            <button type="button" onClick={() => setBlocking(false)} className="rounded-[0.5em] px-[0.6em] py-[0.25em] font-semibold text-[#14365a]/70">
              {t("Cancel")}
            </button>
            <button type="submit" disabled={busy || !reason.trim()} className="rounded-[0.5em] bg-[#d64545] px-[0.7em] py-[0.25em] font-semibold text-white disabled:opacity-50">
              {t("Tell my monitor")}
            </button>
          </div>
        </form>
      )}
      {blockError && <p className="mt-[0.3em] text-[0.7em] font-semibold text-[#b83232]">{blockError}</p>}
      {task.returnComment && task.status !== "Done" && (
        <p className="mt-[0.4em] rounded-[0.5em] bg-[#fff4e0] px-[0.5em] py-[0.3em] text-[0.7em] text-[#8a5300]">
          <span className="font-bold">{t("Your monitor:")}</span> {task.returnComment}
        </p>
      )}
      {task.evidenceUrl && (
        <a
          href={task.evidenceUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-[0.3em] block truncate text-[0.7em] font-semibold text-[#12939b] underline"
        >
          {task.evidenceUrl}
        </a>
      )}
      {task.evidenceImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- a signed API link, not a static asset
        <img src={apiHref(task.evidenceImageUrl)} alt={t("Screenshot of the work")} className="mt-[0.3em] max-h-[6em] w-full rounded-[0.5em] object-cover" />
      )}
      <div className="mt-[0.5em] flex flex-wrap items-center gap-[0.4em]">
        {avatar && (
          <span
            className="relative h-[1.9em] w-[1.9em] shrink-0 overflow-hidden rounded-full ring-2 ring-white"
            style={{ backgroundColor: avatar.bg }}
            title={task.assignee?.firstName}
          >
            <Image src={avatar.src} alt="" fill sizes="32px" className="object-cover" />
          </span>
        )}
        {tag && (
          <span
            className="rounded-[0.4em] px-[0.6em] py-[0.15em] text-[0.65em] font-bold"
            style={{ backgroundColor: tag.bg, color: tag.text }}
          >
            {t(tag.label)}
          </span>
        )}
        <span className="text-[0.65em] text-[#14365a]/60">{t("{n} pts", { n: task.storyPoints })}</span>
        {task.isMine && (
          <span className="rounded-[0.4em] bg-[#d7f5e4] px-[0.6em] py-[0.15em] text-[0.6em] font-semibold text-[#1f9d5b]">
            {t("Assigned to you")}
          </span>
        )}
        {task.isMine && (moves.length > 0 || canBlock) ? (
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={t("Move {title}", { title: task.title })}
            aria-expanded={menuOpen}
            className="ms-auto rounded-[0.4em] text-[#14365a]/50 hover:text-[#14365a]"
          >
            <MoreHorizontal className="h-[1.1em] w-[1.1em]" />
          </button>
        ) : (
          <MoreHorizontal className="ms-auto h-[1.1em] w-[1.1em] text-[#14365a]/30" aria-hidden="true" />
        )}
      </div>

      {menuOpen && (
        <div className="absolute end-[0.5em] top-full z-20 mt-[0.2em] w-[11em] rounded-[0.7em] border border-[#14365a]/10 bg-white p-[0.3em] shadow-lg">
          {moves.map((to) => (
            <button
              key={to}
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onMove(task, to);
              }}
              className="w-full rounded-[0.5em] px-[0.6em] py-[0.4em] text-start text-[0.75em] font-semibold text-[#14365a] hover:bg-[#eef2f7]"
            >
              {to === "Review" ? t("Send to Review") : t("Move to {column}", { column: t(COLUMN_STYLE[to].title) })}
            </button>
          ))}
          {canBlock && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMenuOpen(false);
                if (task.blockedReason) void saveBlock(true);
                else setBlocking(true);
              }}
              className="w-full rounded-[0.5em] px-[0.6em] py-[0.4em] text-start text-[0.75em] font-semibold text-[#b83232] hover:bg-[#fdecec]"
            >
              {task.blockedReason ? t("Clear the block") : t("I'm blocked")}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** "To Do" to "In Progress" to "Review" to "Done" (3 Dec 2026: In Progress is back, so the squad sees who is working on what). */
const BOARD_COLUMNS: TaskStatus[] = ORDER;

function TaskBoard({
  board,
  members,
  onMove,
  onChanged,
  message,
}: {
  board: TaskBoardData | null;
  members: Map<string, number>;
  onMove: (task: SquadTask, to: TaskStatus) => void;
  onChanged: () => void;
  message: string | null;
}) {
  const t = useT();
  const [over, setOver] = useState<BoardColumn | null>(null);
  // The task dropped on Blocked, waiting for its reason.
  const [toBlock, setToBlock] = useState<SquadTask | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  const statusColumns = (board?.columns ?? ORDER.map((status) => ({ status, tasks: [] as SquadTask[] }))).filter(
    (c) => BOARD_COLUMNS.includes(c.status) || c.tasks.length > 0,
  );
  const allTasks = statusColumns.flatMap((c) => c.tasks);
  // 3 Dec 2026: a blocked task sits in its own Blocked column (after In Progress) until the block is cleared.
  const isBlocked = (task: SquadTask) => !!task.blockedReason && task.status !== "Done" && task.status !== "Review";
  const blocked = allTasks.filter(isBlocked);
  const columns: { key: BoardColumn; tasks: SquadTask[] }[] = statusColumns.flatMap((c) => {
    const own = { key: c.status as BoardColumn, tasks: c.tasks.filter((task) => !isBlocked(task)) };
    return c.status === "InProgress" ? [own, { key: "Blocked" as const, tasks: blocked }] : [own];
  });
  if (!columns.some((c) => c.key === "Blocked")) columns.splice(Math.min(1, columns.length), 0, { key: "Blocked", tasks: blocked });

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setBlockError(null);
    try {
      await action();
      onChanged();
      return true;
    } catch (err) {
      setBlockError(errorMessage(err, "We couldn't save this. Please try again."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function drop(e: DragEvent, column: BoardColumn) {
    e.preventDefault();
    setOver(null);
    const task = allTasks.find((x) => x.id === e.dataTransfer.getData("text/plain"));
    if (!task) return;
    if (column === "Blocked") {
      if (isBlocked(task)) return;
      if (!task.isMine || task.isLate || (task.status !== "ToDo" && task.status !== "InProgress")) {
        setBlockError(t("Only your own open task can be blocked."));
        return;
      }
      setReason("");
      setBlockError(null);
      setToBlock(task);
      return;
    }
    if (isBlocked(task)) {
      // Out of Blocked: the block is cleared, then the task moves on if it goes to another column.
      void run(() => unblockTask(task.id)).then((ok) => {
        if (ok && task.status !== column) onMove(task, column);
      });
      return;
    }
    if (task.status !== column) onMove(task, column);
  }

  return (
    <section className={`${solid} min-w-0 p-[1.1em]`}>
      <div className="mb-[0.9em] flex items-center">
        <h2 className="flex items-center gap-[0.5em] text-[1.5em] font-extrabold text-[#14365a]">
          <svg className="h-[1em] w-[1em]" viewBox="0 0 24 24" fill="#14365a" aria-hidden="true">
            <rect x="3" y="3" width="8" height="10" rx="2" />
            <rect x="13" y="3" width="8" height="6" rx="2" />
            <rect x="3" y="15" width="8" height="6" rx="2" />
            <rect x="13" y="11" width="8" height="10" rx="2" />
          </svg>
          {t("Task Board")}
        </h2>
        <div className="ms-auto flex gap-[0.4em]">
          <span className="grid h-[1.6em] w-[1.6em] place-items-center rounded-[0.4em] bg-[#14365a] text-white">
            <ArrowLeft className="h-[1em] w-[1em]" />
          </span>
          <span className="grid h-[1.6em] w-[1.6em] place-items-center rounded-[0.4em] bg-[#14365a] text-white">
            <ArrowRight className="h-[1em] w-[1em]" />
          </span>
        </div>
      </div>

      {message && (
        <p role="status" className="mb-[0.8em] rounded-[0.7em] bg-[#fdecec] px-[0.8em] py-[0.5em] text-[0.8em] font-semibold text-[#b83232]">
          {message}
        </p>
      )}

      <div className="flex gap-[1em] overflow-x-auto pb-[0.4em]">
        {columns.map((col) => {
          const style = col.key === "Blocked" ? BLOCKED_STYLE : COLUMN_STYLE[col.key];
          return (
            <div
              key={col.key}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(col.key);
              }}
              onDragLeave={() => setOver((o) => (o === col.key ? null : o))}
              onDrop={(e) => drop(e, col.key)}
              className={`w-[17em] shrink-0 rounded-[1.1em] p-[0.8em] transition-shadow ${over === col.key ? "ring-2 ring-[#14365a]/40" : ""}`}
              style={{ backgroundColor: style.bg }}
            >
              <div className="mb-[0.7em] flex items-center gap-[0.5em] text-[0.95em] font-bold text-[#14365a]">
                <span className="h-[0.7em] w-[0.7em] rounded-full" style={{ backgroundColor: style.dot }} />
                {t(style.title)}
                <span className="rounded-full bg-white/70 px-[0.5em] text-[0.75em] font-semibold text-[#14365a]/70">
                  {col.tasks.length}
                </span>
              </div>

              {col.key === "Blocked" && toBlock && (
                <form
                  className="mb-[0.6em] grid gap-[0.3em] rounded-[0.9em] bg-white p-[0.7em] shadow-sm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const task = toBlock;
                    if (reason.trim())
                      void run(() => blockTask(task.id, reason.trim())).then((ok) => {
                        if (ok) setToBlock(null);
                      });
                  }}
                >
                  <p className="text-[0.8em] font-semibold text-[#14365a]">{toBlock.title}</p>
                  <textarea
                    value={reason}
                    maxLength={500}
                    rows={3}
                    autoFocus
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={t("What stops you? Your monitor will see it.")}
                    aria-label={t("What blocks this task")}
                    className="w-full rounded-[0.5em] border border-[#14365a]/15 px-[0.5em] py-[0.3em] text-[0.75em] outline-none focus:ring-2 focus:ring-[#d64545]/30"
                  />
                  <div className="flex justify-end gap-[0.3em] text-[0.7em]">
                    <button type="button" onClick={() => setToBlock(null)} className="rounded-[0.5em] px-[0.6em] py-[0.25em] font-semibold text-[#14365a]/70">
                      {t("Cancel")}
                    </button>
                    <button type="submit" disabled={busy || !reason.trim()} className="rounded-[0.5em] bg-[#d64545] px-[0.7em] py-[0.25em] font-semibold text-white disabled:opacity-50">
                      {t("Tell my monitor")}
                    </button>
                  </div>
                </form>
              )}
              {col.key === "Blocked" && blockError && (
                <p role="alert" className="mb-[0.6em] text-[0.7em] font-semibold text-[#b83232]">
                  {blockError}
                </p>
              )}

              <ul className="grid grid-cols-[minmax(0,1fr)] gap-[0.6em]">
                {col.tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    avatarIndex={(task.assignee && members.get(task.assignee.studentId)) ?? 0}
                    onMove={onMove}
                    onChanged={onChanged}
                  />
                ))}
              </ul>

              {col.tasks.length === 0 && !(col.key === "Blocked" && toBlock) && (
                <p className="py-[1em] text-center text-[0.75em] text-[#14365a]/55">
                  {col.key === "ToDo"
                    ? t("Your monitor adds your tasks here.")
                    : col.key === "Blocked"
                      ? t("Waiting on something? Drag the task here and say what stops you.")
                      : col.key === "Done"
                      ? t("Your monitor moves a task here after checking it.")
                      : t("Drag your tasks here")}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Leaderboard({ data }: { data: LeaderboardData | null }) {
  const t = useT();
  const [openSquad, setOpenSquad] = useState<string | null>(null);
  const rows = data ? [...data.top, ...(data.mine ? [data.mine] : [])] : [];
  return (
    <section className={`${solid} min-w-0 p-[1.1em]`}>
      <div className="flex items-center gap-[0.7em]">
        <Trophy className="h-[1.8em] w-[1.8em] shrink-0 text-[#f5a623]" />
        <div className="leading-tight">
          <h2 className="text-[1.2em] font-extrabold text-[#14365a]">{t("Squad Leaderboard")}</h2>
          <p className="text-[0.75em] text-[#14365a]/60">{t("Top 5 squads this Sprint")}</p>
        </div>
        <span className="ms-auto flex items-center gap-[0.4em] rounded-full bg-[#d7f5e4] px-[0.8em] py-[0.2em] text-[0.7em] font-bold text-[#1f9d5b]">
          <span className="h-[0.6em] w-[0.6em] rounded-full bg-[#2fb36b]" /> {t("Live")}
        </span>
      </div>

      <ol className="mt-[1em] grid gap-[0.9em]">
        {rows.map((s, i) => (
          <li key={s.squadId}>
            <button
              type="button"
              onClick={() => setOpenSquad(s.squadId)}
              aria-label={t("Open {name}'s details", { name: s.name })}
              className={`-mx-[0.4em] flex w-[calc(100%+0.8em)] items-center gap-[0.7em] rounded-[0.8em] px-[0.4em] py-[0.2em] text-start transition-colors ${
                s.isMine ? "bg-[#eaf4fe] hover:bg-[#dcecfb]" : "hover:bg-[#f2f6fa]"
              }`}
            >
            <span
              className={`grid h-[2.2em] w-[2.2em] shrink-0 place-items-center rounded-full text-[0.85em] font-bold text-[#14365a] ${
                s.rank === 1
                  ? "bg-[#ffd66b] ring-[0.25em] ring-[#ffe9a8]"
                  : s.rank <= 3
                    ? "bg-[#ff9a1f] ring-[0.25em] ring-[#ffd9a3]"
                    : "bg-[#e1e4ea]"
              }`}
            >
              {s.rank}
            </span>
            <span
              className="grid h-[2.7em] w-[2.7em] shrink-0 place-items-center rounded-[0.7em] text-white"
              style={{ backgroundColor: SQUAD_COLORS[i % SQUAD_COLORS.length] }}
              aria-hidden="true"
            >
              <Plane className="h-[1.4em] w-[1.4em]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.85em] font-semibold text-[#14365a]">{s.name}</p>
              <div className="mt-[0.3em] h-[0.45em] rounded-full bg-[#dde6ee]">
                <div className="h-full rounded-full bg-[#14365a]" style={{ width: `${s.progressPercent}%` }} />
              </div>
            </div>
            <span className="text-[0.85em] font-bold text-[#14365a]">{t("{n} XP", { n: s.xp })}</span>
            </button>
          </li>
        ))}
      </ol>
      {openSquad && <SquadCompetitorDialog squadId={openSquad} onClose={() => setOpenSquad(null)} />}
    </section>
  );
}

/** Every member's links to the project (Figma, GitHub, Vercel, the server, ...), written by the admin; the student gives their accounts. */
function ProjectLinks() {
  const t = useT();
  const [links, setLinks] = useState<SquadLinks | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let active = true;
    getSquadLinks().then(
      (l) => active && setLinks(l),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  if (!links) return null;
  const me = links.members.find((m) => m.isMe);
  return (
    <section className={`${solid} min-w-0 p-[1.1em]`}>
      <div className="flex items-center gap-[0.6em]">
        <h2 className="text-[1.3em] font-extrabold text-[#14365a]">{t("Project Links")}</h2>
        {me && !editing && (
          <button type="button" onClick={() => setEditing(true)} className="ms-auto text-[0.85em] font-semibold text-[#12939b] hover:underline">
            {t("My GitHub & Figma accounts")}
          </button>
        )}
      </div>
      {me && editing && (
        <div className="mt-[0.7em] rounded-[0.9em] bg-[#eef6fb] p-[0.7em]">
          <MyAccountsEditor
            onSaved={() => {
              setEditing(false);
              getSquadLinks().then(setLinks, () => {});
            }}
          />
        </div>
      )}
      <ul className="mt-[0.7em] grid gap-[0.6em] sm:grid-cols-2">
        {links.members.map((m) => (
          <li key={m.studentId} className="rounded-[0.9em] border border-[#14365a]/10 p-[0.6em]">
            <p className="text-[0.9em] font-bold text-[#14365a]">
              {m.fullName}
              {m.isMe && ` ${t("(you)")}`} <span className="font-normal text-[#14365a]/60">· {t(ROLE_TITLE[m.role])}</span>
            </p>
            {m.links.length ? (
              <LinkChips member={m} className="mt-[0.4em]" />
            ) : (
              <p className="mt-[0.3em] text-[0.75em] text-[#14365a]/55">{t("No links yet")}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function InternshipProgress() {
  const t = useT();
  const { squad, sprint, board, leaderboard, error, notReady, reload } = useInterns();
  const [moveError, setMoveError] = useState<string | null>(null);
  // The squad's conversation of the one chat (27 Oct 2026): its unread count on the Team chat button.
  const [teamUnread, setTeamUnread] = useState(0);
  const squadId = squad?.id;
  useEffect(() => {
    if (!squadId) return;
    getConversations().then((all) => setTeamUnread(all.find((c) => c.squadId === squadId)?.unread ?? 0), () => undefined);
  }, [squadId]);

  const [evidenceFor, setEvidenceFor] = useState<SquadTask | null>(null);

  async function handleMove(task: SquadTask, to: TaskStatus) {
    setMoveError(null);
    if (task.isLate) return setMoveError(t("This task is past its deadline. Ask your monitor for an extension."));
    if (to === "Done") return setMoveError(t("Your monitor marks a task Done after checking your work."));
    if (to === "Review") return setEvidenceFor(task);
    try {
      await moveTask(task.id, to);
      await reload();
    } catch (e) {
      setMoveError(errorMessage(e, "We couldn't move this task. Please try again."));
    }
  }

  // No project yet: the dashboard is closed, the squad page shows the cube (decision of 22 Oct 2026).
  if (notReady) return <RedirectToSquad />;

  return (
    <div className="relative -ms-[4rem] min-h-[calc(100svh-5rem)] min-w-0 flex-1 lg:absolute lg:inset-0 lg:ms-0 lg:min-h-0">
      {/* Background: on mobile it only covers the top and fades out, on desktop it fills the frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[75svh] [mask-image:linear-gradient(to_bottom,black_70%,transparent)] lg:h-full lg:[mask-image:none]"
      >
        <Image src={BG} alt="" fill priority sizes="100vw" className="object-cover object-[50%_40%]" />
      </div>

      {/* Scrolls on desktop (content starts under the header, next to the sidebar) */}
      <div
        className="relative min-w-0 pb-8 ps-[4.75rem] pe-3 pt-2 sm:pe-4 lg:absolute lg:inset-0 lg:overflow-y-auto lg:pb-[calc(var(--u)*2)] lg:ps-[var(--hl)] lg:pe-[calc(var(--u)*1.6)] lg:pt-[calc(var(--u)*8.5)]"
        style={{ fontSize: "clamp(12px, calc(var(--u) * 1.05), 17px)" }}
      >
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-[1em] lg:grid-cols-[minmax(0,1fr)_calc(var(--u)*27)] lg:grid-rows-[auto_1fr]">
          {/* Internship pod: first on mobile, top-right on desktop */}
          <div className="order-1 min-w-0 lg:order-none lg:col-start-2 lg:row-start-1">
            {/* The squad page: the monitor, the team and the project the cube picked */}
            <Link href={SQUAD_PAGE} aria-label={t("Your squad")} className="block transition-transform hover:scale-[1.02]">
              <Image
                src={`${IMG}/building-internship.png`}
                alt={t("Internship")}
                width={535}
                height={388}
                sizes="(max-width: 1024px) 80vw, 30vw"
                className="mx-auto h-auto w-full max-w-[18em] drop-shadow-[0_18px_22px_rgba(13,43,90,0.25)] sm:max-w-[22em] lg:-mb-[0.5em] lg:max-w-[26em]"
              />
            </Link>
          </div>

          {/* Team, sprint, task board */}
          <div className="order-2 flex min-w-0 flex-col gap-[1em] lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-1">
            {error && (
              <p role="alert" className={`${glass} p-[1em] text-[0.95em] font-semibold text-[#14365a]`}>
                {error}
              </p>
            )}
            <TeamCard
              squad={squad}
              unreadFor={() => 0}
              unreadTotal={teamUnread}
              onChat={(key) => {
                if (key) openChat({ userId: key });
                else if (squad) {
                  setTeamUnread(0);
                  openChat({ squadId: squad.id });
                }
              }}
            />
            <SprintCard sprint={sprint} />
            <ProjectClockCard className={solid} />
            <ProjectSubmitCard />
            <DemoVideoCard className={solid} />
            <PeerReviewCard className={solid} />
            <ProjectLinks />
            <WorkActivityCard className={solid} />
            <LeaveCard className={solid} onChanged={() => void reload()} />
            <TaskBoard board={board} members={memberIndex(squad)} onMove={handleMove} onChanged={() => void reload()} message={moveError} />
          </div>

          {/* Leaderboard: last on mobile, under the pod on desktop */}
          <div className="order-3 min-w-0 lg:order-none lg:col-start-2 lg:row-start-2">
            <Leaderboard data={leaderboard} />
          </div>
        </div>
      </div>

      {evidenceFor && (
        <TaskEvidenceDialog
          task={evidenceFor}
          onClose={() => setEvidenceFor(null)}
          onSend={async (url, file) => {
            await sendTaskEvidence(evidenceFor.id, url, file);
            setEvidenceFor(null);
            await reload();
          }}
        />
      )}
    </div>
  );
}
