"use client";

import { tk } from "@/lib/i18n/translate";
import { SiteTour, type TourStop } from "@/components/shared/SiteTour";

/** The first-visit tour of the mentor area: the sidebar pages and the top bar (elements marked `data-tour` in MentorShell). */
const STOPS: TourStop[] = [
  {
    title: tk("Welcome to Junior Hub!"),
    body: tk("Here is a quick tour of your mentor area, so you know where everything is. It takes less than a minute."),
  },
  { target: "nav:/mentor/dashboard", title: tk("Overview"), body: tk("Your day at a glance: sessions, reviews waiting and your squads' progress.") },
  { target: "nav:/mentor/squads", title: tk("My squads"), body: tk("The squads you monitor: their sprint, tasks and work links.") },
  { target: "nav:/mentor/reviews", title: tk("Reviews"), body: tk("Submitted work waiting for you. Approve it or ask for changes with feedback.") },
  { target: "nav:/mentor/students", title: tk("My students"), body: tk("The students you mentor and how each one is doing.") },
  { target: "nav:/mentor/messages", title: tk("Messages"), body: tk("Chat with your students, your squads and support.") },
  { target: "nav:/mentor/calendar", title: tk("Calendar"), body: tk("Your sessions and deadlines in one calendar.") },
  { target: "nav:/mentor/announcements", title: tk("Announcements"), body: tk("Send news to your squads and students.") },
  { target: "nav:/mentor/reports", title: tk("Reports"), body: tk("Reports on your students' and squads' progress.") },
  { target: "nav:/mentor/profile", title: tk("Profile & settings"), body: tk("Your photo, your skills and the times you are available.") },
  { target: "language", title: tk("Language"), body: tk("Switch the site between Arabic and English.") },
  { target: "notifications", title: tk("Notifications"), body: tk("New submissions, bookings and messages show up here.") },
  { target: "profile", title: tk("Your account"), body: tk("Your profile, and log out when you are done.") },
  { title: tk("You're all set!"), body: tk("Your squads are waiting. You can find everything from the sidebar.") },
];

export function MentorTour({ enabled, storageKey }: { enabled: boolean; storageKey: string }) {
  return <SiteTour stops={STOPS} enabled={enabled} storageKey={`jh-tour-mentor-v1:${storageKey}`} />;
}
