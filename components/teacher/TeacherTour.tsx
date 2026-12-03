"use client";

import { tk } from "@/lib/i18n/translate";
import { SiteTour, type TourStop } from "@/components/shared/SiteTour";

/** The first-visit tour of the teacher area: the sidebar pages and the top bar (elements marked `data-tour` in app/teacher/layout.tsx). */
const STOPS: TourStop[] = [
  {
    title: tk("Welcome to Junior Hub!"),
    body: tk("Here is a quick tour of your teacher area, so you know where everything is. It takes less than a minute."),
  },
  { target: "nav:/teacher/dashboard", title: tk("Dashboard"), body: tk("Your classes, lessons and what needs your attention today.") },
  { target: "nav:/teacher/ai-integration", title: tk("AI Integration"), body: tk("Let the AI help you plan lessons and build your curriculum.") },
  { target: "nav:/teacher/classes", title: tk("My Classes"), body: tk("Your school classes. Invite your students with a link.") },
  { target: "nav:/teacher/students", title: tk("Students"), body: tk("Every student in your classes and how each one is doing.") },
  { target: "nav:/teacher/curriculum", title: tk("Curriculum"), body: tk("Your lessons and teaching plan for each class.") },
  { target: "nav:/teacher/assignments", title: tk("Assignments"), body: tk("Give assignments and grade your students' work.") },
  { target: "nav:/teacher/progress", title: tk("Progress"), body: tk("Your students' skills, gaps and who needs help.") },
  { target: "nav:/teacher/messages", title: tk("Messages"), body: tk("Chat with your students and support.") },
  { target: "nav:/teacher/calendar", title: tk("Calendar"), body: tk("Your timetable: every lesson with its room and time.") },
  { target: "nav:/teacher/settings", title: tk("Settings"), body: tk("Your profile and account settings.") },
  { target: "language", title: tk("Language"), body: tk("Switch the site between Arabic and English.") },
  { target: "notifications", title: tk("Notifications"), body: tk("New submissions, messages and reminders show up here.") },
  { target: "profile", title: tk("Your account"), body: tk("Your profile, and log out when you are done.") },
  { title: tk("You're all set!"), body: tk("Your classes are waiting. You can find everything from the sidebar.") },
];

export function TeacherTour({ enabled, storageKey }: { enabled: boolean; storageKey: string }) {
  return <SiteTour stops={STOPS} enabled={enabled} storageKey={`jh-tour-teacher-v1:${storageKey}`} />;
}
