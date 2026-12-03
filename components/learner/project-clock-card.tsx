"use client";

import { useEffect, useState } from "react";
import { getMyClock, getMyProjects, getMySprint, type MyProject } from "@/lib/interns-api";
import { useI18n } from "@/lib/i18n/client";
import { ProjectClock } from "@/components/shared/project-clock";

/**
 * The student's project clock (phase F, 3 Dec 2026): the current project's sprints as a ring, and every project they
 * were in, so finished ones stay viewable.
 */
export function ProjectClockCard({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const [projects, setProjects] = useState<MyProject[] | null>(null);
  const [squadId, setSquadId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getMyProjects().then(
      (list) => {
        if (!active) return;
        setProjects(list);
        setSquadId((list.find((p) => p.isCurrent) ?? list[0])?.squadId ?? null);
      },
      () => active && setProjects([]),
    );
    return () => {
      active = false;
    };
  }, []);

  if (!projects || !squadId) return null;
  return (
    <ProjectClock
      key={squadId}
      squadId={squadId}
      loadClock={getMyClock}
      loadSprint={getMySprint}
      className={className}
      header={
        projects.length > 1 && (
          <select
            value={squadId}
            onChange={(e) => setSquadId(e.target.value)}
            aria-label={t("Project history")}
            className="max-w-full rounded-[0.7em] border border-[#d6e2ee] bg-white px-[0.6em] py-[0.3em] text-[0.8em] font-semibold text-[#14365a]"
          >
            {projects.map((p) => (
              <option key={p.squadId} value={p.squadId}>
                {p.isCurrent ? t("{title} (current)", { title: p.projectTitle }) : `${p.projectTitle} · ${p.squadName}`}
              </option>
            ))}
          </select>
        )
      }
    />
  );
}
