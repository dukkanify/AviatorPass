/**
 * Admin answers from platform records. A missing record is said plainly.
 */

import { PERMISSIONS } from "@/constants/permissions";
import { ROLES } from "@/constants/roles";
import { ACCOUNT_STATUS } from "@/constants/account-status";
import { listUsersByRole } from "@/lib/data/auth-identity-store";
import { hasPermission } from "@/services/auth/permissions";
import { toUserProfile } from "@/services/auth/store";
import { getCalendarEventsForUser } from "@/services/classes/calendar-service";
import { listTickets } from "@/services/communication/support-service";
import { listCourses } from "@/services/courses/course-service";
import { formatMinor } from "@/services/payments/money";
import { listInvoices } from "@/services/payments/invoice-service";
import { listOrders } from "@/services/payments/checkout-service";
import { listRefunds } from "@/services/payments/refund-service";
import { getStudentProgressSnapshot } from "@/services/certificates/progress-service";
import { canUseAdminInsights } from "@/services/ai/access";
import { platformGuide } from "@/services/ai/platform-guide";
import type { AiSearchResult } from "@/types/ai";
import type { UserProfile } from "@/types";

export type AdminLookupTopic =
  "support" | "payments" | "students" | "instructors" | "classes" | "courses" | "overview" | null;

export type AdminLookup = {
  topic: AdminLookupTopic;
  answer: string;
  results: AiSearchResult[];
};

const OPEN_TICKET = new Set(["open", "in_progress", "waiting_customer", "escalated"]);
const NOT_ON_RECORD =
  "Not on record. I can check courses, classes, students, instructors, invoices, refunds, and support tickets.";

function home(user: UserProfile, leaf: string) {
  const root =
    user.role === ROLES.SUPER_ADMIN ? "super-admin" : user.role === ROLES.ADMIN ? "admin" : "cgi";
  return `/${root}/${leaf}`;
}

function row(id: string, title: string, href: string, snippet: string): AiSearchResult {
  return { type: "record", id, title, href, snippet };
}

function pack(topic: AdminLookupTopic, answer: string, results: AiSearchResult[]): AdminLookup {
  return {
    topic,
    answer,
    results: results.length ? results : [row("empty", answer, "/admin/ai", answer)],
  };
}

function canSeeFinance(user: UserProfile) {
  return (
    user.role === ROLES.SUPER_ADMIN ||
    hasPermission(user.role, PERMISSIONS.FINANCE_REPORTS) ||
    hasPermission(user.role, PERMISSIONS.SYSTEM_PAYMENTS)
  );
}

function courseTokens(query: string) {
  const stop =
    /^(show|find|list|where|is|the|a|an|my|all|any|course|courses|for|me|كورس|دورة|دورات|فين|اين|أين|هل|موجود|في)$/i;
  return query
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}-]+/gu, ""))
    .filter((word) => word.length > 1 && !stop.test(word));
}

