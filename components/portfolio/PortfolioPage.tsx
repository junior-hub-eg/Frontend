"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Code2, ExternalLink, FolderGit2, LoaderCircle, PlayCircle, Sparkles, Trophy, XCircle } from "lucide-react";
import { ApiError } from "@/lib/api-client";
import { avatarOrDefault } from "@/lib/avatars";
import { getPublicPortfolio, type Portfolio } from "@/lib/interns-api";
import { useI18n } from "@/lib/i18n/client";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";

type State = { status: "loading" } | { status: "found"; portfolio: Portfolio } | { status: "missing" } | { status: "error" };

/**
 * /portfolio/{slug} (phase E, 3 Dec 2026): a student's finished projects for anyone with the link, only when the student
 * made it public. Name, avatar, track and XP; never the school, class or e-mail.
 */
export default function PortfolioPage({ slug }: { slug: string }) {
  const { t, intl } = useI18n();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let active = true;
    getPublicPortfolio(slug).then(
      (portfolio) => active && setState({ status: "found", portfolio }),
      (e) => active && setState({ status: e instanceof ApiError && e.status === 404 ? "missing" : "error" }),
    );
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <main className="min-h-screen bg-[#f2f7fb] px-4 py-8 text-[#14365a]">
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm font-extrabold tracking-wide text-[#14365a]">JUNIOR HUB</span>
          <LanguageSwitcher className="text-sm font-medium text-[#14365a]/80" />
        </div>

        {state.status === "loading" && <LoaderCircle className="mx-auto my-24 size-8 animate-spin text-[#12939b]" aria-label={t("Loading")} />}

        {(state.status === "missing" || state.status === "error") && (
          <div className="mx-auto mt-16 grid max-w-md place-items-center gap-3 rounded-3xl bg-white p-8 text-center shadow-lg shadow-[#14365a]/10">
            <XCircle className="size-10 text-[#b83232]" />
            <h1 className="text-xl font-extrabold">
              {state.status === "missing" ? t("This portfolio is not public") : t("We couldn't load this portfolio")}
            </h1>
            <p className="text-sm text-[#14365a]/70">
              {state.status === "missing" ? t("The link is wrong, or its owner made the portfolio private.") : t("Please try again in a moment.")}
            </p>
          </div>
        )}

        {state.status === "found" && (
          <>
            <header className="flex flex-wrap items-center gap-5 rounded-3xl bg-white p-6 shadow-lg shadow-[#14365a]/10">
              {(() => {
                const avatar = avatarOrDefault(state.portfolio.photoUrl);
                return (
                  <span className="relative block size-24 shrink-0 overflow-hidden rounded-full" style={{ backgroundColor: avatar.bg }}>
                    <Image src={avatar.src} alt="" fill sizes="96px" className="object-cover" />
                  </span>
                );
              })()}
              <div className="min-w-0 flex-1">
                <h1 className="text-3xl font-extrabold leading-tight">{state.portfolio.fullName}</h1>
                {state.portfolio.trackName && <p className="mt-1 font-semibold text-[#0f7a81]">{t(state.portfolio.trackName)}</p>}
              </div>
              <div className="flex gap-3">
                <span className="grid place-items-center rounded-2xl bg-[#fff6db] px-4 py-2 text-center">
                  <span className="flex items-center gap-1 text-xl font-extrabold text-[#a86a00]">
                    <Sparkles className="size-5" /> {state.portfolio.totalXp.toLocaleString(intl)}
                  </span>
                  <span className="text-xs text-[#14365a]/70">{t("XP")}</span>
                </span>
                <span className="grid place-items-center rounded-2xl bg-[#e4f7f4] px-4 py-2 text-center">
                  <span className="flex items-center gap-1 text-xl font-extrabold text-[#0f7a81]">
                    <Trophy className="size-5" /> {state.portfolio.projects.length}
                  </span>
                  <span className="text-xs text-[#14365a]/70">{t("Projects")}</span>
                </span>
              </div>
            </header>

            <h2 className="mt-8 mb-3 text-xl font-extrabold">{t("Finished projects")}</h2>
            {state.portfolio.projects.length === 0 && (
              <p className="rounded-3xl bg-white p-6 text-sm text-[#14365a]/70 shadow-lg shadow-[#14365a]/10">{t("No finished projects yet.")}</p>
            )}
            <ul className="grid gap-4 md:grid-cols-2">
              {state.portfolio.projects.map((p) => (
                <li key={`${p.squadName}-${p.title}`} className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-lg shadow-[#14365a]/10">
                  <div>
                    <h3 className="text-lg font-extrabold">{p.title}</h3>
                    <p className="text-xs font-semibold text-[#14365a]/60">
                      {t(p.role)} · {t(p.level)} · {p.squadName}
                      {p.completedUtc && <> · {new Date(p.completedUtc).toLocaleDateString(intl, { month: "short", year: "numeric" })}</>}
                    </p>
                  </div>
                  <p className="text-sm leading-relaxed text-[#14365a]/80">{p.description}</p>
                  {p.techStack.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                      {p.techStack.map((tech) => (
                        <li key={tech} className="flex items-center gap-1 rounded-full bg-[#eef3fb] px-2.5 py-0.5 text-xs font-semibold" dir="ltr">
                          <Code2 className="size-3" /> {tech}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-xs text-[#14365a]/70">{t("{n} tasks done · {points} story points", { n: p.tasksDone, points: p.pointsDone })}</p>
                  <div className="mt-auto flex flex-wrap gap-2">
                    {p.demoVideoUrl && (
                      <a href={p.demoVideoUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 rounded-xl bg-[#14365a] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#0f2a47]">
                        <PlayCircle className="size-4" /> {t("Watch the demo")}
                      </a>
                    )}
                    {p.repoUrl && (
                      <a href={p.repoUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6e2ee] px-3 py-1.5 text-sm font-semibold hover:bg-[#f6f9fc]">
                        <FolderGit2 className="size-4" /> {t("Code")} <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
