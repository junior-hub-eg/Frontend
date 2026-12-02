/**
 * Interns: the student's squad, active sprint, task board and the school leaderboard
 * (backend InternsController, /api/v1/interns). Errors are thrown as ApiError with the backend's code,
 * for example NO_SQUAD, NOT_TASK_OWNER or INVALID_TRANSITION.
 */
import type { CatalogLink } from "@/lib/projects-api";
import { API_BASE_URL, api } from "@/lib/api-client";

export type SquadRole = "Frontend" | "Backend" | "UIUX" | "AI" | "Testing" | "Data" | "Mobile" | "Gaming";
export type TaskStatus = "ToDo" | "InProgress" | "Review" | "Done";

export const TASK_STATUSES: TaskStatus[] = ["ToDo", "InProgress", "Review", "Done"];

export interface SquadMember {
  studentId: string;
  firstName: string;
  fullName: string;
  photoUrl: string | null;
  role: SquadRole;
  isMe: boolean;
}

/** The mentor who supervises the squad's project (picked at random), not the student's own mentor. */
export interface SquadMonitor {
  id: string;
  fullName: string;
  title: string;
  trackCode: string;
  photoUrl: string;
}

/** One role the project needs: how many seats and how many are taken. */
export interface SquadSeat {
  role: SquadRole;
  needed: number;
  filled: number;
}

export interface Squad {
  id: string;
  name: string;
  /** Null until every seat is taken and the project is revealed (the cube). */
  projectTitle: string | null;
  projectDescription: string | null;
  members: SquadMember[];
  monitor: SquadMonitor | null;
  level: "Beginner" | "Intermediate" | "Advanced";
  projectRevealed: boolean;
  projectRevealedUtc: string | null;
  /** The seats the project needs by role; empty for squads formed before seats. */
  seats: SquadSeat[];
  seatsTotal: number;
  /** The catalog project's logo, time and links; null or empty until revealed (27 Oct 2026). */
  projectLogoUrl?: string | null;
  projectDurationWeeks?: number | null;
  projectLinks?: CatalogLink[];
}

/** The dashboard endpoints answer 409 with this code until the squad's project is revealed. */
export const PROJECT_NOT_READY = "PROJECT_NOT_READY";

export interface Sprint {
  id: string;
  name: string;
  /** yyyy-mm-dd */
  startDate: string;
  endDate: string;
  daysLeft: number;
  progressPercent: number;
  tasksDone: number;
  tasksTotal: number;
  storyPointsDone: number;
  storyPointsTotal: number;
}

export interface SquadTask {
  id: string;
  title: string;
  status: TaskStatus;
  storyPoints: number;
  assignee: { studentId: string; firstName: string; photoUrl: string | null; role: SquadRole } | null;
  isMine: boolean;
  description?: string | null;
  /** The deadline, YYYY-MM-DD (2 Dec 2026); daysLeft is negative once past. */
  dueDate?: string | null;
  daysLeft?: number | null;
  /** Past the deadline and not yet in Review: the student cannot move it. */
  isLate?: boolean;
  canExtend?: boolean;
  /** The monitor used the one extension. */
  extended?: boolean;
  evidenceUrl?: string | null;
  /** A signed link, relative to the API. */
  evidenceImageUrl?: string | null;
  /** What the monitor asked for when they returned the task. */
  returnComment?: string | null;
  /** The assignee pressed Blocked with this reason (phase D); null when not blocked. */
  blockedReason?: string | null;
  blockedUtc?: string | null;
}

/** Marks an own task blocked; the monitor is told (phase D). */
export const blockTask = (taskId: string, reason: string) => api.post(`/api/v1/interns/tasks/${taskId}/block`, { reason });
export const unblockTask = (taskId: string) => api.delete(`/api/v1/interns/tasks/${taskId}/block`);

/** A leave request (phase D): the monitor answers; approved, the open deadlines move later by its length. */
export interface LeaveRequest {
  id: string;
  squadId: string;
  squadName: string;
  studentId: string;
  studentName: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: "Pending" | "Approved" | "Rejected" | "Cancelled";
  decisionNote: string | null;
  decidedUtc: string | null;
  createdUtc: string;
}
export const getMyLeave = () => api.get<LeaveRequest[]>("/api/v1/interns/leave");
export const askLeave = (body: { startDate: string; endDate: string; reason: string }) => api.post<LeaveRequest>("/api/v1/interns/leave", body);
export const cancelLeave = (id: string) => api.delete(`/api/v1/interns/leave/${id}`);

/** Sends an own task to Review with the link to the work and a screenshot (1 Dec 2026). */
export function sendTaskEvidence(taskId: string, url: string, screenshot: File) {
  const form = new FormData();
  form.append("url", url);
  form.append("screenshot", screenshot);
  return api.postForm<MoveTaskResult>(`/api/v1/interns/tasks/${taskId}/evidence`, form);
}

