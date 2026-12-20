import { afterEach, describe, expect, it } from "vitest";

import {
  getInvoiceById,
  listAllInvoices,
  listAllOrders,
  listAllPayments,
  replaceAllInvoices,
  replaceAllOrders,
  replaceAllPayments,
  upsertInvoice,
  upsertOrder,
  upsertPayment,
} from "@/lib/data/lms-payment-ledger-store";
import { listInvoicesVisibleToStudent } from "@/services/payments/invoice-service";
import type { Invoice, Order, PaymentRecord } from "@/types/payments";

const PREFIX = "vis-bill";

function order(id: string, extra: Partial<Order> = {}): Order {
  const now = new Date().toISOString();
  return {
    id,
    orderNumber: id,
    studentId: "guest-vis",
    studentName: "Guest",
    studentEmail: "buyer@vis.test",
    status: "paid",
    currency: "KWD",
    subtotalAmount: 1000,
    discountAmount: 0,
    taxAmount: 0,
    taxRatePercent: 0,
    totalAmount: 1000,
    couponId: null,
    couponCode: null,
    billingName: "Guest",
    billingEmail: "buyer@vis.test",
    billingCountry: "KW",
    billingAddress: "",
    items: [
      {
        id: "item-1",
        productId: "atpl",
        productName: "ATPL Complete Package",
        courseId: null,
        instructorId: null,
        pricingModel: "one_time",
        unitAmount: 1000,
        quantity: 1,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: 1000,
      },
    ],
    paymentId: `${id}-pay`,
    invoiceId: null,
    idempotencyKey: id,
    failureReason: null,
    paidAt: now,
    cancelledAt: null,
    expiresAt: null,
    metadata: {},
    createdAt: now,
    updatedAt: now,
    ...extra,
  };
}

function payment(orderId: string): PaymentRecord {
  const now = new Date().toISOString();
  return {
    id: `${orderId}-pay`,
    orderId,
    provider: "mock",
    providerPaymentId: `${orderId}-prov`,
    status: "succeeded",
    methodBrand: "card",
    paymentMethodSummary: "Visa",
    amount: 1000,
    currency: "KWD",
    clientSecret: null,
    checkoutUrl: null,
    stripeCustomerId: null,
    checkoutSessionId: null,
    paymentIntentId: null,
    stripeInvoiceId: null,
    receiptUrl: null,
    stripeFeeMinor: null,
    netAmountMinor: null,
    country: "KW",
    billingAddressSnapshot: null,
    webhookVerified: true,
    failureCode: null,
    failureMessage: null,
    rawProviderPayload: {},
    studentId: "guest-vis",
    courseId: null,
    stripeEventId: null,
    invoiceNumber: null,
    createdAt: now,
    updatedAt: now,
  };
}

function invoice(orderId: string): Invoice {
  const now = new Date().toISOString();
  return {
    id: `${orderId}-inv`,
    invoiceNumber: `INV-${orderId}`,
    orderId,
    paymentId: `${orderId}-pay`,
    studentId: "guest-vis",
    studentName: "Guest",
    studentEmail: "buyer@vis.test",
    status: "paid",
    currency: "KWD",
    subtotalAmount: 1000,
    discountAmount: 0,
    taxAmount: 0,
    totalAmount: 1000,
    paymentMethodSummary: "Visa",
    items: [],
    issuedAt: now,
    paidAt: now,
    pdfReady: true,
    emailedAt: null,
    metadata: { paymentId: `${orderId}-pay` },
    createdAt: now,
    updatedAt: now,
  };
}

describe("student invoice visibility", () => {
  afterEach(() => {
    replaceAllOrders(listAllOrders().filter((row) => !row.id.startsWith(PREFIX)));
    replaceAllInvoices(listAllInvoices().filter((row) => !row.orderId.startsWith(PREFIX)));
    replaceAllPayments(listAllPayments().filter((row) => !row.orderId.startsWith(PREFIX)));
  });

  it("shows a guest-tagged invoice after the order belongs to the live student", async () => {
    const id = `${PREFIX}-rebind`;
    upsertOrder(order(id, { studentId: "live-student", invoiceId: `${id}-inv` }));
    upsertPayment(payment(id));
    upsertInvoice(invoice(id));

    const rows = await listInvoicesVisibleToStudent({
      id: "live-student",
      email: "buyer@vis.test",
      fullName: "Abdulaziz",
    });

    expect(rows.some((row) => row.id === `${id}-inv`)).toBe(true);
    expect(getInvoiceById(`${id}-inv`)?.studentId).toBe("live-student");
  });

  it("issues a missing invoice for a paid order without emailing again", async () => {
    const id = `${PREFIX}-missing`;
    upsertOrder(order(id, { studentId: "live-student" }));
    upsertPayment(payment(id));

    const rows = await listInvoicesVisibleToStudent({
      id: "live-student",
      email: "buyer@vis.test",
      fullName: "Abdulaziz",
    });

    const issued = rows.find((row) => row.orderId === id);
    expect(issued?.studentId).toBe("live-student");
    expect(issued?.items[0]?.description).toMatch(/ATPL Complete Package/);
  });
});
