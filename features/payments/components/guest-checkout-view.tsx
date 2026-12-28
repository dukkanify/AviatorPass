"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Smartphone } from "lucide-react";
import Link from "@/components/ui/app-link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ATPL_COMPLETE_PACKAGE_NAME,
  ATPL_PACKAGE_LECTURE_TIME_OPTIONS,
  ATPL_PACKAGE_MIN_NOTICE_HOURS,
  ATPL_PACKAGE_TKI_NOTICE,
  atplPackageJoiningTermsForSku,
  atplPackageScheduleIssue,
  earliestAtplPackageDateTime,
  formatAtplPackageScheduleLabel,
  formatLocalDateInput,
} from "@/constants/atpl-complete-package";
import {
  applyCountryDialCode,
  countryOptionLabel,
  dialCodeForCountry,
  listCountries,
} from "@/constants/countries";
import { routes } from "@/constants/routes";
import { authFetch } from "@/features/auth/services/auth-api";
import {
  readCheckoutCountryCookie,
  writeCheckoutCountryCookie,
} from "@/services/payments/currency-detection";
import {
  ATPL_SALES_CLOSED_BODY,
  ATPL_SALES_CLOSED_SOON,
  ATPL_SALES_CLOSED_TITLE,
} from "@/lib/marketing/atpl-sales-closed-copy";
import type { CatalogProduct, PaymentMethodBrand } from "@/types/payments";

type Quote = {
  product: CatalogProduct;
  currency: string;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  totalLabel: string;
  processor: string;
  supportEmail: string;
  loginUrl: string;
  courseAccessUrl: string;
  methods: Array<{
    id: PaymentMethodBrand;
    label: string;
    available: boolean;
    processor: string;
  }>;
  countries: Array<{ code: string; name: string; dialCode: string }>;
  detectedCountry?: string | null;
  detectedCurrency?: string;
};

type PayResult = {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    totalLabel: string;
    productName: string;
    billingEmail: string;
    failureReason: string | null;
  };
  checkoutUrl: string | null;
  redirectTo?: string | null;
  accountCreated: boolean;
  attachedToExisting: boolean;
  emailSent: boolean;
  courseAssigned: boolean;
  temporaryPassword: string | null;
  loginUrl: string;
  courseAccessUrl: string;
};

function methodIcon(id: PaymentMethodBrand) {
  if (id === "google_pay" || id === "mada") return Smartphone;
  return CreditCard;
}

function methodLabel(method: { id: PaymentMethodBrand; label: string }) {
  if (method.id === "card") return "Stripe";
  return method.label;
}

function checkoutCountries(quote: Quote | null) {
  if (quote?.countries?.length) return quote.countries;
  return listCountries().map((country) => ({
    code: country.code,
    name: country.name,
    dialCode: country.dialCode,
  }));
}

type CheckoutCountry = { code: string; name: string; dialCode?: string | null };

function dialForCountry(countries: CheckoutCountry[], countryCode: string) {
  return (
    countries.find((country) => country.code === countryCode)?.dialCode ||
    dialCodeForCountry(countryCode) ||
    ""
  );
}

function withCountryDial(
  form: { phone: string; country: string },
  nextCountry: string,
  countries: CheckoutCountry[],
) {
  const nextDial = dialForCountry(countries, nextCountry);
  const previousDial = dialForCountry(countries, form.country);
  return {
    country: nextCountry,
    phone: nextDial ? applyCountryDialCode(form.phone, nextDial, previousDial) : form.phone,
  };
}