/** An API-relative link (the screenshot's) made absolute. */
export const apiHref = (path: string) => `${API_BASE_URL}${path}`;

export interface TaskBoard {
  sprintId: string;
  columns: { status: TaskStatus; tasks: SquadTask[] }[];
}

export interface LeaderboardEntry {
  rank: number;
  squadId: string;
  name: string;
  progressPercent: number;
  xp: number;
  isMine: boolean;
}

export interface Leaderboard {
  top: LeaderboardEntry[];
  /** The student's squad when it is not in the top 5. */
  mine: LeaderboardEntry | null;
}

/** One member of a squad on the leaderboard, with the work they finished in the active sprint. */
export interface CompetitorMember {
  studentId: string;
  firstName: string;
  photoUrl: string | null;
  role: SquadRole;
  tasksDone: number;
  storyPointsDone: number;
  isMe: boolean;
}

/** A squad of the school's leaderboard in detail: rank, project, members, sprint and tasks. */
export interface Competitor {
  entry: LeaderboardEntry;
  level: Squad["level"];
  projectTitle: string;
  projectDescription: string;
  monitor: SquadMonitor | null;
  members: CompetitorMember[];
  sprint: Sprint;
  columns: TaskBoard["columns"];
}

export interface MoveTaskResult {
  taskId: string;
  status: TaskStatus;
  xpAwarded: number;
  sprint: { progressPercent: number; tasksDone: number; tasksTotal: number };
}

export const getSquad = () => api.get<Squad>("/api/v1/interns/squad");
export const getSprint = () => api.get<Sprint>("/api/v1/interns/sprint");
export const getTasks = () => api.get<TaskBoard>("/api/v1/interns/tasks");
export const getLeaderboard = () => api.get<Leaderboard>("/api/v1/interns/leaderboard");
/** 404 SQUAD_NOT_ON_BOARD for a squad that is not on the student's school board. */
export const getCompetitor = (squadId: string) => api.get<Competitor>(`/api/v1/interns/leaderboard/${squadId}`);

/** Moves an own task one step forward or back. */
export const moveTask = (taskId: string, status: TaskStatus) =>
  api.patch<MoveTaskResult>(`/api/v1/interns/tasks/${taskId}`, { status });

/* ---------- Session page: links to each member's work ---------- */

export type WorkLinkKind = "Figma" | "GitHub" | "LiveSite" | "Api" | "Demo" | "TestReport" | "Standup" | "Grooming" | "Other";

export interface SquadMemberLinks {
  studentId: string;
  firstName: string;
  fullName: string;
  photoUrl: string | null;
  role: SquadRole;
  isMe: boolean;
  totalXp: number;
  /** The kinds of link this member's role usually shares (suggested first). */
  kinds: WorkLinkKind[];
  /** access (2 Dec 2026): None, Pending, Invited, Granted, ReadOnly or Failed. */
  links: { kind: WorkLinkKind; url: string; access?: LinkAccess; accessNote?: string | null }[];
  /** The member shared at least one link. */
  ready: boolean;
}

export interface SquadLinks {
  squadId: string;
  squadName: string;
  monitor: SquadMonitor | null;
  members: SquadMemberLinks[];
}

export type LinkAccess = "None" | "Pending" | "Invited" | "Granted" | "ReadOnly" | "Failed";

export const getSquadLinks = () => api.get<SquadLinks>("/api/v1/interns/squad/links");

/** The student's accounts (2 Dec 2026): the admin gives access to the project's GitHub repository and Figma file. */
export interface StudentAccounts {
  githubUsername: string | null;
  figmaEmail: string | null;
}
/** What GitHub and Figma reported on the squad's project (phase C, 2 Dec 2026). */
export type WorkActivityKind = "Commit" | "PullRequestOpened" | "PullRequestMerged" | "FigmaVersion" | "FigmaComment";
export interface WorkActivity {
  id: string;
  source: "GitHub" | "Figma";
  kind: WorkActivityKind;
  title: string;
  url: string | null;
  actor: string | null;
  studentId: string | null;
  studentName: string | null;
  xpAwarded: number;
  occurredUtc: string;
  createdUtc: string;
}
export interface SquadWorkActivity {
  squadId: string;
  items: WorkActivity[];
  /** Your XP today from commits, merged pull requests and Figma versions. */
  xpToday: number | null;
  /** The most such XP a day; null when there is no daily limit. */
  xpDailyMax: number | null;
}
export const getSquadActivity = () => api.get<SquadWorkActivity>("/api/v1/interns/squad/activity");
export const getMyAccounts = () => api.get<StudentAccounts>("/api/v1/student/accounts");
/** An empty value removes it. A new GitHub username sends the repository invites at once. */
export const saveMyAccounts = (body: { githubUsername: string; figmaEmail: string }) => api.put<StudentAccounts>("/api/v1/student/accounts", body);

