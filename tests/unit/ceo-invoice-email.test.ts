import { afterEach, describe, expect, it } from "vitest";

import {
  upsertInvoice,
  listAllInvoices,
  replaceAllInvoices,
} from "@/lib/data/lms-payment-ledger-store";
import { ROLES } from "@/constants/roles";
import { ensureDemoUsersSeeded } from "@/services/auth/demo-users";
import { readAuthDb } from "@/services/auth/store";
import { dispatchEmailEvent } from "@/services/email/automation-service";
import { resetAutomationStoreForTests } from "@/services/email/automation-store";
import { AVIATORPASS_CEO_EMAIL } from "@/services/email/instructor-assignment-ops-email";
import { getLatestOutboundTo, listOutboundEmails } from "@/services/email/outbox";
import { patchStoredSettings } from "@/services/settings/store";
import type { Invoice } from "@/types/payments";

const INVOICE_ID = "ceo-invoice-mail";

function invoice(): Invoice {
  const now = new Date().toISOString();
  return {
    id: INVOICE_ID,
    invoiceNumber: "INV-CEO-1",
    orderId: "ord-ceo-1",
    paymentId: "pay-ceo-1",
    studentId: "student-ceo-mail",
    studentName: "Omar Khalil",
    studentEmail: "student@aviatorpass.com",
    status: "paid",
    currency: "KWD",
    subtotalAmount: 1000,
    discountAmount: 0,
    taxAmount: 0,
    totalAmount: 1000,
    paymentMethodSummary: "Card",
    items: [
      {
        id: "item-ceo-1",
        description: "ATPL Complete Package",
        quantity: 1,
        unitAmount: 1000,
        totalAmount: 1000,
      },
    ],
    issuedAt: now,
    paidAt: now,
    pdfReady: true,
    emailedAt: null,
    metadata: {},
    createdAt: now,
    updatedAt: now,
  };
}

describe("CEO receives complete invoices", () => {
  afterEach(() => {
    replaceAllInvoices(listAllInvoices().filter((row) => row.id !== INVOICE_ID));
  });

  it("sends the full invoice to the CEO and keeps money out of the support inbox", async () => {
    ensureDemoUsersSeeded();
    resetAutomationStoreForTests();
    patchStoredSettings(
      {
        email: {
          provider: "smtp",
          smtpHost: "",
          smtpPort: 587,
          smtpUsername: "",
          smtpPassword: "",
          encryption: "tls",
          senderName: "AviatorPass",
          senderEmail: "noreply@aviatorpass.test",
          replyToEmail: "support@aviatorpass.test",
          adminNotificationEmail: "support@aviatorpass.com",
        },
        notifications: {
          emailNotifications: true,
          inAppNotifications: true,
          reminderEmails: true,
          marketingEmails: false,
          systemAlerts: true,
          classReminderOffsetsMinutes: [1440, 120],
          classReminderFifteenMinutesEnabled: true,
        },
      },
      null,
    );
    upsertInvoice(invoice());
    const student = readAuthDb().users.find(
      (user) => user.role === ROLES.STUDENT && user.status === "active",
    )!;
    const before = new Set(listOutboundEmails(300).map((row) => row.id));

    const result = await dispatchEmailEvent({
      event: "invoice",
      userIds: [student.id],
      data: {
        reference: "INV-CEO-1",
        amountLabel: "KWD 1.000",
        detail: "Order paid",
      },
      meta: { invoiceId: INVOICE_ID },
    });

    expect(result.sent).toBe(2);
    const ceo = getLatestOutboundTo(AVIATORPASS_CEO_EMAIL);
    expect(ceo?.meta?.kind).toBe("ceo_invoice");
    expect(ceo?.subject).toBe("Invoice INV-CEO-1");
    expect(ceo?.html).toContain("ATPL Complete Package");
    expect(ceo?.html).toContain("Omar Khalil");
    expect(ceo?.text).toContain("Bill to: Omar Khalil");
    const support = listOutboundEmails(300).find(
      (row) => !before.has(row.id) && row.to === "support@aviatorpass.com",
    );
    expect(support).toBeUndefined();
  });
});