function GuestCheckoutView() {
  const search = useSearchParams();
  const [quote, setQuote] = React.useState<Quote | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = React.useState(true);
  const [pending, setPending] = React.useState(false);
  const [result, setResult] = React.useState<PayResult | null>(null);
  const [form, setForm] = React.useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    country: search.get("country")?.toUpperCase() || readCheckoutCountryCookie() || "",
    billingAddress: "",
    studyStartDate: "",
    firstLectureTime: "",
    methodBrand: "card" as PaymentMethodBrand,
    acceptJoiningTerms: false,
  });
  const [scheduleError, setScheduleError] = React.useState<string | null>(null);
  const [termsError, setTermsError] = React.useState<string | null>(null);
  const minStudyDate = formatLocalDateInput(earliestAtplPackageDateTime());
  const productSku =
    typeof quote?.product.metadata?.sku === "string" ? quote.product.metadata.sku : null;
  const joiningTerms = atplPackageJoiningTermsForSku(productSku);

  const productId = search.get("productId") ?? "";
  const canceled = search.get("canceled") === "1";

  const load = React.useCallback(async () => {
    setLoadingQuote(true);
    const params = new URLSearchParams();
    if (productId) params.set("productId", productId);
    if (form.country) params.set("country", form.country);
    try {
      const res = await fetch(`/api/public/checkout?${params.toString()}`, {
        credentials: "include",
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: Quote;
        error?: string | null;
      } | null;
      if (!json?.success || !json.data) {
        setLoadError(json?.error ?? "Checkout is unavailable");
        return;
      }
      setQuote(json.data);
      setLoadError(null);
      const data = json.data;
      const visible = data.methods.filter((m) => m.available);
      const firstAvailable = visible[0]?.id ?? "card";
      const countries = checkoutCountries(data);
      setForm((prev) => {
        const nextCountry = prev.country || data.detectedCountry || "KW";
        const dialled = withCountryDial(prev, nextCountry, countries);
        return {
          ...prev,
          ...dialled,
          methodBrand: visible.some((m) => m.id === prev.methodBrand)
            ? prev.methodBrand
            : firstAvailable,
        };
      });
    } catch {
      setLoadError("Checkout is unavailable");
    } finally {
      setLoadingQuote(false);
    }
  }, [productId, form.country]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function onPay(e: React.FormEvent) {
    e.preventDefault();
    if (!quote) return;
    const scheduleIssue = atplPackageScheduleIssue(form.studyStartDate, form.firstLectureTime);
    if (scheduleIssue) {
      setScheduleError(scheduleIssue);
      toast.error(scheduleIssue);
      return;
    }
    if (!form.acceptJoiningTerms) {
      const message = "Confirm the joining terms before paying.";
      setTermsError(message);
      toast.error(message);
      return;
    }
    setScheduleError(null);
    setTermsError(null);
    setPending(true);
    try {
      const paid = await authFetch<PayResult>("/api/public/checkout", {
        method: "POST",
        body: JSON.stringify({
          productId: quote.product.id,
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          phone: form.phone,
          country: form.country,
          billingName: `${form.firstName} ${form.lastName}`.trim(),
          billingAddress: form.billingAddress,
          studyStartDate: form.studyStartDate,
          firstLectureTime: form.firstLectureTime,
          methodBrand: form.methodBrand,
          paymentToken: "tok_4242",
          acceptJoiningTerms: true,
        }),
      });
      if (!paid.success || !paid.data) {
        toast.error(
          paid.error ?? "Payment could not be processed. You can retry, no account was created.",
        );
        return;
      }
      if (paid.data.checkoutUrl) {
        window.location.href = paid.data.checkoutUrl;
        return;
      }
      if (paid.data.order.status === "paid") {
        const orderId = paid.data.order.id;
        const redirectTo =
          typeof paid.data.redirectTo === "string" && paid.data.redirectTo.startsWith("/")
            ? paid.data.redirectTo
            : `/welcome?orderId=${encodeURIComponent(orderId)}`;
        window.location.assign(redirectTo);
        return;
      }
      setResult(paid.data);
      toast.success("Payment Successful");
    } finally {
      setPending(false);
    }
  }

  if (result && result.order.status === "paid") {
    return (
      <div className="mx-auto max-w-xl space-y-6 py-10 text-center">
        <CheckCircle2 className="mx-auto size-12 text-accent" aria-hidden />
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            Enrolment complete
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Payment Successful
          </h1>
          <p className="mt-3 text-muted-foreground">
            Your payment has been successfully received and your enrollment is confirmed.
          </p>
          <p className="mt-3 text-muted-foreground">{ATPL_PACKAGE_TKI_NOTICE}</p>
          <p className="mt-3 font-medium text-foreground">Welcome to Aviator Pass.</p>
        </div>
        {result.temporaryPassword ? (
          <div className="rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-left text-sm">
            <p className="font-medium">Temporary password (shown once)</p>
            <p className="mt-1 select-all font-mono text-base tracking-wide">
              {result.temporaryPassword}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => {
                void navigator.clipboard.writeText(result.temporaryPassword!);
                toast.success("Password copied");
              }}
            >
              Copy password
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              Sign in with this password (not OTP), then choose a new one. We will never email it
              again.
            </p>
          </div>
        ) : null}
        <div className="flex w-full flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          <Button variant="accent" className="w-full sm:w-auto" asChild>
            <Link href={routes.login}>Sign in</Link>
          </Button>
          <Button variant="outline" className="w-full sm:w-auto" asChild>
            <Link href={routes.home}>Back to home</Link>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Order {result.order.orderNumber}</p>
      </div>
    );
  }

  return (
    <div className="container-app py-10 lg:py-14">
      <div className="mx-auto mb-8 max-w-2xl text-center lg:text-left">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
          Secure checkout
        </p>
        <h1
          className={
            loadError && /not available for purchase/i.test(loadError)
              ? "mt-2 font-display text-3xl font-bold tracking-tight text-red-700 sm:text-4xl"
              : "mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl"
          }
        >
          {loadError && /not available for purchase/i.test(loadError)
            ? ATPL_SALES_CLOSED_TITLE
            : "Enrol in Aviator Pass"}
        </h1>
        {loadError ? null : (
          <p className="mt-3 max-w-xl text-muted-foreground">
            Choose your study start date and a suitable time for the first lecture, then pay. We
            create your student account the moment payment succeeds.
          </p>
        )}
        {canceled ? (
          <p className="mt-3 text-sm text-destructive">
            Checkout was cancelled. You can try again.
          </p>
        ) : null}
        {loadError ? (
          /not available for purchase/i.test(loadError) ? (
            <div
              role="status"
              className="mt-5 rounded-2xl border-2 border-red-300 bg-[#b91c1c] px-4 py-4 text-left text-white shadow-[0_12px_32px_-16px_rgba(185,28,28,0.85)] sm:px-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-100">
                {ATPL_SALES_CLOSED_SOON}
              </p>
              <p className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                {ATPL_SALES_CLOSED_TITLE}
              </p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-white">
                {ATPL_SALES_CLOSED_BODY}
              </p>
              <Link
                href={routes.atpl}
                className="mt-3 inline-block text-sm font-bold text-white underline underline-offset-4"
              >
                Back to the ATPL Course
              </Link>
            </div>
          ) : (
            <p className="mt-3 text-sm text-destructive">{loadError}</p>
          )
        ) : null}
      </div>

      {loadingQuote && !loadError ? (
        <p className="text-sm text-muted-foreground">Loading checkout…</p>
      ) : null}
      {!loadingQuote && !loadError ? (
        <form
          onSubmit={(e) => void onPay(e)}
          className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]"
        >
          <div className="min-w-0 space-y-6 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Lock className="size-4 text-accent" />
              Customer details
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">First name</Label>
                <Input
                  id="firstName"
                  autoComplete="given-name"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last name</Label>
                <Input
                  id="lastName"
                  autoComplete="family-name"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Mobile number</Label>
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder={`${dialForCountry(checkoutCountries(quote), form.country) || "+965"}xxxxxxxx`}
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="country">Country</Label>
                <select
                  id="country"
                  className="h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-base sm:h-10 sm:text-sm"
                  value={form.country}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    writeCheckoutCountryCookie(nextCountry);
                    setForm((f) => ({
                      ...f,
                      ...withCountryDial(f, nextCountry, checkoutCountries(quote)),
                    }));
                  }}
                >
                  {checkoutCountries(quote).map((c) => (
                    <option key={c.code} value={c.code}>
                      {countryOptionLabel({
                        name: c.name,
                        dialCode: c.dialCode || dialCodeForCountry(c.code),
                      })}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Prices, currency, and instalment options follow the selected country.
                </p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="billingAddress">Billing address</Label>
                <Input
                  id="billingAddress"
                  autoComplete="street-address"
                  value={form.billingAddress}
                  onChange={(e) => setForm((f) => ({ ...f, billingAddress: e.target.value }))}
                  placeholder="Street, city"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-accent/25 bg-accent/5 p-4">
              <p className="text-sm font-medium">Study start and first lecture</p>
              <p className="text-sm text-muted-foreground">
                Choose when you want to begin. The first lecture must be at least{" "}
                {ATPL_PACKAGE_MIN_NOTICE_HOURS} hours from now.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="studyStartDate">Study start date</Label>
                  <Input
                    id="studyStartDate"
                    type="date"
                    min={minStudyDate}
                    value={form.studyStartDate}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, studyStartDate: e.target.value }));
                      setScheduleError(null);
                    }}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="firstLectureTime">Time for the first lecture (UTC)</Label>
                  <Input
                    id="firstLectureTime"
                    type="time"
                    value={form.firstLectureTime}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, firstLectureTime: e.target.value }));
                      setScheduleError(null);
                    }}
                    required
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {ATPL_PACKAGE_LECTURE_TIME_OPTIONS.map((time) => (
                  <button
                    key={time}
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, firstLectureTime: time }));
                      setScheduleError(null);
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      form.firstLectureTime === time
                        ? "border-accent bg-accent/15 text-foreground"
                        : "border-border text-muted-foreground hover:border-accent/60"
                    }`}
                  >
                    {time}
                  </button>
                ))}
              </div>
              {scheduleError ? <p className="text-sm text-destructive">{scheduleError}</p> : null}
              <p className="text-sm leading-relaxed text-foreground/80">
                {ATPL_PACKAGE_TKI_NOTICE}
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium">Payment method</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(quote?.methods ?? [])
                  .filter((method) => method.available)
                  .map((method) => {
                    const Icon = methodIcon(method.id);
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, methodBrand: method.id }))}
                        className={`flex min-h-11 items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                          form.methodBrand === method.id
                            ? "border-accent bg-accent/10"
                            : "border-border hover:border-accent/60"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {method.id === "apple_pay" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src="/partners/apple-logo.svg" alt="" className="h-5 w-auto" />
                          ) : method.id === "tamara" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src="/partners/tamara-logo.svg" alt="" className="h-5 w-auto" />
                          ) : method.id === "taly" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src="/partners/taly-logo.svg" alt="" className="h-5 w-auto" />
                          ) : (
                            <Icon className="size-4" />
                          )}
                          {methodLabel(method)}
                        </span>
                      </button>
                    );
                  })}
              </div>
              <p className="text-xs text-muted-foreground">
                Stripe is available in every country. Tamara appears for the United Arab Emirates
                and Saudi Arabia. Taly appears for Kuwait. Unsupported gateways are hidden.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4 sm:p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                  Before You Enrol
                </p>
                <h2 className="mt-2 font-display text-lg font-semibold text-foreground">
                  Terms for joining this package
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {quote
                    ? `Read these terms for ${quote.product.name} before you pay.`
                    : "Loading the joining terms for your selected package…"}
                </p>
              </div>
              {quote ? (
                <>
                  <ol className="atpl-joining-terms">
                    {joiningTerms.map((term, index) => (
                      <li key={term}>
                        <span className="atpl-joining-term-index">{index + 1}</span>
                        <p>{term}</p>
                      </li>
                    ))}
                  </ol>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0 accent-[hsl(var(--accent))]"
                      checked={form.acceptJoiningTerms}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, acceptJoiningTerms: e.target.checked }));
                        if (e.target.checked) setTermsError(null);
                      }}
                      aria-invalid={Boolean(termsError)}
                    />
                    <span>
                      I have read and agree to the joining terms for this package before paying.
                    </span>
                  </label>
                  {termsError ? <p className="text-sm text-destructive">{termsError}</p> : null}
                </>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="accent"
              className="h-12 w-full"
              disabled={pending || !quote || loadingQuote}
            >
              {loadingQuote
                ? "Loading checkout…"
                : pending
                  ? "Processing…"
                  : form.methodBrand === "tamara"
                    ? "Continue to Tamara"
                    : form.methodBrand === "taly"
                      ? "Continue to Taly"
                      : `Pay ${quote?.totalLabel ?? ""} securely`}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Want a free account without buying?{" "}
              <Link href={routes.register} className="text-primary hover:underline">
                Register with OTP
              </Link>
            </p>
          </div>

          <aside className="h-fit min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
            <p className="text-sm font-semibold">Order summary</p>
            <div>
              <p className="font-display text-lg">
                {quote?.product.name ?? ATPL_COMPLETE_PACKAGE_NAME}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {quote?.product.description ??
                  "Airline Transport Pilot License theory package, 13 subjects."}
              </p>
            </div>
            <dl className="space-y-2 text-sm">
              {form.studyStartDate && form.firstLectureTime ? (
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <dt>Requested first lecture</dt>
                  <dd className="text-right">
                    {formatAtplPackageScheduleLabel(form.studyStartDate, form.firstLectureTime)}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between text-muted-foreground">
                <dt>Country</dt>
                <dd>
                  {(quote?.countries ?? []).find((c) => c.code === form.country)?.name ??
                    form.country ??
                    "-"}
                </dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>Currency</dt>
                <dd>{quote?.currency ?? quote?.detectedCurrency ?? "-"}</dd>
              </div>
              <div className="flex justify-between font-medium">
                <dt>Total due today</dt>
                <dd className="font-display text-xl">{quote?.totalLabel ?? "-"}</dd>
              </div>
            </dl>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <ShieldCheck className="mt-0.5 size-4 text-accent" />
                Instant access after payment, no OTP before checkout
              </li>
              <li className="flex gap-2">
                <Lock className="mt-0.5 size-4 text-accent" />
                Card data never stored on AviatorPass (PCI-aware tokens)
              </li>
            </ul>
            {quote?.supportEmail ? (
              <p className="break-email text-xs text-muted-foreground">
                Support: {quote.supportEmail}
              </p>
            ) : null}
          </aside>
        </form>
      ) : null}
    </div>
  );
}

export { GuestCheckoutView };