/* ---------- Internship access, matchmaking and own tasks ---------- */

export interface LevelProgress {
  trackCode: string;
  trackName: string;
  level: string;
  done: number;
  total: number;
  percent: number;
  complete: boolean;
  /** Course: the levels of the track's first course (21 Oct 2026). TrackQuiz: a track with no course yet. */
  basis: "Course" | "TrackQuiz";
  /** The first course, for example HTML, when basis is Course. */
  courseTitle?: string | null;
}

export interface InternshipAccess {
  inSquad: boolean;
  /** In a squad, or the level is finished. */
  open: boolean;
  /** The squad's project is revealed, so the Internship dashboard is open. */
  projectRevealed?: boolean;
  level: LevelProgress | null;
  /** The last project the monitor approved, with the review. */
  lastProject?: {
    squadName: string;
    projectTitle: string;
    level: string;
    feedback: string | null;
    monitorName: string | null;
    approvedUtc: string | null;
  } | null;
}

export const getInternshipAccess = () => api.get<InternshipAccess>("/api/v1/interns/access");
/** Takes a free seat for the student's role in a squad of the same level (or starts a new squad with a hidden project). */
export const joinSquad = () => api.post<Squad>("/api/v1/interns/squad/join");
/** Writes a task for yourself; it starts in To Do. */
export const createTask = (title: string, storyPoints = 1) => api.post<SquadTask>("/api/v1/interns/tasks", { title, storyPoints });

/* ---------- Submitting the project for the monitor's review ---------- */

export type ProjectState = "InProgress" | "InReview" | "Completed";

export interface ProjectReview {
  decision: "Approved" | "ChangesRequested";
  feedback: string;
  monitorName: string;
  createdUtc: string;
}

export interface ProjectStatus {
  squadId: string;
  squadName: string;
  projectTitle: string;
  level: string;
  status: ProjectState;
  /** Members who submitted their work, of all members. */
  submitted: number;
  members: number;
  mySubmittedUtc: string | null;
  /** Newest first. */
  reviews: ProjectReview[];
}

export const getProjectStatus = () => api.get<ProjectStatus>("/api/v1/interns/project");
/** "I submitted my work": needs a link shared and every own task Done. */
export const submitWork = () => api.post<ProjectStatus>("/api/v1/interns/project/submit");
export const withdrawSubmission = () => api.delete<ProjectStatus>("/api/v1/interns/project/submit");

/* ---------- Team chat: the squad group (with the monitor) and private chats ---------- */

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderPhotoUrl: string | null;
  /** The other person of a private chat (from my side); null for the group chat. */
  with: string | null;
  body: string;
  sentUtc: string;
  isMine: boolean;
}

export interface ChatThread {
  /** Null for the group chat, else the monitor's or teammate's id. */
  with: string | null;
  kind: "Group" | "Monitor" | "Teammate";
  name: string;
  photoUrl: string | null;
  /** The teammate's role, or the monitor's title. */
  role: string | null;
  unread: number;
  lastMessage: ChatMessage | null;
}

/** Pushed on /hubs/live as "ChatMessage": group messages to the squad, private ones to the two people. */
export interface ChatMessageEvent {
  id: string;
  squadId: string;
  senderId: string;
  senderName: string;
  senderPhotoUrl: string | null;
  /** Null for the group chat. */
  recipientId: string | null;
  body: string;
  sentUtc: string;
}

export const CHAT_MAX_LENGTH = 1000;

const withQuery = (w: string | null, before?: string) => {
  const q = new URLSearchParams();
  if (w) q.set("with", w);
  if (before) q.set("before", before);
  const s = q.toString();
  return s ? `?${s}` : "";
};

/** A chat request that hangs (the API restarting, a slow network) fails after this long instead of loading forever. */
export const CHAT_TIMEOUT_MS = 15000;
const timeout = () => ({ signal: AbortSignal.timeout(CHAT_TIMEOUT_MS) });

export const getChatThreads = () => api.get<{ threads: ChatThread[] }>("/api/v1/interns/chat/threads", timeout());
/** The last 50 messages, oldest first; with before (the first message's sentUtc), the 50 before it. */
export const getChatMessages = (w: string | null, before?: string) =>
  api.get<{ messages: ChatMessage[]; hasMore: boolean }>(`/api/v1/interns/chat/messages${withQuery(w, before)}`, timeout());
export const sendChatMessage = (w: string | null, body: string) =>
  api.post<ChatMessage>("/api/v1/interns/chat/messages", { with: w, body }, timeout());
