import { describe, expect, it } from "vitest";

import { isCronAuthorized } from "@/lib/ops/cron-auth";

function requestWith(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/cron/email-queue", { headers });
}

describe("cron authorization", () => {
  it("accepts the shared cron secret", () => {
    expect(
      isCronAuthorized(requestWith({ authorization: "Bearer cron-secret" }), {
        CRON_SECRET: "cron-secret",
      }),
    ).toBe(true);
  });

  it("rejects a missing or wrong secret", () => {
    expect(isCronAuthorized(requestWith({}), { CRON_SECRET: "cron-secret" })).toBe(false);
    expect(
      isCronAuthorized(requestWith({ authorization: "Bearer other" }), {
        CRON_SECRET: "cron-secret",
      }),
    ).toBe(false);
  });

  it("accepts the Vercel cron header only on Vercel", () => {
    expect(
      isCronAuthorized(requestWith({ "x-vercel-cron": "1" }), {
        VERCEL: "1",
        VERCEL_ENV: "production",
      }),
    ).toBe(true);
  });

  it("rejects a client-supplied Vercel cron header on a Node host", () => {
    expect(
      isCronAuthorized(requestWith({ "x-vercel-cron": "1" }), {
        CRON_SECRET: "cron-secret",
        NEXT_PUBLIC_APP_ENV: "production",
      }),
    ).toBe(false);
  });
});
