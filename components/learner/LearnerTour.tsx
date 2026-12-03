"use client";

import { tk } from "@/lib/i18n/translate";
import { SiteTour, type TourStop } from "@/components/shared/SiteTour";

/**
 * The first-visit tour of the student dashboard: the buildings, the sidebar pages and the top bar.
 * Each stop is an element marked `data-tour="..."` in the dashboard, the sidebar or the shell.
 */
const STOPS: TourStop[] = [
  {
    title: tk("Welcome to Junior Hub!"),
    body: tk("Let's take a quick tour so you know where everything is. It takes less than a minute."),
  },
  { target: "scene:/learner/courses", title: tk("Courses"), body: tk("Your track's lessons, step by step. Start here to learn and level up.") },
  { target: "scene:/learner/mentorship", title: tk("My Mentor"), body: tk("Meet your mentor and book a session when you need help.") },
  {
    target: "scene:/learner/interns/internship",
    title: tk("Internship"),
    body: tk("When you finish your level, join a squad and build a real project with your team."),
  },
  { target: "scene:/learner/interns/progress", title: tk("My Progress"), body: tk("See your XP, your level and how far you have come.") },
  { target: "nav:/learner/dashboard", title: tk("Dashboard"), body: tk("Your home. Come back here any time.") },
  { target: "nav:/learner/ai-curriculum", title: tk("AI Curriculum"), body: tk("A learning plan the AI builds for you.") },
  { target: "nav:/learner/ai-interview", title: tk("AI Interview"), body: tk("Talk with Alice to find the track that fits you best.") },
  { target: "nav:/learner/recruitment-practice", title: tk("Recruitment Practice"), body: tk("Practise job interviews and tests before the real thing.") },
  { target: "nav:/learner/messages", title: tk("Messages"), body: tk("Chat with your squad, your mentor and support.") },
  { target: "nav:/learner/projects", title: tk("My Projects"), body: tk("Every project you worked on, with your work links.") },
  { target: "nav:/learner/certification", title: tk("Certification"), body: tk("Your certificates as you finish your levels.") },
  { target: "nav:/learner/profile", title: tk("Settings"), body: tk("Change your avatar and your account details.") },
  { target: "assistant", title: tk("AI Assistant"), body: tk("Stuck? Ask the assistant anything about your lessons.") },
  { target: "notifications", title: tk("Notifications"), body: tk("New tasks, reviews and messages show up here.") },
  { target: "language", title: tk("Language"), body: tk("Switch the site between Arabic and English.") },
  { target: "level", title: tk("Your track"), body: tk("Your track and your level in it.") },
  { target: "profile", title: tk("Your account"), body: tk("Your avatar, and log out when you are done.") },
  { title: tk("You're all set!"), body: tk("Have fun learning. You can find everything from the sidebar.") },
];


export function LearnerTour({ enabled, storageKey }: { enabled: boolean; storageKey: string }) {
  return <SiteTour stops={STOPS} enabled={enabled} storageKey={`jh-tour-learner-v1:${storageKey}`} />;
}
