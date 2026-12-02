"use client";

import { useEffect, useState } from "react";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api-client";
import { getMyAccounts, saveMyAccounts, type LinkAccess, type SquadMemberLinks, type WorkLinkKind } from "@/lib/interns-api";
import { useT } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";

export const LINK_KINDS: Record<WorkLinkKind, { label: string; placeholder: string }> = {
  Figma: { label: "Figma", placeholder: "https://www.figma.com/..." },
  GitHub: { label: "GitHub", placeholder: "https://github.com/..." },
  LiveSite: { label: tk("Live site"), placeholder: "https://your-project.vercel.app" },
  Api: { label: tk("API / server"), placeholder: "https://your-api.../swagger" },
  Demo: { label: tk("Demo"), placeholder: "https://..." },
  TestReport: { label: tk("Test report"), placeholder: "https://..." },
  Standup: { label: tk("Standup"), placeholder: "https://meet.google.com/..." },
  Grooming: { label: tk("Grooming"), placeholder: "https://zoom.us/j/..." },
  Other: { label: tk("Other"), placeholder: "https://..." },
};

/** The member's access to a link (2 Dec 2026); None shows nothing. */
const ACCESS: Record<Exclude<LinkAccess, "None">, { label: string; tone: string }> = {
  Pending: { label: tk("Access pending"), tone: "bg-[#fff4e0] text-[#a35f00]" },
  Invited: { label: tk("Invite sent — accept it on GitHub"), tone: "bg-[#e3f3fb] text-[#0b6f86]" },
  Granted: { label: tk("You have access"), tone: "bg-[#dff7ea] text-[#17935f]" },
  ReadOnly: { label: tk("Read-only"), tone: "bg-[#eef2f7] text-[#14365a]/75" },
  Failed: { label: tk("Access failed"), tone: "bg-[#fdecec] text-[#b83232]" },
};

/** A member's links as chips that open in a new tab; the student sees their own access to each. */
export function LinkChips({ member, className = "" }: { member: SquadMemberLinks; className?: string }) {
  const t = useT();
  if (member.links.length === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-[0.4em] ${className}`}>
      {member.links.map((l, i) => {
        const access = member.isMe && l.access && l.access !== "None" ? ACCESS[l.access] : null;
        return (
          <li key={`${l.kind}-${i}`} className="flex flex-wrap items-center gap-[0.3em]">
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-[0.3em] rounded-full bg-white/80 px-[0.7em] py-[0.2em] text-[0.8em] font-semibold text-[#14365a] hover:bg-white"
            >
              {t(LINK_KINDS[l.kind]?.label ?? l.kind)} <ExternalLink className="h-[0.9em] w-[0.9em]" />
            </a>
            {access && (
              <span title={l.accessNote ? t(l.accessNote) : undefined} className={`rounded-full px-[0.6em] py-[0.15em] text-[0.68em] font-semibold ${access.tone}`}>
                {t(access.label)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The student's GitHub username and Figma e-mail (decisions of 2 Dec 2026): the admin adds the project's links and gives
 * access with these accounts. A new GitHub username sends the repository invite at once.
 */
export function MyAccountsEditor({ onSaved }: { onSaved: () => void }) {
  const t = useT();
  const [github, setGithub] = useState("");
  const [figma, setFigma] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getMyAccounts().then(
      (a) => {
        if (!active) return;
        setGithub(a.githubUsername ?? "");
        setFigma(a.figmaEmail ?? "");
        setLoaded(true);
      },
      () => active && setLoaded(true),
    );
    return () => {
      active = false;
    };
  }, []);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await saveMyAccounts({ githubUsername: github.trim(), figmaEmail: figma.trim() });
      onSaved();
    } catch (e) {
      const fields = e instanceof ApiError ? e.problem?.errors : undefined;
      setError(fields ? t(Object.values(fields).flat()[0]) : errorMessage(e, "We couldn't save your accounts. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return <LoaderCircle className="mx-auto h-5 w-5 animate-spin text-[#12939b]" />;
  return (
    <form
      className="grid gap-[0.6em] text-[0.9em]"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="text-[0.85em] text-[#14365a]/70">{t("The admin adds your project's links. Give your accounts so we can give you access.")}</p>
      <label className="grid gap-[0.2em] font-semibold text-[#14365a]">
        {t("GitHub username")}
        <input
          dir="ltr"
          value={github}
          maxLength={39}
          onChange={(e) => setGithub(e.target.value)}
          placeholder="octocat"
          className="rounded-[0.7em] border border-[#14365a]/15 bg-white px-[0.7em] py-[0.45em] font-normal outline-none focus:ring-2 focus:ring-[#12939b]/30"
        />
      </label>
      <label className="grid gap-[0.2em] font-semibold text-[#14365a]">
        {t("Figma account e-mail")}
        <input
          dir="ltr"
          type="email"
          value={figma}
          maxLength={256}
          onChange={(e) => setFigma(e.target.value)}
          placeholder="you@example.com"
          className="rounded-[0.7em] border border-[#14365a]/15 bg-white px-[0.7em] py-[0.45em] font-normal outline-none focus:ring-2 focus:ring-[#12939b]/30"
        />
      </label>
      {error && (
        <p role="alert" className="rounded-[0.6em] bg-[#fdecec] px-[0.7em] py-[0.4em] font-semibold text-[#b83232]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="flex items-center justify-center gap-[0.4em] justify-self-end rounded-[0.7em] bg-[#14365a] px-[1em] py-[0.45em] font-semibold text-white disabled:opacity-50"
      >
        {saving && <LoaderCircle className="h-4 w-4 animate-spin" />} {t("Save my accounts")}
      </button>
    </form>
  );
}
