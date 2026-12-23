/**
 * Invoice generation and printable HTML (print-to-PDF).
 */

import { generateId } from "@/lib/security/crypto";
import { ACTIVITY_ACTIONS } from "@/constants/activity-actions";
import { logActivity } from "@/services/auth/activity-log";
import { formatMinor } from "@/services/payments/money";
import { dispatchEmailEvent } from "@/services/email/automation-service";
import { notifyPayment } from "@/services/payments/notify";
import {
  countInvoices,
  getInvoiceById,
  getInvoiceByPaymentId,
  getOrderById,
  listAllInvoices,
  listInvoicesForStudent,
  listOrdersForEmail,
  listOrdersForStudent,
  listPaymentsForOrder,
  upsertInvoice,
} from "@/lib/data/lms-payment-ledger-store";
import { writePaymentsDb } from "@/services/payments/store";
import type { Invoice, Order, PaymentRecord } from "@/types/payments";
import { getPublicBrandConfig } from "@/services/settings/settings-service";

function nowIso() {
  return new Date().toISOString();
}

function nextInvoiceNumber(): string {
  const y = new Date().getFullYear();
  const n = countInvoices() + 1;
  return `INV-${y}-${String(n).padStart(5, "0")}`;
}

export function getInvoice(id: string): Invoice | null {
  return getInvoiceById(id);
}