export const markChatRead = (w: string | null) => api.post<void>("/api/v1/interns/chat/read", { with: w }, timeout());

// ---------- Phase E (3 Dec 2026): demo video, peer evaluation, public portfolio ----------

export interface DemoVideo {
  url: string | null;
  setByName: string | null;
  setUtc: string | null;
}

/** The squad's demo video; no one submits before it is added. */
export const getDemoVideo = () => api.get<DemoVideo>("/api/v1/interns/project/demo");
export const setDemoVideo = (url: string) => api.put<DemoVideo>("/api/v1/interns/project/demo", { url });

/** A teammate and the signed-in student's own (optional, anonymous) evaluation of them; scores null until rated. */
export interface MyPeerReview {
  studentId: string;
  fullName: string;
  photoUrl: string | null;
  role: string;
  teamwork: number | null;
  communication: number | null;
  delivery: number | null;
  comment: string | null;
  updatedUtc: string | null;
}

export const getPeerReviews = () => api.get<MyPeerReview[]>("/api/v1/interns/peer-reviews");
export const ratePeer = (studentId: string, body: { teamwork: number; communication: number; delivery: number; comment?: string }) =>
  api.put<MyPeerReview>(`/api/v1/interns/peer-reviews/${studentId}`, body);

export interface PortfolioSettings {
  isPublic: boolean;
  slug: string | null;
}

export const getPortfolioSettings = () => api.get<PortfolioSettings>("/api/v1/student/portfolio");
export const setPortfolioPublic = (isPublic: boolean) => api.put<PortfolioSettings>("/api/v1/student/portfolio", { isPublic });

export interface PortfolioProject {
  title: string;
  description: string;
  techStack: string[];
  level: string;
  squadName: string;
  role: string;
  completedUtc: string | null;
  demoVideoUrl: string | null;
  repoUrl: string | null;
  tasksDone: number;
  pointsDone: number;
}

export interface Portfolio {
  fullName: string;
  photoUrl: string | null;
  trackName: string | null;
  totalXp: number;
  projects: PortfolioProject[];
}

/** Anyone with the link; 404 when the portfolio is not public. */
export const getPublicPortfolio = (slug: string) => api.get<Portfolio>(`/api/v1/portfolio/${encodeURIComponent(slug)}`);

/* Phase F (3 Dec 2026): the project clock, a ring split into the project's sprints that fills as each sprint completes. */

export interface ClockSprint {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: "Planned" | "Active" | "Closed";
  /** Tasks done of the sprint's tasks, in percent: how full its segment is. */
  progress: number;
  tasksDone: number;
  tasksTotal: number;
  pointsDone: number;
  pointsTotal: number;
}

export interface ProjectClock {
  squadId: string;
  squadName: string;
  projectTitle: string;
  status: ProjectStatusName;
  completedUtc: string | null;
  progress: number;
  sprints: ClockSprint[];
}

export type ProjectStatusName = "InProgress" | "InReview" | "Completed";

export interface SprintTask {
  id: string;
  title: string;
  status: "ToDo" | "InProgress" | "Review" | "Done";
  storyPoints: number;
  dueDate: string | null;
  completedUtc: string | null;
  late: boolean;
  extended: boolean;
  returned: number;
  evidenceUrl: string | null;
}

export interface MemberSprint {
  studentId: string;
  fullName: string;
  photoUrl: string | null;
  role: string;
  tasksDone: number;
  tasksTotal: number;
  pointsDone: number;
  late: number;
  extended: number;
  returned: number;
  commits: number;
  pullRequests: number;
  figmaVersions: number;
  xp: number;
  /** The monitor's score from 1 to 5, on the last sprint; a student sees only their own, when shared. */
  mentorScore: number | null;
  tasks: SprintTask[];
}

export interface SprintReview {
  round: number;
  decision: "Approved" | "ChangesRequested";
  feedback: string;
  createdUtc: string;
  averageScore: number | null;
}

export interface SprintReport extends Omit<ClockSprint, "id"> {
  squadId: string;
  squadName: string;
  sprintId: string;
  delays: number;
  members: MemberSprint[];
  reviews: SprintReview[];
}

/** A project the student is or was in; finished ones stay viewable. */
export interface MyProject {
  squadId: string;
  squadName: string;
  projectTitle: string;
  level: string;
  status: ProjectStatusName;
  isCurrent: boolean;
  joinedUtc: string;
  completedUtc: string | null;
}

export const getMyProjects = () => api.get<MyProject[]>("/api/v1/interns/projects");
export const getMyClock = (squadId: string) => api.get<ProjectClock>(`/api/v1/interns/squads/${squadId}/clock`);
export const getMySprint = (squadId: string, sprintId: string) => api.get<SprintReport>(`/api/v1/interns/squads/${squadId}/sprints/${sprintId}`);