export function lookupAdminQuestion(user: UserProfile, query: string): AdminLookup {
  const guide = platformGuide(user, query);
  if (guide) return { topic: "overview", answer: guide.answer, results: guide.results };
  if (!canUseAdminInsights(user)) {
    return pack(null, NOT_ON_RECORD, []);
  }
  const q = query.toLowerCase();

  if (/support|ticket|تذاكر|تذكرة|دعم/.test(query) || /support|ticket/.test(q)) {
    const tickets = listTickets(user, { status: "all" }).filter((ticket) =>
      OPEN_TICKET.has(ticket.status),
    );
    const wanted = query.match(/SUP-\d{4}-\d+/i)?.[0];
    const rows = wanted
      ? tickets.filter((ticket) => ticket.ticketNumber.toLowerCase() === wanted.toLowerCase())
      : tickets;
    if (!rows.length) {
      const answer = wanted
        ? `No open support ticket on record for ${wanted.toUpperCase()}.`
        : "No open support tickets on record.";
      return pack("support", answer, [row("support-empty", answer, home(user, "support"), answer)]);
    }
    const answer = `Open support tickets: ${rows.length}.`;
    return pack(
      "support",
      [
        answer,
        ...rows.slice(0, 5).map((ticket) => `${ticket.ticketNumber}: ${ticket.subject}`),
      ].join("\n"),
      rows
        .slice(0, 8)
        .map((ticket) =>
          row(
            ticket.id,
            ticket.ticketNumber,
            home(user, "support"),
            `${ticket.subject} · ${ticket.status}`,
          ),
        ),
    );
  }

  if (
    /refund|invoice|unpaid|payment|فاتورة|فواتير|استرداد|مسترد|دفع/.test(query) ||
    /refund|invoice|unpaid|payment/.test(q)
  ) {
    if (!canSeeFinance(user)) {
      const answer = "Invoices and refunds are not in this role's records.";
      return pack("payments", answer, [
        row("finance-hidden", answer, home(user, "dashboard"), answer),
      ]);
    }
    if (/refund|استرداد|مسترد/.test(query) || /refund/.test(q)) {
      const refunds = listRefunds().filter((refund) =>
        ["requested", "approved", "processed"].includes(refund.status),
      );
      if (!refunds.length) {
        const answer = "No refunds on record.";
        return pack("payments", answer, [
          row("refund-empty", answer, home(user, "payments"), answer),
        ]);
      }
      const answer = `Refunds on record: ${refunds.length}.`;
      return pack(
        "payments",
        answer,
        refunds
          .slice(0, 8)
          .map((refund) =>
            row(
              refund.id,
              refund.refundNumber,
              home(user, "payments"),
              `${refund.status} · ${formatMinor(refund.amount, refund.currency)}`,
            ),
          ),
      );
    }
    const unpaidInvoices = listInvoices().filter(
      (invoice) => invoice.status === "issued" || invoice.status === "draft",
    );
    const pendingOrders = listOrders().filter(
      (order) => order.status === "pending" || order.status === "failed",
    );
    if (!unpaidInvoices.length && !pendingOrders.length) {
      const answer = "No unpaid invoices on record.";
      return pack("payments", answer, [
        row("invoice-empty", answer, home(user, "payments"), answer),
      ]);
    }
    const lines = [
      unpaidInvoices.length
        ? `Unpaid invoices: ${unpaidInvoices.length}.`
        : "No unpaid invoices on record.",
      pendingOrders.length
        ? `Pending or failed orders: ${pendingOrders.length}.`
        : "No pending or failed orders on record.",
    ];
    const results = [
      ...unpaidInvoices
        .slice(0, 5)
        .map((invoice) =>
          row(
            invoice.id,
            invoice.invoiceNumber,
            home(user, "payments"),
            `${invoice.status} · ${formatMinor(invoice.totalAmount, invoice.currency)}`,
          ),
        ),
      ...pendingOrders
        .slice(0, 5)
        .map((order) =>
          row(
            order.id,
            order.orderNumber,
            home(user, "payments"),
            `${order.status} · ${formatMinor(order.totalAmount, order.currency)}`,
          ),
        ),
    ];
    return pack("payments", lines.join("\n"), results);
  }

  if (/student|at risk|inactive|طالب|طلاب|خطر/.test(query) || /student|at risk|inactive/.test(q)) {
    const students = listUsersByRole(ROLES.STUDENT).filter(
      (student) => student.status === ACCOUNT_STATUS.ACTIVE,
    );
    const href = home(user, "students");
    if (/inactive/.test(q) || /غياب/.test(query)) {
      const inactive = students.filter(
        (student) => getStudentProgressSnapshot(student.id).learningHours < 1,
      );
      if (!inactive.length) {
        const answer = "No inactive students on record.";
        return pack("students", answer, [row("students-inactive-empty", answer, href, answer)]);
      }
      const answer = `Inactive students: ${inactive.length}.`;
      return pack(
        "students",
        answer,
        inactive.slice(0, 8).map((student) => {
          const profile = toUserProfile(student);
          return row(student.id, profile.fullName || student.email, href, "Under 1 hour recorded");
        }),
      );
    }
    if (/at risk|خطر/.test(q) || /خطر/.test(query)) {
      const atRisk = students.filter((student) => {
        const snap = getStudentProgressSnapshot(student.id);
        return snap.attendanceRate < 75 || snap.overallPercent < 40;
      });
      if (!atRisk.length) {
        const answer = "No students at risk on record.";
        return pack("students", answer, [row("students-risk-empty", answer, href, answer)]);
      }
      const answer = `Students at risk: ${atRisk.length}. Progress under 40% or attendance under 75%.`;
      return pack(
        "students",
        answer,
        atRisk.slice(0, 8).map((student) => {
          const profile = toUserProfile(student);
          const snap = getStudentProgressSnapshot(student.id);
          return row(
            student.id,
            profile.fullName || student.email,
            href,
            `Progress ${Math.round(snap.overallPercent)}% · Attendance ${Math.round(snap.attendanceRate)}%`,
          );
        }),
      );
    }
    const tokens = courseTokens(query).filter(
      (token) => !/student|students|how|many|count|عدد/.test(token),
    );
    if (tokens.length) {
      const matches = students.filter((student) => {
        const profile = toUserProfile(student);
        const blob = `${profile.fullName} ${student.email}`.toLowerCase();
        return tokens.every((token) => blob.includes(token.toLowerCase()));
      });
      if (!matches.length) {
        const answer = `No student on record for “${tokens.join(" ")}”.`;
        return pack("students", answer, [row("students-empty", answer, href, answer)]);
      }
      const answer = `Students on record: ${matches.length}.`;
      return pack(
        "students",
        answer,
        matches.slice(0, 8).map((student) => {
          const profile = toUserProfile(student);
          return row(student.id, profile.fullName || student.email, href, student.email);
        }),
      );
    }
    const answer = `Active students on record: ${students.length}.`;
    return pack("students", answer, [row("students-count", answer, href, answer)]);
  }

  if (/instructor|مدرس|مدرب/.test(query) || /instructor/.test(q)) {
    const instructors = listUsersByRole(ROLES.INSTRUCTOR).filter(
      (instructor) => instructor.status === ACCOUNT_STATUS.ACTIVE,
    );
    const href = home(user, "dashboard");
    if (!instructors.length) {
      const answer = "No instructors on record.";
      return pack("instructors", answer, [row("instructors-empty", answer, href, answer)]);
    }
    const answer = `Active instructors: ${instructors.length}.`;
    return pack(
      "instructors",
      answer,
      instructors.slice(0, 8).map((instructor) => {
        const profile = toUserProfile(instructor);
        return row(instructor.id, profile.fullName || instructor.email, href, instructor.email);
      }),
    );
  }

  if (/class|lecture|حصة|حصص|محاضرة|جدول/.test(query) || /class|lecture/.test(q)) {
    const today = new Date().toISOString().slice(0, 10);
    const events = getCalendarEventsForUser(user).filter((event) => event.date >= today);
    const href = home(user, "classes");
    if (!events.length) {
      const answer = "No upcoming classes on record.";
      return pack("classes", answer, [row("classes-empty", answer, href, answer)]);
    }
    const answer = `Upcoming classes: ${events.length}.`;
    return pack(
      "classes",
      answer,
      events
        .slice(0, 8)
        .map((event) =>
          row(event.id, event.title, href, `${event.date} ${event.time ?? ""}`.trim()),
        ),
    );
  }

  if (/course|كورس|دورة|دورات|مادة/.test(query) || /course/.test(q)) {
    const tokens = courseTokens(query);
    const courses = listCourses({ pageSize: 100 }).data.filter((course) => {
      if (!tokens.length) return true;
      const blob = `${course.code} ${course.title} ${course.shortDescription}`.toLowerCase();
      return tokens.every((token) => blob.includes(token.toLowerCase()));
    });
    const href = home(user, "courses");
    if (!courses.length) {
      const answer = `No course on record for “${tokens.join(" ") || query.trim()}”.`;
      return pack("courses", answer, [row("courses-empty", answer, href, answer)]);
    }
    const answer = tokens.length
      ? `Courses on record: ${courses.length}.`
      : `Courses on record: ${courses.length}.`;
    return pack(
      "courses",
      answer,
      courses
        .slice(0, 8)
        .map((course) =>
          row(
            course.id,
            `${course.code}, ${course.title}`,
            href,
            course.shortDescription.slice(0, 120),
          ),
        ),
    );
  }

  if (
    /insight|engagement|executive|overview|summary|ملخص|إحصاء|احصاء/.test(query) ||
    /insight|engagement|executive|overview|summary/.test(q)
  ) {
    const students = listUsersByRole(ROLES.STUDENT).filter(
      (student) => student.status === ACCOUNT_STATUS.ACTIVE,
    );
    const atRisk = students.filter((student) => {
      const snap = getStudentProgressSnapshot(student.id);
      return snap.attendanceRate < 75 || snap.overallPercent < 40;
    }).length;
    const tickets = listTickets(user, { status: "all" }).filter((ticket) =>
      OPEN_TICKET.has(ticket.status),
    ).length;
    const today = new Date().toISOString().slice(0, 10);
    const classes = getCalendarEventsForUser(user).filter((event) => event.date >= today).length;
    const lines = [
      `Active students: ${students.length}.`,
      atRisk ? `Students at risk: ${atRisk}.` : "No students at risk on record.",
      tickets ? `Open support tickets: ${tickets}.` : "No open support tickets on record.",
      classes ? `Upcoming classes: ${classes}.` : "No upcoming classes on record.",
    ];
    if (canSeeFinance(user)) {
      const unpaid = listInvoices().filter(
        (invoice) => invoice.status === "issued" || invoice.status === "draft",
      ).length;
      lines.push(unpaid ? `Unpaid invoices: ${unpaid}.` : "No unpaid invoices on record.");
    }
    const answer = lines.join("\n");
    return pack("overview", answer, [
      row("overview", "Platform records", home(user, "dashboard"), answer),
    ]);
  }

  return pack(null, NOT_ON_RECORD, []);
}