export function listInvoices(filters?: { studentId?: string }) {
  const rows = filters?.studentId ? listInvoicesForStudent(filters.studentId) : listAllInvoices();
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function invoicesLinkedToOrder(orderId: string, invoiceId?: string | null): Invoice[] {
  const found = new Map<string, Invoice>();
  if (invoiceId) {
    const linked = getInvoiceById(invoiceId);
    if (linked) found.set(linked.id, linked);
  }
  for (const payment of listPaymentsForOrder(orderId)) {
    const linked = getInvoiceByPaymentId(payment.id);
    if (linked) found.set(linked.id, linked);
  }
  return [...found.values()];
}

/** Move invoices onto the live student after a guest/purchase-first order is rebound. */
export function rebindInvoicesToStudent(
  orderId: string,
  live: { studentId: string; email?: string | null; name?: string | null },
): number {
  if (!orderId || !live.studentId) return 0;
  let moved = 0;
  for (const invoice of invoicesLinkedToOrder(orderId, getOrderById(orderId)?.invoiceId)) {
    if (invoice.studentId === live.studentId) continue;
    const next: Invoice = {
      ...invoice,
      studentId: live.studentId,
      studentEmail: live.email?.trim() || invoice.studentEmail,
      studentName: live.name?.trim() || invoice.studentName,
      updatedAt: nowIso(),
    };
    upsertInvoice(next);
    moved += 1;
  }
  return moved;
}

/**
 * Invoices the signed-in student should see: own rows, rows on their orders
 * (even if still tagged to a guest id), and a silent invoice for a paid order
 * that never received one.
 */
export async function listInvoicesVisibleToStudent(user: {
  id: string;
  email: string;
  fullName?: string | null;
}): Promise<Invoice[]> {
  const orders = new Map<string, Order>();
  for (const order of [...listOrdersForStudent(user.id), ...listOrdersForEmail(user.email)]) {
    orders.set(order.id, order);
  }

  const visible = new Map<string, Invoice>();
  for (const invoice of listInvoicesForStudent(user.id)) visible.set(invoice.id, invoice);

  for (const order of orders.values()) {
    for (const invoice of invoicesLinkedToOrder(order.id, order.invoiceId)) {
      if (invoice.studentId !== user.id) {
        const rebound = {
          ...invoice,
          studentId: user.id,
          studentEmail: user.email || invoice.studentEmail,
          studentName: user.fullName?.trim() || invoice.studentName,
          updatedAt: nowIso(),
        };
        upsertInvoice(rebound);
        visible.set(rebound.id, rebound);
      } else {
        visible.set(invoice.id, invoice);
      }
    }

    const covered = [...visible.values()].some((invoice) => invoice.orderId === order.id);
    if (covered || order.status !== "paid") continue;
    const payment = listPaymentsForOrder(order.id).find((row) => row.status === "succeeded");
    if (!payment) continue;
    const issued = await issueInvoiceForPayment(
      {
        ...order,
        studentId: user.id,
        studentEmail: user.email || order.studentEmail,
        studentName: user.fullName?.trim() || order.studentName,
      },
      payment,
      { notify: false },
    );
    visible.set(issued.id, issued);
  }

  return [...visible.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function findInvoiceForPayment(paymentId: string): Invoice | null {
  return getInvoiceByPaymentId(paymentId);
}

export async function issueInvoiceForPayment(
  order: Order,
  payment: PaymentRecord,
  options?: { installmentSequence?: number; installmentCount?: number; notify?: boolean },
): Promise<Invoice> {
  const existing = findInvoiceForPayment(payment.id);
  if (existing) return existing;

  const stamp = nowIso();
  const amount = payment.amount > 0 ? payment.amount : order.totalAmount;
  const productName = order.items[0]?.productName ?? "AviatorPass";
  const installmentSequence =
    options?.installmentSequence ??
    (typeof payment.rawProviderPayload?.installmentSequence === "number"
      ? payment.rawProviderPayload.installmentSequence
      : undefined);
  const installmentCount =
    options?.installmentCount ??
    (typeof payment.rawProviderPayload?.installmentCount === "number"
      ? payment.rawProviderPayload.installmentCount
      : undefined);
  const description =
    installmentSequence && installmentCount
      ? `${productName}. Installment ${installmentSequence} of ${installmentCount}`
      : productName;

  const invoice: Invoice = {
    id: generateId(),
    invoiceNumber: nextInvoiceNumber(),
    orderId: order.id,
    paymentId: payment.id,
    studentId: order.studentId,
    studentName: order.studentName,
    studentEmail: order.studentEmail,
    status: "paid",
    currency: payment.currency || order.currency,
    subtotalAmount: amount,
    discountAmount: 0,
    taxAmount: 0,
    totalAmount: amount,
    paymentMethodSummary: payment.paymentMethodSummary,
    items: [
      {
        id: generateId(),
        description,
        quantity: 1,
        unitAmount: amount,
        totalAmount: amount,
      },
    ],
    issuedAt: stamp,
    paidAt: stamp,
    pdfReady: true,
    emailedAt: stamp,
    metadata: {
      paymentId: payment.id,
      ...(installmentSequence ? { installmentSequence } : {}),
      ...(installmentCount ? { installmentCount } : {}),
    },
    createdAt: stamp,
    updatedAt: stamp,
  };

  writePaymentsDb((db) => {
    db.invoices.unshift(invoice);
    const o = db.orders.find((x) => x.id === order.id);
    if (o) o.invoiceId = invoice.id;
    const p = db.payments.find((x) => x.id === payment.id);
    if (p) p.invoiceNumber = invoice.invoiceNumber;
    db.transactionLogs.unshift({
      id: generateId(),
      kind: "invoice",
      referenceId: invoice.id,
      actorId: null,
      studentId: order.studentId,
      instructorId: null,
      amount: invoice.totalAmount,
      currency: invoice.currency,
      description: `Invoice ${invoice.invoiceNumber} issued`,
      metadata: { orderId: order.id, paymentId: payment.id },
      createdAt: stamp,
    });
  });

  const amountLabel = formatMinor(invoice.totalAmount, invoice.currency);
  if (options?.notify === false) return invoice;

  await notifyPayment(order.studentId, {
    title: "Invoice generated",
    body: `${invoice.invoiceNumber} for ${amountLabel} is ready.`,
    type: "invoice.generated",
    data: { invoiceId: invoice.id, orderId: order.id, paymentId: payment.id },
    amountLabel,
    reference: invoice.invoiceNumber,
    email: false,
  });

  await dispatchEmailEvent({
    event: "invoice",
    userIds: [order.studentId],
    data: {
      reference: invoice.invoiceNumber,
      amountLabel,
      detail: `Order ${order.orderNumber}, thank you for your payment.`,
    },
    actorId: order.studentId,
    meta: { invoiceId: invoice.id, orderId: order.id, paymentId: payment.id },
  });

  await dispatchEmailEvent({
    event: "receipt",
    userIds: [order.studentId],
    data: {
      reference: order.orderNumber,
      amountLabel,
      detail: `Paid via ${payment.paymentMethodSummary}. Invoice ${invoice.invoiceNumber}.`,
    },
    actorId: order.studentId,
    meta: { invoiceId: invoice.id, orderId: order.id, paymentId: payment.id },
  });

  await logActivity({
    actorId: order.studentId,
    action: ACTIVITY_ACTIONS.INVOICE_ISSUED,
    entityType: "invoice",
    entityId: invoice.id,
  });

  return invoice;
}

export async function issueInvoiceForOrder(order: Order, payment: PaymentRecord): Promise<Invoice> {
  return issueInvoiceForPayment(order, payment);
}

export function renderInvoiceHtml(invoiceId: string): string {
  const invoice = getInvoice(invoiceId);
  if (!invoice) return "<p>Invoice not found</p>";
  const brand = getPublicBrandConfig();
  const rows = invoice.items
    .map(
      (i) =>
        `<tr><td>${i.description}</td><td>${i.quantity}</td><td>${formatMinor(i.unitAmount, invoice.currency)}</td><td>${formatMinor(i.totalAmount, invoice.currency)}</td></tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>${invoice.invoiceNumber}</title>
<style>
  body{font-family:IBM Plex Sans,system-ui,sans-serif;color:#0B1A24;margin:40px}
  h1{font-family:Exo 2,Arial,sans-serif;color:#143048}
  table{width:100%;border-collapse:collapse;margin-top:24px}
  th,td{border-bottom:1px solid #e5e7eb;padding:10px;text-align:left}
  .muted{color:#64748b;font-size:14px}
  .totals{margin-top:24px;max-width:320px;margin-left:auto}
  .totals div{display:flex;justify-content:space-between;margin:6px 0}
</style></head><body>
  <img src="${brand.logoUrl}" alt="logo" height="48"/>
  <h1>Invoice ${invoice.invoiceNumber}</h1>
  <p class="muted">${brand.platformName} · Issued ${invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleString() : ""}</p>
  <p><strong>Bill to:</strong> ${invoice.studentName}<br/>${invoice.studentEmail}</p>
  <table><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <div class="totals">
    <div><span>Subtotal</span><span>${formatMinor(invoice.subtotalAmount, invoice.currency)}</span></div>
    <div><span>Discount</span><span>-${formatMinor(invoice.discountAmount, invoice.currency)}</span></div>
    <div><span>Tax</span><span>${formatMinor(invoice.taxAmount, invoice.currency)}</span></div>
    <div><strong>Total</strong><strong>${formatMinor(invoice.totalAmount, invoice.currency)}</strong></div>
    <div class="muted">Paid via ${invoice.paymentMethodSummary}</div>
  </div>
  <p class="muted" style="margin-top:32px">Student support: <a href="mailto:${brand.supportEmail}">${brand.supportEmail}</a></p>
  <script>window.onload=()=>setTimeout(()=>window.print(),200)</script>
</body></html>`;
}
