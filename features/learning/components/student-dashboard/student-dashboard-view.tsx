"use client";

import * as React from "react";
import Image from "next/image";
import {
  Award,
  BookOpen,
  Clock3,
  Flame,
  GraduationCap,
  Headset,
  Hexagon,
  Lock,
  PlayCircle,
  Sparkles,
  TrendingUp,
  Trophy,
} from "lucide-react";

import Link from "@/components/ui/app-link";
import { ACTION_LABELS, PROGRAMME_TERMS } from "@/constants/programme-terms";
import {
  ATPL_COMPLETE_PACKAGE_NAME,
  ATPL_INSTRUCTOR_CONFIRM_NOTICE,
  ATPL_PACKAGE_FIRST_LECTURE_TITLE,
  ATPL_PENDING_INSTRUCTOR_ASSIGNMENT,
  activeAtplLecture,
  type AtplPackageScheduleSnapshot,
} from "@/constants/atpl-complete-package";
import { learningFetch } from "@/features/learning/lib/api";
import { safePath } from "@/lib/links/safe-href";
import { useAuth } from "@/providers/auth-provider";
import type { UserProfile } from "@/types";
import type { Certificate } from "@/types/certificates";
import type { CourseListItem } from "@/types/courses";
import type {
  CourseLearningState,
  LearningCalendarItem,
  LearningDashboardOverview,
  LearningHistoryEvent,
  StudySession,
} from "@/types/learning";
import {
  academicGpa,
  activityKindLabel,
  calendarKindLabel,
  clampPercent,
  computeXp,
  countdownLabel,
  courseThumb,
  dailyMotivationQuote,
  firstNameOf,
  formatHeroClock,
  formatHoursMinutes,
  greetingForHour,
  hourInTimeZone,
  HERO_IMAGE,
  resolveHeroLocation,
  initialsOf,
  isLiveWindow,
  formatDashboardEventTime,
  learningStreak,
  pilotLevelFromXp,
  relativeTime,
  sameDay,
} from "./student-dashboard-utils";

type CourseRow = CourseListItem & { learning: CourseLearningState | null };

function StatCard({
  label,
  value,
  hint,
  icon,
  trend,
  bar,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  trend: string;
  bar?: number;
}) {
  return (
    <article className="sl-stat">
      <span className="sl-stat-icon" aria-hidden>
        {icon}
      </span>
      <div className="sl-stat-copy">
        <div className="sl-stat-top">{label}</div>
        <strong>{value}</strong>
        <span>{hint}</span>
        {typeof bar === "number" ? (
          <div className="sl-mini-bar" aria-hidden>
            <i style={{ width: `${clampPercent(bar)}%` }} />
          </div>
        ) : null}
      </div>
      <span className="sl-trend" data-tone={trend === "-" ? "flat" : "up"}>
        {trend}
      </span>
    </article>
  );
}

