"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Globe, LoaderCircle, Lock, Star, Users, Video } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api-client";
import {
  getDemoVideo,
  getPeerReviews,
  getPortfolioSettings,
  getProjectStatus,
  ratePeer,
  setDemoVideo,
  setPortfolioPublic,
  type DemoVideo,
  type MyPeerReview,
  type PortfolioSettings,
  type ProjectStatus,
} from "@/lib/interns-api";
import { useT } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";

const BTN = "inline-flex items-center gap-[0.35em] rounded-[0.8em] bg-[#14365a] px-[1em] py-[0.5em] text-[0.85em] font-semibold text-white hover:bg-[#0f2a47] disabled:opacity-60";
const INPUT = "w-full rounded-[0.8em] border border-[#d6e2ee] bg-white px-[0.8em] py-[0.5em] text-[0.9em] text-[#14365a] outline-none focus:border-[#12939b]";

function useProjectStatus() {
  const [status, setStatus] = useState<ProjectStatus | null>(null);
  useEffect(() => {
    let active = true;
    getProjectStatus().then(
      (s) => active && setStatus(s),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);
  return status;
}

/** Phase E (3 Dec 2026): one demo video per squad, added by any member; no one submits before it is there. */
export function DemoVideoCard({ className = "" }: { className?: string }) {
  const t = useT();
  const status = useProjectStatus();
  const [demo, setDemo] = useState<DemoVideo | null>(null);
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDemoVideo().then(
      (d) => active && setDemo(d),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  if (!demo || !status) return null;
  const open = status.status === "InProgress";

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const saved = await setDemoVideo(url.trim());
      setDemo(saved);
      setEditing(false);
    } catch (e) {
      const fields = e instanceof ApiError ? e.problem?.errors : undefined;
      setError(fields ? t(Object.values(fields).flat()[0]) : errorMessage(e, tk("We couldn't save the demo link. Please try again.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${className} min-w-0 p-[1.1em] text-[#14365a]`}>
      <div className="flex flex-wrap items-center gap-[0.6em]">
        <span className="grid size-[2.2em] place-items-center rounded-full bg-[#e4f7f4] text-[#0f7a81]">
          <Video className="size-[1.1em]" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.15em] font-extrabold">{t("Demo video")}</h2>
          <p className="text-[0.8em] text-[#14365a]/70">
            {t("One short video of your project for the whole squad (YouTube, Google Drive, Loom...). Needed before anyone submits.")}
          </p>
        </div>
        {open && !editing && (
          <button
            type="button"
            onClick={() => {
              setUrl(demo.url ?? "");
              setEditing(true);
            }}
            className={BTN}
          >
            {demo.url ? t("Change link") : t("Add the demo link")}
          </button>
        )}
      </div>

      {demo.url && !editing && (
        <p className="mt-[0.8em] flex min-w-0 flex-wrap items-center gap-[0.5em] text-[0.85em]">
          <a href={demo.url} target="_blank" rel="noreferrer" dir="ltr" className="flex min-w-0 items-center gap-[0.3em] font-semibold text-[#0b89a6] hover:underline">
            <ExternalLink className="size-[1em] shrink-0" /> <span className="truncate">{demo.url}</span>
          </a>
          {demo.setByName && <span className="text-[#14365a]/60">· {t("Added by {name}", { name: demo.setByName })}</span>}
        </p>
      )}
      {!demo.url && !editing && (
        <p className="mt-[0.8em] rounded-[0.8em] bg-[#fff4e0] px-[0.8em] py-[0.5em] text-[0.82em] font-semibold text-[#a35f00]">
          {t("No demo video yet.")}
        </p>
      )}
      {editing && (
        <div className="mt-[0.8em] grid gap-[0.5em]">
          <input type="url" dir="ltr" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtu.be/..." className={INPUT} />
          <div className="flex gap-[0.5em]">
            <button type="button" disabled={busy || !url.trim()} onClick={save} className={BTN}>
              {busy && <LoaderCircle className="size-[1em] animate-spin" />} {t("Save")}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="px-[0.6em] text-[0.85em] font-semibold text-[#14365a]/70">
              {t("Cancel")}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-[0.6em] text-[0.8em] font-semibold text-[#b83232]">
          {error}
        </p>
      )}
    </section>
  );
}

const CRITERIA = [
  { key: "teamwork", label: tk("Teamwork") },
  { key: "communication", label: tk("Communication") },
  { key: "delivery", label: tk("Delivery") },
] as const;
type Scores = Record<(typeof CRITERIA)[number]["key"], number>;

function Stars({ value, onChange, label, disabled }: { value: number; onChange: (v: number) => void; label: string; disabled?: boolean }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-[0.6em]">
      <span className="text-[0.82em] font-semibold">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex gap-[0.1em]">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={t("{n} of 5", { n })}
            disabled={disabled}
            onClick={() => onChange(n)}
            className="p-[0.1em] disabled:cursor-default"
          >
            <Star className={`size-[1.15em] ${n <= value ? "fill-[#f5b400] text-[#f5b400]" : "text-[#c5d3e0]"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

function PeerRow({ peer, closed, onSaved }: { peer: MyPeerReview; closed: boolean; onSaved: (p: MyPeerReview) => void }) {
  const t = useT();
  const [scores, setScores] = useState<Scores>({ teamwork: peer.teamwork ?? 0, communication: peer.communication ?? 0, delivery: peer.delivery ?? 0 });
  const [comment, setComment] = useState(peer.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const complete = scores.teamwork > 0 && scores.communication > 0 && scores.delivery > 0;

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      onSaved(await ratePeer(peer.studentId, { ...scores, comment: comment.trim() || undefined }));
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e, tk("We couldn't save your evaluation. Please try again.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-[1em] border border-[#e3ebf3] p-[0.8em]">
      <p className="mb-[0.5em] flex items-center justify-between gap-[0.5em] font-bold">
        <span className="truncate">{peer.fullName}</span>
        {peer.teamwork != null && (
          <span className="flex items-center gap-[0.25em] rounded-full bg-[#d8f0df] px-[0.6em] py-[0.1em] text-[0.7em] text-[#1f7a43]">
            <Check className="size-[1em]" /> {t("Rated")}
          </span>
        )}
      </p>
      <div className="grid gap-[0.3em]">
        {CRITERIA.map((c) => (
          <Stars key={c.key} label={t(c.label)} value={scores[c.key]} disabled={closed} onChange={(v) => setScores((s) => ({ ...s, [c.key]: v }))} />
        ))}
      </div>
      {!closed && (
        <>
          <textarea
            value={comment}
            maxLength={500}
            rows={2}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t("A short comment (optional)")}
            className={`${INPUT} mt-[0.5em] text-[0.82em]`}
          />
          <div className="mt-[0.4em] flex items-center gap-[0.6em]">
            <button type="button" disabled={busy || !complete} onClick={save} className={BTN}>
              {busy && <LoaderCircle className="size-[1em] animate-spin" />} {peer.teamwork != null ? t("Update") : t("Save")}
            </button>
            {saved && <span className="text-[0.78em] font-semibold text-[#1f7a43]">{t("Saved")}</span>}
          </div>
        </>
      )}
      {error && <p className="mt-[0.4em] text-[0.78em] font-semibold text-[#b83232]">{error}</p>}
    </li>
  );
}

/** Optional and anonymous: the student rates teammates; only the monitor and the admin see the averages and comments. */
export function PeerReviewCard({ className = "" }: { className?: string }) {
  const t = useT();
  const status = useProjectStatus();
  const [peers, setPeers] = useState<MyPeerReview[] | null>(null);

  useEffect(() => {
    let active = true;
    getPeerReviews().then(
      (p) => active && setPeers(p),
      () => active && setPeers([]),
    );
    return () => {
      active = false;
    };
  }, []);

  if (!peers || !status || peers.length === 0) return null;
  const closed = status.status !== "InProgress" || !!status.mySubmittedUtc;
  const rated = peers.filter((p) => p.teamwork != null).length;

  return (
    <section className={`${className} min-w-0 p-[1.1em] text-[#14365a]`}>
      <div className="mb-[0.8em] flex flex-wrap items-center gap-[0.6em]">
        <span className="grid size-[2.2em] place-items-center rounded-full bg-[#efe9ff] text-[#6b3fd6]">
          <Users className="size-[1.1em]" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.15em] font-extrabold">{t("Rate your teammates")}</h2>
          <p className="flex items-center gap-[0.3em] text-[0.8em] text-[#14365a]/70">
            <Lock className="size-[0.9em] shrink-0" /> {t("Optional and anonymous: only your monitor and the admin see it, never your teammates.")}
          </p>
        </div>
        <span className="rounded-full bg-[#eef3fb] px-[0.7em] py-[0.15em] text-[0.75em] font-semibold">
          {t("{n} of {total} rated", { n: rated, total: peers.length })}
        </span>
      </div>
      {closed && <p className="mb-[0.6em] text-[0.8em] font-semibold text-[#14365a]/70">{t("You submitted, so your evaluations are closed.")}</p>}
      <ul className="grid gap-[0.6em] sm:grid-cols-2">
        {peers.map((p) => (
          <PeerRow key={p.studentId} peer={p} closed={closed} onSaved={(next) => setPeers((all) => all?.map((x) => (x.studentId === next.studentId ? next : x)) ?? null)} />
        ))}
      </ul>
    </section>
  );
}

/** The public portfolio switch (profile page): off by default; on, the student gets a secret link to share. */
export function PortfolioSwitch() {
  const t = useT();
  const [settings, setSettings] = useState<PortfolioSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPortfolioSettings().then(
      (s) => active && setSettings(s),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  if (!settings) return <LoaderCircle className="size-[1.2em] animate-spin text-[#12939b]" aria-label={t("Loading")} />;
  const link = settings.slug && typeof window !== "undefined" ? `${window.location.origin}/portfolio/${settings.slug}` : null;

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      setSettings(await setPortfolioPublic(!settings!.isPublic));
    } catch (e) {
      setError(errorMessage(e, tk("We couldn't change your portfolio. Please try again.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-[0.7em] text-[0.85em] text-[#14365a]">
      <p className="leading-relaxed text-[#14365a]/80">
        {t("Show your finished projects, demo videos and XP on a page you can share. Only people with the link can open it; it never shows your school, class or e-mail.")}
      </p>
      <label className="flex cursor-pointer items-center gap-[0.6em] font-semibold">
        <input type="checkbox" checked={settings.isPublic} disabled={busy} onChange={toggle} className="size-[1.1em] accent-[#12939b]" />
        {settings.isPublic ? t("My portfolio is public") : t("Make my portfolio public")}
      </label>
      {settings.isPublic && link && (
        <div className="flex flex-wrap items-center gap-[0.5em]">
          <a href={link} target="_blank" rel="noreferrer" dir="ltr" className="flex min-w-0 items-center gap-[0.3em] font-semibold text-[#0b89a6] hover:underline">
            <Globe className="size-[1em] shrink-0" /> <span className="truncate">{link}</span>
          </a>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(link).then(() => setCopied(true));
            }}
            className="inline-flex items-center gap-[0.3em] rounded-full border border-[#d6e2ee] px-[0.7em] py-[0.2em] font-semibold"
          >
            {copied ? <Check className="size-[1em]" /> : <Copy className="size-[1em]" />} {copied ? t("Copied") : t("Copy link")}
          </button>
        </div>
      )}
      {error && <p className="font-semibold text-[#b83232]">{error}</p>}
    </div>
  );
}