function LearningDashboardView({
  initialOverview = null,
  initialSchedule = null,
  initialViewer = null,
}: {
  initialOverview?: LearningDashboardOverview | null;
  initialSchedule?: AtplPackageScheduleSnapshot | null;
  initialViewer?: UserProfile | null;
}) {
  const auth = useAuth();
  const user = auth.user ?? initialViewer;
  const startedWithOverview = React.useRef(initialOverview != null);
  const [overview, setOverview] = React.useState<LearningDashboardOverview | null>(initialOverview);
  const [courses, setCourses] = React.useState<CourseRow[]>([]);
  const [sessions, setSessions] = React.useState<StudySession[]>([]);
  const [certificates, setCertificates] = React.useState<Certificate[]>([]);
  const [atplSchedule, setAtplSchedule] = React.useState<AtplPackageScheduleSnapshot | null>(
    initialSchedule,
  );
  const [coursesLoaded, setCoursesLoaded] = React.useState(initialSchedule != null);
  const [loading, setLoading] = React.useState(!initialOverview);
  const [error, setError] = React.useState<string | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  const [joining, setJoining] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      const widgetsPromise = Promise.all([
        learningFetch<CourseRow[]>("/api/learning/courses?sort=recent"),
        learningFetch<StudySession[]>("/api/learning/planner/sessions"),
        learningFetch<Certificate[]>("/api/certificates"),
        learningFetch<AtplPackageScheduleSnapshot>("/api/learning/atpl-schedule"),
      ]);
      const dashPromise = startedWithOverview.current
        ? null
        : learningFetch<LearningDashboardOverview>("/api/learning/dashboard");
      if (dashPromise) {
        setLoading(true);
        const dash = await dashPromise;
        if (cancelled) return;
        if (!dash.success || !dash.data) {
          setError(dash.error ?? "Unable to load dashboard");
          setOverview(null);
          setLoading(false);
          return;
        }
        setOverview(dash.data);
        setError(null);
        setLoading(false);
      }
      const [courseRes, sessionRes, certRes, scheduleRes] = await widgetsPromise;
      if (cancelled) return;
      setCourses(courseRes.data ?? []);
      setSessions(sessionRes.data ?? []);
      setCertificates(certRes.data ?? []);
      setAtplSchedule(scheduleRes.data ?? null);
      setCoursesLoaded(true);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = firstNameOf(user?.firstName || user?.fullName, "Aviator");
  const weather = resolveHeroLocation({
    countryCode: user?.countryCode,
    profileTimeZone: user?.timezone,
  });
  const greeting = greetingForHour(hourInTimeZone(new Date(now), weather.timeZone));
  const resume = overview?.resume ?? null;
  const packageJourney = Boolean(atplSchedule?.packageOwned && atplSchedule.subjects.length);
  const activeLecture = atplSchedule ? activeAtplLecture(atplSchedule) : null;
  const invitedClassId = overview?.upcomingLiveClassId ?? null;
  const classroomHref =
    activeLecture?.liveClassId && activeLecture.liveClassId === invitedClassId
      ? `/join/${invitedClassId}`
      : null;
  const lectureName = [activeLecture?.code, activeLecture?.title].filter(Boolean).join(" ");
  const lectureWhen = activeLecture?.when ?? null;
  const calendar: LearningCalendarItem[] =
    atplSchedule?.confirmedFirstLectureAt &&
    !atplSchedule.scheduleProvisional &&
    activeLecture?.liveClassId &&
    activeLecture.liveClassId === atplSchedule.firstLectureLiveClassId
      ? [
          {
            id: `class-${atplSchedule.firstLectureLiveClassId}`,
            title: atplSchedule.firstLectureSubjectTitle ?? "First lecture",
            type: "live_class",
            startsAt: atplSchedule.confirmedFirstLectureAt,
            endsAt: null,
            status: "upcoming",
            href: classroomHref ?? "/student/schedule",
            courseId: null,
          },
        ]
      : [];
  const openingComplete = Boolean(
    atplSchedule?.subjects.some(
      (subject) =>
        (subject.opening || subject.code === atplSchedule.firstLectureSubjectCode) &&
        subject.status === "completed",
    ),
  );
  const resumeHref = packageJourney
    ? (classroomHref ?? "/student/courses")
    : resume
      ? safePath(
          ["student", "courses", resume.courseId, "lessons", resume.lessonId],
          "/student/courses",
        )
      : "/student/courses";

  const currentCourse =
    courses.find((course) => course.id === resume?.courseId) ??
    courses.find((course) => (course.learning?.progressPercent ?? 0) > 0) ??
    courses[0] ??
    null;

  const completedLessons = courses.reduce(
    (sum, course) => sum + (course.learning?.completedLessons ?? 0),
    0,
  );
  const totalLessons = courses.reduce(
    (sum, course) => sum + (course.learning?.totalLessons ?? 0),
    0,
  );
  const hasEnrolledCourses = courses.length > 0;
  const plannerItems = hasEnrolledCourses
    ? calendar.length > 0
      ? calendar
      : sessions.map(sessionToCalendar)
    : [];
  const todayItems = plannerItems.filter((item) => sameDay(item.startsAt, now));
  const assignedClassId = invitedClassId;
  const liveItem = hasEnrolledCourses
    ? (calendar.find(
        (item) =>
          item.type === "live_class" &&
          (assignedClassId ? item.id.endsWith(assignedClassId) : item.status === "upcoming"),
      ) ?? calendar.find((item) => item.type === "live_class"))
    : undefined;
  const confirmedStartsAt =
    atplSchedule && !atplSchedule.scheduleProvisional
      ? (atplSchedule.confirmedFirstLectureAt ?? null)
      : null;
  const liveStartsAt = liveItem?.startsAt ?? confirmedStartsAt ?? null;
  const assignedSubjectTitle =
    atplSchedule?.nextSubjectTitle && atplSchedule.nextLectureLiveClassId
      ? atplSchedule.nextSubjectTitle
      : (atplSchedule?.firstLectureSubjectTitle ?? null);
  const instructorName = packageJourney
    ? atplSchedule?.assignedInstructorName || atplSchedule?.assignedTkLabel || "Instructor"
    : hasEnrolledCourses
      ? (currentCourse?.primaryInstructorName ?? "Instructor")
      : "Academy team";
  const activityDates = [
    ...(overview?.recentActivity.map((event) => event.createdAt) ?? []),
    ...sessions.map((session) => session.scheduledStart),
    ...calendar.map((item) => item.startsAt),
  ];
  const xp = computeXp({
    completedLessons,
    learningHours: overview?.learningHours ?? 0,
    certificates: certificates.length,
    progressPercent: overview?.progressPercent ?? 0,
  });
  const level = pilotLevelFromXp(xp);
  const quote = dailyMotivationQuote(new Date(now));
  const streak = Math.max(learningStreak(activityDates, new Date(now)), overview ? 1 : 0);
  const gpa = academicGpa(overview?.progressPercent ?? 0, completedLessons);
  const continueTitle = resume?.courseTitle ?? currentCourse?.title ?? "Start your first course";
  const continueProgress = clampPercent(
    currentCourse?.learning?.progressPercent ?? overview?.progressPercent ?? 0,
  );
  const continueLesson =
    resume?.lessonTitle ??
    (totalLessons
      ? `Lesson ${Math.max(1, completedLessons + 1)} of ${totalLessons}`
      : "Open your next briefing");

  const schedulePicks = [
    todayItems.find((item) => item.type === "live_class"),
    todayItems.find((item) => item.type === "study_session" || item.type === "lesson"),
    todayItems.find((item) => item.type === "deadline"),
  ].filter((item, index, list): item is LearningCalendarItem => {
    return Boolean(item) && list.findIndex((candidate) => candidate?.id === item?.id) === index;
  });

  const liveNow = Boolean(liveStartsAt && isLiveWindow(liveStartsAt, now));
  const mappedSchedule = (
    schedulePicks.length >= 2 ? schedulePicks.slice(0, 3) : todayItems.slice(0, 3)
  ).map((item) => {
    const live = item.type === "live_class" && isLiveWindow(item.startsAt, now);
    return {
      id: item.id,
      time: formatDashboardEventTime(item.startsAt, now),
      title: calendarKindLabel(item.type),
      detail: item.title,
      href:
        item.href ??
        (item.type === "live_class" && assignedClassId
          ? `/join/${assignedClassId}`
          : item.type === "live_class"
            ? "/student/schedule"
            : resumeHref),
      live,
      action:
        item.type === "live_class"
          ? assignedClassId
            ? "Join Zoom"
            : ACTION_LABELS.viewTimetable
          : item.type === "deadline"
            ? "Start"
            : null,
    };
  });

  const upcomingLiveRow =
    liveItem && !todayItems.some((item) => item.id === liveItem.id)
      ? [
          {
            id: liveItem.id,
            time: formatDashboardEventTime(liveItem.startsAt, now),
            title: "Upcoming live",
            detail: liveItem.title,
            href: assignedClassId ? `/join/${assignedClassId}` : "/student/schedule",
            live: liveNow,
            action: assignedClassId ? "Join Zoom" : ACTION_LABELS.viewTimetable,
          },
        ]
      : !liveItem && confirmedStartsAt && !sameDay(confirmedStartsAt, now)
        ? [
            {
              id: "atpl-first-lecture",
              time: formatDashboardEventTime(confirmedStartsAt, now),
              title: "Upcoming live",
              detail: assignedSubjectTitle ?? ATPL_PACKAGE_FIRST_LECTURE_TITLE,
              href: assignedClassId ? `/join/${assignedClassId}` : "/student/schedule",
              live: false,
              action: assignedClassId ? "Join Zoom" : ACTION_LABELS.viewTimetable,
            },
          ]
        : [];

  const schedule =
    mappedSchedule.length > 0
      ? mappedSchedule
      : hasEnrolledCourses
        ? upcomingLiveRow.length > 0
          ? upcomingLiveRow
          : [
              {
                id: "study",
                time: "Next",
                title: "Self study",
                detail: continueTitle,
                href: resumeHref,
                live: false,
                action: null,
              },
            ]
        : [
            {
              id: "enrol",
              time: "Today",
              title: ACTION_LABELS.enrolInACourse,
              detail: "Browse programmes and start your first enrolment.",
              href: "/online-courses",
              live: false,
              action: ACTION_LABELS.browseCourses,
            },
          ];

  const achievements = [
    {
      id: "first-steps",
      title: "First Steps",
      unlocked: completedLessons > 0 || continueProgress > 0,
    },
    {
      id: "consistent",
      title: "Consistent Learner",
      unlocked: streak >= 3 || (overview?.learningHours ?? 0) >= 4,
    },
    { id: "exam-ready", title: "Exam Ready", unlocked: (overview?.progressPercent ?? 0) >= 80 },
  ];

  async function joinLive(classId = assignedClassId) {
    if (!classId) {
      window.location.href = "/student/schedule";
      return;
    }
    setJoining(true);
    window.location.href = `/join/${classId}`;
  }

  if (loading) {
    return (
      <div className="sl-dashboard" aria-busy="true" aria-live="polite">
        <div className="sl-skeleton" style={{ minHeight: 420 }} />
        <div className="sl-stats">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="sl-skeleton" style={{ minHeight: 120 }} />
          ))}
        </div>
        <div className="sl-dashboard-grid">
          <div className="sl-skeleton" />
          <div className="sl-skeleton" />
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <section className="sl-card">
        <h1>Your learning workspace</h1>
        <p className="sl-muted">{error ?? "Dashboard data is unavailable right now."}</p>
        <Link className="sl-btn" href="/student/courses">
          Go to courses
        </Link>
      </section>
    );
  }

  return (
    <div className="sl-dashboard">
      {coursesLoaded && !hasEnrolledCourses && !packageJourney ? (
        <section
          className="sl-card"
          aria-label="Welcome to Aviator Pass"
          style={{ marginBottom: 16 }}
        >
          <p className="sl-kicker" style={{ color: "var(--sl-gold-deep)" }}>
            Welcome to Aviator Pass!
          </p>
          <h2 style={{ marginTop: 6 }}>Start by enrolling in your first course.</h2>
          <p className="sl-muted">
            Browse all courses, or open the ATPL Course ({PROGRAMME_TERMS.atpl.commonName}) to
            start.
          </p>
          <div className="sl-hero-actions" style={{ marginTop: 14 }}>
            <Link className="sl-btn-gold" href="/online-courses">
              {ACTION_LABELS.browseCourses}
            </Link>
            <Link className="sl-btn-ghost" href="/atpl">
              {ACTION_LABELS.viewAtplCourse}
            </Link>
          </div>
        </section>
      ) : null}
      <section className="sl-hero sl-hero--command" aria-label="Welcome back">
        <div className="sl-hero-media" aria-hidden>
          <Image
            src={HERO_IMAGE}
            alt=""
            fill
            priority
            fetchPriority="high"
            sizes="(max-width: 960px) 100vw, 42vw"
          />
        </div>
        <div className="sl-hero-overlay" aria-hidden />
        <div className="sl-hero-weather">
          <p>
            {weather.city}, {weather.country}
          </p>
          <strong>
            {weather.icon} {weather.tempC}°C, {weather.sky}
          </strong>
          <span>{formatHeroClock(new Date(now), weather.timeZone)}</span>
        </div>
        <div className="sl-hero-copy">
          <p className="sl-kicker">Welcome back</p>
          <h1>
            {greeting}, {firstName} 👋
          </h1>
          <p>
            {packageJourney && lectureName
              ? `${lectureName}${lectureWhen ? ` · ${lectureWhen}` : ""}`
              : "Keep going. You're one step closer to your cockpit."}
          </p>
          {packageJourney ? null : (
            <blockquote className="sl-hero-quote">
              <p>“{quote}”</p>
              <cite>- Unknown</cite>
            </blockquote>
          )}
          <div className="sl-hero-actions">
            {packageJourney ? (
              <Link className="sl-btn-gold" href={resumeHref}>
                <PlayCircle className="h-4 w-4" aria-hidden />
                {classroomHref ? "Join Zoom" : "Your package"}
              </Link>
            ) : (
              <Link className="sl-btn-gold" href={resumeHref}>
                <PlayCircle className="h-4 w-4" aria-hidden />
                Continue Learning
              </Link>
            )}
            {packageJourney ? (
              <Link className="sl-btn-ghost" href="/student/courses">
                My Courses
              </Link>
            ) : (
              <Link className="sl-btn-ghost" href="/student/planner">
                Open Planner
              </Link>
            )}
            <Link className="sl-btn-ghost" href="/student/schedule">
              View Schedule
            </Link>
            <Link className="sl-btn-ghost" href="/online-courses">
              {ACTION_LABELS.browseCourses}
            </Link>
          </div>
        </div>
        <p className="sl-hero-brandline">
          Discipline · Knowledge · Confidence · A brighter aviation future
        </p>
      </section>

      <section className="sl-stats" aria-label="Learning snapshot">
        <StatCard
          label="Enrolled Courses"
          value={String(overview.activeCourses)}
          hint="Active courses"
          icon={<BookOpen className="h-4 w-4" />}
          trend="-"
        />
        <StatCard
          label="Overall Progress"
          value={`${clampPercent(overview.progressPercent)}%`}
          hint="Across all courses"
          icon={<TrendingUp className="h-4 w-4" />}
          trend="-"
          bar={overview.progressPercent}
        />
        <StatCard
          label="Learning Hours"
          value={formatHoursMinutes(overview.learningHours)}
          hint="Logged this term"
          icon={<Clock3 className="h-4 w-4" />}
          trend="-"
        />
        <StatCard
          label="Completed Lessons"
          value={String(completedLessons)}
          hint={
            totalLessons > 0
              ? `Out of ${totalLessons} lessons`
              : "No recorded lessons in this package"
          }
          icon={<GraduationCap className="h-4 w-4" />}
          trend="-"
        />
        <StatCard
          label="Certificates"
          value={String(certificates.length)}
          hint={certificates.length > 0 ? "Ready to download" : "Earned so far"}
          icon={<Award className="h-4 w-4" />}
          trend={certificates.length > 0 ? `+${certificates.length}` : "-"}
        />
        <StatCard
          label="Current GPA"
          value={completedLessons > 0 || overview.progressPercent > 0 ? gpa.toFixed(1) : "-"}
          hint={
            completedLessons > 0 || overview.progressPercent > 0
              ? gpa >= 3.7
                ? "Excellent"
                : "Building"
              : "Not graded yet"
          }
          icon={<Trophy className="h-4 w-4" />}
          trend="-"
        />
        <StatCard
          label="Learning Streak"
          value={`${streak} days`}
          hint="Keep it up!"
          icon={<Flame className="h-4 w-4" />}
          trend={streak > 0 ? `+${Math.min(streak, 3)}` : "-"}
        />
        <StatCard
          label="Pilot Level"
          value={level.name}
          hint={`${xp.toLocaleString()} / ${level.nextXp.toLocaleString()} XP`}
          icon={<Sparkles className="h-4 w-4" />}
          trend={`+${xp}`}
          bar={level.percent}
        />
      </section>

      <div className="sl-dashboard-grid">
        <div className="sl-stack">
          <section className="sl-card" aria-labelledby="continue-learning-title">
            <div className="sl-card-head">
              <h2 id="continue-learning-title">Continue Learning</h2>
              <Link href="/student/courses">View all</Link>
            </div>
            <div className="sl-continue">
              <div className="sl-continue-media">
                {/* eslint-disable-next-line @next/next/no-img-element -- remote course art with local fallback */}
                <img
                  src={courseThumb(0, currentCourse?.coverImageUrl, currentCourse?.thumbnailUrl)}
                  alt=""
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.src = "/images/hero-aviation.svg";
                  }}
                />
              </div>
              <div>
                <p className="sl-kicker" style={{ color: "var(--sl-gold-deep)" }}>
                  {hasEnrolledCourses ? "In progress" : "Get started"}
                </p>
                <h3>{packageJourney && lectureName ? lectureName : continueTitle}</h3>
                <p className="sl-muted">
                  {packageJourney
                    ? (lectureWhen ?? "Your instructor books the next session after this lecture.")
                    : hasEnrolledCourses
                      ? continueLesson
                      : "Browse available courses and enrol to unlock lessons here."}
                </p>
                {hasEnrolledCourses && !packageJourney ? (
                  <>
                    <div className="sl-progress" aria-hidden>
                      <i style={{ width: `${continueProgress}%` }} />
                    </div>
                    <p className="sl-muted">{continueProgress}% complete</p>
                  </>
                ) : null}
              </div>
              <Link
                className="sl-btn-navy"
                href={packageJourney || hasEnrolledCourses ? resumeHref : "/online-courses"}
              >
                <PlayCircle className="h-4 w-4" aria-hidden />
                {packageJourney
                  ? classroomHref
                    ? "Join Zoom"
                    : "Your package"
                  : hasEnrolledCourses
                    ? continueProgress > 0
                      ? ACTION_LABELS.continueLesson
                      : ACTION_LABELS.startLesson
                    : ACTION_LABELS.browseCourses}
              </Link>
            </div>
          </section>

          <div className="sl-command-split">
            <section className="sl-card" aria-labelledby="recent-activity-title">
              <div className="sl-card-head">
                <h2 id="recent-activity-title">Recent Activity</h2>
                {packageJourney ? null : <Link href="/student/history">History</Link>}
              </div>
              {overview.recentActivity.length === 0 ? (
                <div className="sl-empty">
                  Your completed lessons, quizzes, and feedback will appear here.
                </div>
              ) : (
                <div className="sl-activity-list">
                  {overview.recentActivity.slice(0, 5).map((event: LearningHistoryEvent) => (
                    <div key={event.id} className="sl-activity-item">
                      <span className="sl-activity-mark" data-kind={event.type} aria-hidden />
                      <div>
                        <strong>{event.title}</strong>
                        <p className="sl-muted">{activityKindLabel(event.type)}</p>
                      </div>
                      <span className="sl-muted">{relativeTime(event.createdAt, now)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {packageJourney ? null : (
              <section className="sl-card" aria-labelledby="achievements-title">
                <div className="sl-card-head">
                  <h2 id="achievements-title">Achievements</h2>
                  <Link href="/student/certificates#achievements">View all</Link>
                </div>
                <div className="sl-hex-grid">
                  {achievements.map((item) => (
                    <article
                      key={item.id}
                      className="sl-hex"
                      data-locked={item.unlocked ? "false" : "true"}
                    >
                      <span className="sl-hex-shape" aria-hidden>
                        {item.unlocked ? (
                          <Hexagon className="h-6 w-6" />
                        ) : (
                          <Lock className="h-5 w-5" />
                        )}
                      </span>
                      <strong>{item.title}</strong>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        <aside className="sl-stack" aria-label="Today and support">
          {atplSchedule?.orderId ? (
            <section className="sl-card" aria-labelledby="first-lecture-title">
              <div className="sl-card-head">
                <h2 id="first-lecture-title">First lecture</h2>
                <Link href="/student/schedule">Open</Link>
              </div>
              <p className="sl-muted">
                {atplSchedule.instructorAssignmentStatus === "pending"
                  ? `${ACTION_LABELS.instructorAssignmentStep}, ${ACTION_LABELS.stepIncomplete}`
                  : atplSchedule.scheduleProvisional
                    ? "Provisional, waiting for TKI 1"
                    : "Confirmed by TKI 1"}
              </p>
              {atplSchedule.instructorAssignmentStatus === "pending" ? (
                <p className="sl-muted">
                  {atplSchedule.instructorAssignmentLabel || ATPL_PENDING_INSTRUCTOR_ASSIGNMENT}.{" "}
                  {ATPL_INSTRUCTOR_CONFIRM_NOTICE}
                </p>
              ) : null}
              <p>
                <strong>
                  {atplSchedule.scheduleProvisional
                    ? atplSchedule.requestedFirstLectureLabel
                    : atplSchedule.confirmedFirstLectureLabel}
                </strong>
                {atplSchedule.firstLectureSubjectTitle
                  ? ` · ${atplSchedule.firstLectureSubjectTitle}`
                  : ""}
              </p>
              <p className="sl-muted">{atplSchedule.scheduleNotice}</p>
              {!atplSchedule.scheduleProvisional &&
              (atplSchedule.firstLectureOnTimetable || atplSchedule.firstLectureLiveClassId) ? (
                <p className="sl-muted">It is now on your timetable.</p>
              ) : null}
              {openingComplete ? (
                <p className="sl-muted">Complete</p>
              ) : activeLecture?.liveClassId &&
                activeLecture.liveClassId === atplSchedule.firstLectureLiveClassId &&
                activeLecture.liveClassId === assignedClassId ? (
                <button
                  type="button"
                  className="sl-btn-gold"
                  style={{ marginTop: 12 }}
                  onClick={() => void joinLive(activeLecture.liveClassId)}
                  disabled={joining}
                >
                  {joining ? "Opening…" : "Join Zoom"}
                </button>
              ) : null}
              {atplSchedule.nextSubjectTitle ? (
                <div className="mt-3">
                  <p className="sl-muted">Next subject</p>
                  <p>
                    <strong>
                      {atplSchedule.nextSubjectCode} {atplSchedule.nextSubjectTitle}
                    </strong>
                  </p>
                  {activeLecture?.liveClassId &&
                  activeLecture.liveClassId === atplSchedule.nextLectureLiveClassId &&
                  activeLecture.liveClassId !== atplSchedule.firstLectureLiveClassId &&
                  activeLecture.liveClassId === assignedClassId ? (
                    <>
                      <p className="sl-muted">{atplSchedule.nextLectureLabel}</p>
                      <button
                        type="button"
                        className="sl-btn-gold"
                        style={{ marginTop: 12 }}
                        onClick={() => void joinLive(activeLecture.liveClassId)}
                        disabled={joining}
                      >
                        {joining ? "Opening…" : "Join Zoom"}
                      </button>
                    </>
                  ) : (
                    <p className="sl-muted">
                      Your instructor sets this date after the current lecture.
                    </p>
                  )}
                  <Link href="/student/courses">All 13 subjects</Link>
                </div>
              ) : null}
            </section>
          ) : atplSchedule?.packageOwned && atplSchedule.subjects.length > 0 ? (
            <section className="sl-card" aria-labelledby="package-subjects-title">
              <div className="sl-card-head">
                <h2 id="package-subjects-title">{ATPL_COMPLETE_PACKAGE_NAME}</h2>
                <Link href="/student/courses">Open</Link>
              </div>
              <p>
                <strong>{lectureName || ATPL_COMPLETE_PACKAGE_NAME}</strong>
              </p>
              <p className="sl-muted">
                {lectureWhen ?? "Your instructor sets the next date after the current lecture."}
              </p>
            </section>
          ) : null}
          <section className="sl-card" aria-labelledby="today-learning-title">
            <div className="sl-card-head">
              <h2 id="today-learning-title">Today&apos;s Schedule</h2>
              <Link href="/student/schedule">Open</Link>
            </div>
            <div className="sl-today-list">
              {schedule.map((item) => (
                <div
                  key={item.id}
                  className="sl-today-item"
                  data-live={item.live ? "true" : "false"}
                >
                  <time className="sl-muted">{item.time}</time>
                  <div>
                    <strong>{item.title}</strong>
                    <p className="sl-muted">{item.detail}</p>
                  </div>
                  {item.action ? (
                    item.live ? (
                      <button
                        type="button"
                        className="sl-schedule-action"
                        onClick={() => void joinLive()}
                        disabled={joining}
                      >
                        {joining ? "Joining…" : item.action}
                      </button>
                    ) : (
                      <Link className="sl-schedule-action" href={item.href}>
                        {item.action}
                      </Link>
                    )
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          <section className="sl-card sl-live-card" aria-labelledby="live-session-title">
            <div className="sl-live-top">
              <p className="sl-kicker" style={{ margin: 0 }}>
                Upcoming Live Session
              </p>
              <span className="sl-live">
                {liveNow ? "Live" : liveStartsAt ? "Upcoming" : "Standby"}
              </span>
            </div>
            <div className="sl-instructor">
              <span className="sl-instructor-fallback" aria-hidden>
                {initialsOf(instructorName)}
              </span>
              <div>
                <strong>{instructorName}</strong>
                <p className="sl-muted">Instructor</p>
              </div>
            </div>
            <h2 id="live-session-title">
              {assignedClassId
                ? (overview.upcomingLiveClass ??
                  assignedSubjectTitle ??
                  liveItem?.title ??
                  "Your lecture")
                : hasEnrolledCourses
                  ? (assignedSubjectTitle ??
                    (confirmedStartsAt ? ATPL_PACKAGE_FIRST_LECTURE_TITLE : "No live class booked"))
                  : ACTION_LABELS.enrolToUnlockLive}
            </h2>
            <p className="sl-muted">
              {assignedClassId
                ? liveStartsAt
                  ? `${countdownLabel(liveStartsAt, now)} · ${overview.upcomingLiveClass ?? assignedSubjectTitle ?? "Your lecture"}`
                  : "Your lecture is ready in the AviatorPass classroom."
                : hasEnrolledCourses
                  ? atplSchedule?.scheduleProvisional
                    ? "Waiting for TKI 1 to confirm your first lecture."
                    : "No live class is booked yet, open the timetable after TKI 1 confirms your first lecture."
                  : "Live classes appear here after you enrol in a programme."}
            </p>
            {assignedClassId ? (
              <button
                type="button"
                className="sl-btn-gold"
                onClick={() => void joinLive()}
                disabled={joining}
              >
                {joining ? "Opening…" : liveNow ? "Join Live Session" : "Join Zoom"}
              </button>
            ) : hasEnrolledCourses ? (
              <Link className="sl-btn-gold" href="/student/schedule">
                {ACTION_LABELS.viewTimetable}
              </Link>
            ) : (
              <Link className="sl-btn-gold" href="/online-courses">
                {ACTION_LABELS.browseCourses}
              </Link>
            )}
          </section>

          <section className="sl-card sl-help-card">
            <span className="sl-help-icon" aria-hidden>
              <Headset className="h-5 w-5" />
            </span>
            <h2>Need Help?</h2>
            <p className="sl-muted">
              {packageJourney
                ? "Our academy team can help with your current lecture."
                : "Our academy team can unblock your next lesson, booking, or exam attempt."}
            </p>
            <Link href="/student/support">
              Contact Support
              <span aria-hidden>→</span>
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

function sessionToCalendar(session: StudySession): LearningCalendarItem {
  return {
    id: `session-${session.id}`,
    title: session.title,
    type: "study_session",
    startsAt: session.scheduledStart,
    endsAt: session.scheduledEnd,
    status: session.completed ? "completed" : "upcoming",
    href: "/student/planner",
    courseId: session.courseId,
  };
}

export { LearningDashboardView };
