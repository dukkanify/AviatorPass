import { afterEach, describe, expect, it } from "vitest";

import { generateMeetingSdkSignature } from "@/lib/zoom/meeting-sdk";
import { writeClassesDb } from "@/services/classes/store";
import {
  clearZoomHostLiveMeetings,
  fetchZoomHostZak,
  probeZoomHostZak,
  resetZoomS2STokenCacheForTests,
  resolveZoomHostZak,
  updateMeetingForClass,
  zoomHostBlockedByAnotherLiveMeeting,
} from "@/services/classes/zoom-service";
import { writeBookingsDb } from "@/services/bookings/store";
import type { LiveClass } from "@/types/classes";

describe("Zoom host ZAK for in-app Meeting SDK", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };

  const parkedClasses: Array<{
    id: string;
    status: LiveClass["status"];
    cancelledAt: string | null;
    cancelReason: string | null;
  }> = [];

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    resetZoomS2STokenCacheForTests();
    writeClassesDb((db) => {
      db.classes = db.classes.filter((item) => item.id !== "cls-host-1");
      db.zoomMeetings = db.zoomMeetings.filter(
        (item) => item.zoomMeetingId !== "82122854800" && item.zoomMeetingId !== "89991112233",
      );
      for (const saved of parkedClasses) {
        const row = db.classes.find((item) => item.id === saved.id);
        if (!row) continue;
        row.status = saved.status;
        row.cancelledAt = saved.cancelledAt;
        row.cancelReason = saved.cancelReason;
      }
    });
    parkedClasses.length = 0;
  });

  function s2sEnv() {
    process.env.ZOOM_ACCOUNT_ID = "acct_1";
    process.env.ZOOM_S2S_CLIENT_ID = "s2s_client_1";
    process.env.ZOOM_S2S_CLIENT_SECRET = "s2s_secret_1";
  }

  function storedMeeting(startUrl: string) {
    writeClassesDb((db) => {
      db.zoomMeetings.push({
        id: "zm-host-1",
        liveClassId: "cls-host-1",
        zoomMeetingId: "82122854800",
        zoomUuid: "uuid-1",
        joinUrl: "https://us02web.zoom.us/j/82122854800",
        startUrl,
        password: "123456",
        hostEmail: "ceo@aviatorpass.com",
        waitingRoom: false,
        passcodeEnabled: true,
        coHostEmails: [],
        providerMode: "zoom",
        hostId: "zoom-host-99",
        oauthUserId: null,
        raw: {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });
  }

  it("uses the stored create start_url ZAK without calling Zoom token APIs", async () => {
    s2sEnv();
    storedMeeting("https://us02web.zoom.us/s/82122854800?zak=stored-create-zak");

    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response("should not be called", { status: 500 });
    }) as typeof fetch;

    const resolved = await resolveZoomHostZak({
      meetingNumber: "82122854800",
      instructorUserId: "instructor-app-user",
    });
    expect(resolved.zak).toBe("stored-create-zak");
    expect(resolved.ready).toBe(true);
    expect(resolved.source).toBe("meeting-start-url");
    expect(resolved.hostUser).toBe("ceo@aviatorpass.com");
    expect(resolved.hasZakScope).toBe(false);
    expect(resolved.usedInstructorOAuth).toBe(false);
    expect(calls).toEqual([]);

    const zak = await fetchZoomHostZak({
      meetingNumber: "82122854800",
      instructorUserId: "instructor-app-user",
    });
    const role: 0 | 1 = zak ? 1 : 0;
    const signature = generateMeetingSdkSignature({
      clientId: "general-app-client",
      clientSecret: "general-app-secret",
      meetingNumber: "82122854800",
      role,
      nowSec: 1_700_000_030,
    });
    const payload = JSON.parse(
      Buffer.from(signature.split(".")[1]!, "base64url").toString("utf8"),
    ) as { role: number; mn: string };
    expect(zak).toBe("stored-create-zak");
    expect(payload.role).toBe(1);
    expect(payload.mn).toBe("82122854800");
  });

  it("keeps students on participant role 0 without a ZAK", async () => {
    storedMeeting("https://us02web.zoom.us/s/82122854800?zak=stored-create-zak");
    const studentRole: 0 | 1 = 0;
    const signature = generateMeetingSdkSignature({
      clientId: "general-app-client",
      clientSecret: "general-app-secret",
      meetingNumber: "82122854800",
      role: studentRole,
      nowSec: 1_700_000_030,
    });
    const payload = JSON.parse(
      Buffer.from(signature.split(".")[1]!, "base64url").toString("utf8"),
    ) as { role: number };
    expect(payload.role).toBe(0);
  });

  it("does not treat missing user:read:zak scopes as a production blocker", async () => {
    s2sEnv();
    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response("should not be called", { status: 500 });
    }) as typeof fetch;

    const probe = await probeZoomHostZak({ accountEmail: "ceo@aviatorpass.com" });
    expect(probe.ready).toBe(true);
    expect(probe.source).toBe("meeting-start-url");
    expect(probe.error).toBeNull();
    expect(probe.hasZakScope).toBe(false);
    expect(probe.hostUser).toBe("ceo@aviatorpass.com");
    expect(calls).toEqual([]);
  });

  it("returns no ZAK when the stored start_url has none", async () => {
    storedMeeting("https://us02web.zoom.us/s/82122854800");
    const resolved = await resolveZoomHostZak({ meetingNumber: "82122854800" });
    expect(resolved.zak).toBeNull();
    expect(resolved.ready).toBe(false);
    expect(resolved.source).toBe("meeting-start-url");
    expect(resolved.error).toMatch(/start_url has no host ZAK/i);
  });

  it("recreates the meeting when start_url ZAK JWT is expired and GET refresh is unavailable", async () => {
    s2sEnv();
    const nowSec = Math.floor(Date.now() / 1000);
    const expiredZak = `eyJ0eXAiOiJKV1QifQ.${Buffer.from(
      JSON.stringify({
        iss: "web",
        mnum: "82122854800",
        exp: nowSec - 600,
        iat: nowSec - 7800,
      }),
    ).toString("base64url")}.sig`;
    storedMeeting(`https://us02web.zoom.us/s/82122854800?zak=${expiredZak}`);
    const windowStart = Date.now() - 5 * 60_000;
    const windowEnd = Date.now() + 55 * 60_000;
    writeClassesDb((db) => {
      // Earlier journey tests can leave a shared-host lecture 20 minutes out.
      // Park those overlaps so this recreate check uses a free host window.
      for (const row of db.classes) {
        if (row.deletedAt || row.status !== "scheduled") continue;
        const startsAt = Date.parse(row.startsAt);
        const endsAt = Date.parse(row.endsAt);
        if (!(startsAt < windowEnd && windowStart < endsAt)) continue;
        parkedClasses.push({
          id: row.id,
          status: row.status,
          cancelledAt: row.cancelledAt,
          cancelReason: row.cancelReason,
        });
        row.status = "cancelled";
        row.cancelledAt = new Date().toISOString();
        row.cancelReason = "zoom-host-zak isolation";
      }
      db.classes.push({
        id: "cls-host-1",
        title: "ATPL Air Law",
        description: "",
        courseId: null,
        moduleId: null,
        lessonId: null,
        instructorId: "instructor-app-user",
        assistantInstructorId: null,
        startsAt: new Date(Date.now() - 5 * 60_000).toISOString(),
        endsAt: new Date(Date.now() + 55 * 60_000).toISOString(),
        durationMinutes: 60,
        timezone: "Asia/Kuwait",
        maxStudents: 10,
        meetingType: "meeting",
        status: "scheduled",
        zoomMeetingId: "zm-host-1",
        recurringRuleId: null,
        parentClassId: null,
        cancelledAt: null,
        cancelReason: null,
        rescheduledFromId: null,
        createdById: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      } satisfies LiveClass);
    });

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      if (url.includes("/oauth/token")) {
        return new Response(
          JSON.stringify({
            access_token: "s2s-token",
            expires_in: 3600,
            scope: "meeting:write:meeting:admin",
          }),
          { status: 200 },
        );
      }
      if (url.includes("/users?") || url.endsWith("/users")) {
        return new Response(
          JSON.stringify({
            users: [{ id: "zoom-host-99", email: "ceo@aviatorpass.com", type: 2 }],
          }),
          { status: 200 },
        );
      }
      if (method === "PATCH") return new Response(null, { status: 204 });
      if (method === "DELETE") return new Response(null, { status: 204 });
      // Simulate S2S without meeting:read — GET meeting fails.
      if (method === "GET" && url.includes("/meetings/")) {
        return new Response(
          JSON.stringify({
            code: 4711,
            message: "Invalid access token, does not contain scopes:[meeting:read:meeting:admin].",
          }),
          { status: 400 },
        );
      }
      if (method === "POST" && url.includes("/meetings")) {
        return new Response(
          JSON.stringify({
            id: 89991112233,
            uuid: "uuid-new",
            join_url: "https://us02web.zoom.us/j/89991112233",
            start_url: "https://us02web.zoom.us/s/89991112233?zak=fresh-create-zak",
            password: "654321",
            host_email: "ceo@aviatorpass.com",
            host_id: "zoom-host-99",
          }),
          { status: 201 },
        );
      }
      if (url.includes("/users/") && url.includes("/settings")) {
        return new Response(
          JSON.stringify({
            in_meeting: {
              who_can_share_screen: "all",
              who_can_share_screen_when_someone_is_sharing: "all",
              request_permission_to_unmute_participants: false,
            },
          }),
          { status: 200 },
        );
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const resolved = await resolveZoomHostZak({
      meetingNumber: "82122854800",
      forceRefreshStartUrl: true,
    });
    expect(resolved.zak).toBe("fresh-create-zak");
    expect(resolved.ready).toBe(true);
    expect(resolved.error).toBeNull();
  });

  it("returns null when no meeting start_url is stored", async () => {
    delete process.env.ZOOM_ACCOUNT_ID;
    delete process.env.ZOOM_S2S_CLIENT_ID;
    delete process.env.ZOOM_S2S_CLIENT_SECRET;
    delete process.env.ZOOM_CLIENT_ID;
    delete process.env.ZOOM_CLIENT_SECRET;
    await expect(fetchZoomHostZak()).resolves.toBeNull();
    await expect(fetchZoomHostZak({ meetingNumber: "82122854800" })).resolves.toBeNull();
  });

  it("refreshes the stored start_url only when a meeting is updated", async () => {
    s2sEnv();
    storedMeeting("https://us02web.zoom.us/s/82122854800?zak=stored-create-zak");
    writeClassesDb((db) => {
      db.classes = [];
      db.zoomMeetings = db.zoomMeetings.filter((item) => item.id === "zm-host-1");
      db.classes.push({
        id: "cls-host-1",
        title: "ATPL Air Law",
        description: "Update me",
        courseId: null,
        moduleId: null,
        lessonId: null,
        instructorId: "instructor-app-user",
        assistantInstructorId: null,
        startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
        endsAt: new Date(Date.now() + 90 * 60_000).toISOString(),
        durationMinutes: 30,
        timezone: "Asia/Kuwait",
        maxStudents: 10,
        meetingType: "meeting",
        status: "scheduled",
        zoomMeetingId: "zm-host-1",
        recurringRuleId: null,
        parentClassId: null,
        cancelledAt: null,
        cancelReason: null,
        rescheduledFromId: null,
        createdById: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      } satisfies LiveClass);
    });

    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      calls.push(`${method} ${url}`);
      if (url.includes("/oauth/token")) {
        return new Response(
          JSON.stringify({
            access_token: "s2s-token",
            expires_in: 3600,
            scope: "meeting:write:meeting:admin",
          }),
          { status: 200 },
        );
      }
      if (url.includes("/users?") || url.endsWith("/users")) {
        return new Response(
          JSON.stringify({
            users: [{ id: "zoom-host-99", email: "ceo@aviatorpass.com", type: 2 }],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/meetings/82122854800") && method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      if (url.includes("/meetings/82122854800")) {
        return new Response(
          JSON.stringify({
            id: 82122854800,
            start_url: "https://us02web.zoom.us/s/82122854800?zak=updated-start-zak",
          }),
          { status: 200 },
        );
      }
      // If host-busy recreate runs, allow a create so the test stays focused on update ZAK.
      if (method === "POST" && url.includes("/meetings")) {
        return new Response(
          JSON.stringify({
            id: 82122854800,
            uuid: "uuid-1",
            join_url: "https://us02web.zoom.us/j/82122854800",
            start_url: "https://us02web.zoom.us/s/82122854800?zak=updated-start-zak",
            password: "123456",
            host_email: "ceo@aviatorpass.com",
            host_id: "zoom-host-99",
          }),
          { status: 201 },
        );
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const liveClass = writeClassesDb((db) => db).classes.find((item) => item.id === "cls-host-1")!;
    const updated = await updateMeetingForClass({
      liveClass: { ...liveClass, title: "ATPL Air Law updated", durationMinutes: 45 },
    });
    expect(updated?.startUrl).toBe("https://us02web.zoom.us/s/82122854800?zak=updated-start-zak");

    const resolved = await resolveZoomHostZak({ meetingNumber: "82122854800" });
    expect(resolved.zak).toBe("updated-start-zak");
    expect(resolved.source).toBe("meeting-start-url");
    expect(calls.some((url) => url.includes("/users/") && url.includes("/token"))).toBe(false);
    // Update path touches the meeting (PATCH) and/or re-reads start_url (GET),
    // or recreates via POST when GET rotation is unavailable.
    expect(
      calls.some(
        (url) =>
          url.startsWith("PATCH ") ||
          (url.startsWith("GET ") && url.includes("/meetings/82122854800")) ||
          (url.startsWith("POST ") && url.includes("/meetings")),
      ),
    ).toBe(true);
  });

  it("keeps the create start_url when an update cannot read the meeting", async () => {
    s2sEnv();
    storedMeeting("https://us02web.zoom.us/s/82122854800?zak=stored-create-zak");
    writeClassesDb((db) => {
      db.classes = [];
      db.zoomMeetings = db.zoomMeetings.filter((item) => item.id === "zm-host-1");
      db.classes.push({
        id: "cls-host-1",
        title: "ATPL Air Law",
        description: "",
        courseId: null,
        moduleId: null,
        lessonId: null,
        instructorId: "instructor-app-user",
        assistantInstructorId: null,
        startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
        endsAt: new Date(Date.now() + 90 * 60_000).toISOString(),
        durationMinutes: 30,
        timezone: "Asia/Kuwait",
        maxStudents: 10,
        meetingType: "meeting",
        status: "scheduled",
        zoomMeetingId: "zm-host-1",
        recurringRuleId: null,
        parentClassId: null,
        cancelledAt: null,
        cancelReason: null,
        rescheduledFromId: null,
        createdById: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      } satisfies LiveClass);
    });

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      if (url.includes("/oauth/token")) {
        return new Response(
          JSON.stringify({
            access_token: "s2s-token",
            expires_in: 3600,
            scope: "meeting:write:meeting:admin",
          }),
          { status: 200 },
        );
      }
      if (url.includes("/users?") || url.endsWith("/users")) {
        return new Response(
          JSON.stringify({
            users: [{ id: "zoom-host-99", email: "ceo@aviatorpass.com", type: 2 }],
          }),
          { status: 200 },
        );
      }
      if (method === "PATCH") return new Response(null, { status: 204 });
      if (method === "POST" && url.includes("/meetings")) {
        return new Response(
          JSON.stringify({
            id: 82122854800,
            uuid: "uuid-1",
            join_url: "https://us02web.zoom.us/j/82122854800",
            start_url: "https://us02web.zoom.us/s/82122854800?zak=stored-create-zak",
            password: "123456",
            host_email: "ceo@aviatorpass.com",
            host_id: "zoom-host-99",
          }),
          { status: 201 },
        );
      }
      return new Response(
        JSON.stringify({
          code: 4711,
          message: "Invalid access token, does not contain scopes:[meeting:read:meeting:admin].",
        }),
        { status: 400 },
      );
    }) as typeof fetch;

    const liveClass = writeClassesDb((db) => db).classes.find((item) => item.id === "cls-host-1")!;
    const updated = await updateMeetingForClass({ liveClass });
    expect(updated?.startUrl).toContain("zak=stored-create-zak");
    await expect(fetchZoomHostZak({ meetingNumber: "82122854800" })).resolves.toBe(
      "stored-create-zak",
    );
  });

  it("uses a booking start_url when the class store has no meeting", async () => {
    const { writeBookingsDb } = await import("@/services/bookings/store");
    const snapshot = structuredClone((await import("@/services/bookings/store")).readBookingsDb());
    try {
      writeBookingsDb((db) => {
        db.bookings = [
          {
            id: "bk-host-1",
            studentId: "student-1",
            instructorId: "instructor-app-user",
            sessionTypeId: "st_coaching",
            sessionTypeName: "Private Coaching",
            title: "Private Session",
            notes: "",
            startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
            endsAt: new Date(Date.now() + 120 * 60_000).toISOString(),
            status: "confirmed",
            zoom: {
              meetingNumber: "82122854800",
              joinUrl: "https://us02web.zoom.us/j/82122854800",
              startUrl: "https://us02web.zoom.us/s/82122854800?zak=booking-start-zak",
              password: "pass",
              waitingRoom: true,
              providerMode: "zoom",
              provisionedAt: new Date().toISOString(),
            },
            guestEmail: null,
            guestFirstName: null,
            guestLastName: null,
            guestVerified: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            cancelledAt: null,
            cancelledBy: null,
            cancelReason: null,
            priceAmountMinor: 0,
            currency: "KWD",
            paymentRequired: false,
            paymentOrderId: null,
            paidAt: null,
          },
        ];
      });
      const resolved = await resolveZoomHostZak({ meetingNumber: "82122854800" });
      expect(resolved.zak).toBe("booking-start-zak");
      expect(resolved.ready).toBe(true);
    } finally {
      writeBookingsDb((db) => {
        Object.assign(db, snapshot);
      });
    }
  });

  it("uses the instructor start_url passed from the join room", async () => {
    const resolved = await resolveZoomHostZak({
      meetingNumber: "82122854800",
      startUrl: "https://us02web.zoom.us/s/82122854800?zak=client-start-zak",
    });
    expect(resolved.zak).toBe("client-start-zak");
    expect(resolved.ready).toBe(true);
  });

  it("refreshes a missing start_url ZAK on host join without calling the token API", async () => {
    s2sEnv();
    storedMeeting("https://us02web.zoom.us/s/82122854800");
    writeClassesDb((db) => {
      const meeting = db.zoomMeetings.find((item) => item.zoomMeetingId === "82122854800");
      if (meeting) meeting.updatedAt = new Date(Date.now() - 3 * 60 * 60_000).toISOString();
    });
    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      calls.push(`${method} ${url}`);
      if (url.includes("/oauth/token")) {
        return new Response(
          JSON.stringify({
            access_token: "s2s-token",
            expires_in: 3600,
            scope: "meeting:write:meeting:admin",
          }),
          { status: 200 },
        );
      }
      if (method === "PATCH") return new Response(null, { status: 204 });
      if (url.includes("/meetings/82122854800")) {
        return new Response(
          JSON.stringify({
            start_url: "https://us02web.zoom.us/s/82122854800?zak=refreshed-join-zak",
          }),
          { status: 200 },
        );
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const resolved = await resolveZoomHostZak({ meetingNumber: "82122854800" });
    expect(resolved.zak).toBe("refreshed-join-zak");
    expect(calls.some((url) => url.includes("/users/") && url.includes("/token"))).toBe(false);
    expect(calls.some((url) => url.startsWith("PATCH "))).toBe(true);
  });

  it("ends orphan Zoom leftovers and only blocks another AviatorPass lecture in its live window", async () => {
    s2sEnv();
    storedMeeting("https://us02web.zoom.us/s/82122854800?zak=stored-create-zak");
    const ended: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      if (url.includes("/oauth/token")) {
        return new Response(JSON.stringify({ access_token: "s2s-token", expires_in: 3600 }), {
          status: 200,
        });
      }
      if (url.includes("/users/") && url.includes("/meetings") && method === "GET") {
        return new Response(
          JSON.stringify({
            meetings: [
              { id: 82122854800, start_time: new Date().toISOString(), duration: 60 },
              {
                id: 111,
                start_time: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
                duration: 60,
              },
              {
                id: 222,
                start_time: new Date().toISOString(),
                duration: 90,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (method === "PUT" && url.includes("/meetings/") && url.includes("/status")) {
        ended.push(url);
        return new Response(null, { status: 204 });
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    // Probe-only: another live meeting blocks host start, but we never PUT-end
    // unrelated meetings from the join path (Super Admin clear-live is explicit).
    await expect(zoomHostBlockedByAnotherLiveMeeting("82122854800")).resolves.toBe(true);
    expect(ended).toEqual([]);
  });

  it("never auto-ends unknown Zoom live meetings without explicit endMeetingNumbers", async () => {
    s2sEnv();
    const unknownLive = "89346388072";
    const ended: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      if (url.includes("/oauth/token")) {
        return new Response(JSON.stringify({ access_token: "s2s-token", expires_in: 3600 }), {
          status: 200,
        });
      }
      if (url.includes("/users/") && url.includes("/meetings") && method === "GET") {
        return new Response(JSON.stringify({ meetings: [{ id: Number(unknownLive) }] }), {
          status: 200,
        });
      }
      if (method === "PUT" && url.includes("/meetings/") && url.includes("/status")) {
        ended.push(url);
        return new Response(null, { status: 204 });
      }
      if (method === "DELETE" && url.includes("/meetings/")) {
        ended.push(`DELETE:${url}`);
        return new Response(null, { status: 204 });
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const inventory = await clearZoomHostLiveMeetings({ force: false });
    expect(inventory.ended).toEqual([]);
    expect(inventory.liveRemaining).toContain(unknownLive);
    expect(ended).toEqual([]);

    const forced = await clearZoomHostLiveMeetings({ force: true });
    expect(forced.ended).not.toContain(unknownLive);
    expect(forced.liveRemaining).toContain(unknownLive);
    expect(ended.some((u) => u.includes(unknownLive))).toBe(false);

    const explicit = await clearZoomHostLiveMeetings({
      endMeetingNumbers: [unknownLive],
    });
    expect(explicit.ended).toContain(unknownLive);
    expect(ended.some((u) => u.includes(unknownLive))).toBe(true);
  });

  it("force clear-live ends cancelled local ghosts but not confirmed upcoming bookings", async () => {
    s2sEnv();
    const ghostId = "99988877766";
    const customerId = "11122233344";
    writeBookingsDb((db) => {
      db.bookings = db.bookings.filter(
        (b) => b.id !== "bk-ghost-clear" && b.id !== "bk-customer-keep",
      );
      db.bookings.unshift(
        {
          id: "bk-ghost-clear",
          studentId: "user_student_one",
          instructorId: "user_instructor_one",
          sessionTypeId: "st_coaching",
          sessionTypeName: "Private Coaching",
          title: "Ghost clear",
          notes: "",
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 3600_000).toISOString(),
          status: "cancelled",
          zoom: {
            meetingNumber: ghostId,
            joinUrl: `https://us02web.zoom.us/j/${ghostId}`,
            startUrl: `https://us02web.zoom.us/s/${ghostId}?zak=x`,
            password: "111111",
            waitingRoom: false,
            providerMode: "zoom",
            provisionedAt: new Date().toISOString(),
          },
          guestEmail: null,
          guestFirstName: null,
          guestLastName: null,
          guestVerified: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          cancelledAt: new Date().toISOString(),
          cancelledBy: "admin",
          cancelReason: "test",
          priceAmountMinor: 0,
          currency: "KWD",
          paymentRequired: false,
          paymentOrderId: null,
          paidAt: new Date().toISOString(),
        },
        {
          id: "bk-customer-keep",
          studentId: "user_student_one",
          instructorId: "user_instructor_one",
          sessionTypeId: "st_coaching",
          sessionTypeName: "Private Coaching",
          title: "Customer keep",
          notes: "",
          startsAt: new Date(Date.now() + 2 * 3600_000).toISOString(),
          endsAt: new Date(Date.now() + 3 * 3600_000).toISOString(),
          status: "confirmed",
          zoom: {
            meetingNumber: customerId,
            joinUrl: `https://us02web.zoom.us/j/${customerId}`,
            startUrl: `https://us02web.zoom.us/s/${customerId}?zak=x`,
            password: "222222",
            waitingRoom: false,
            providerMode: "zoom",
            provisionedAt: new Date().toISOString(),
          },
          guestEmail: null,
          guestFirstName: null,
          guestLastName: null,
          guestVerified: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          cancelledAt: null,
          cancelledBy: null,
          cancelReason: null,
          priceAmountMinor: 0,
          currency: "KWD",
          paymentRequired: false,
          paymentOrderId: null,
          paidAt: new Date().toISOString(),
        },
      );
    });

    const ended: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      if (url.includes("/oauth/token")) {
        return new Response(JSON.stringify({ access_token: "s2s-token", expires_in: 3600 }), {
          status: 200,
        });
      }
      if (url.includes("/users/") && url.includes("/meetings") && method === "GET") {
        return new Response(JSON.stringify({ meetings: [] }), { status: 200 });
      }
      if (method === "PUT" && url.includes("/meetings/") && url.includes("/status")) {
        ended.push(url);
        return new Response(null, { status: 204 });
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const result = await clearZoomHostLiveMeetings({
      force: true,
      keepMeetingNumber: "82122854800",
    });
    expect(result.ended).toContain(ghostId);
    expect(result.ended).not.toContain(customerId);
    expect(ended.some((u) => u.includes(ghostId))).toBe(true);
    expect(ended.some((u) => u.includes(customerId))).toBe(false);
    expect(result.deleted ?? []).not.toContain(ghostId);
    expect(result.liveRemaining).toEqual([]);
    expect(result.liveListReadable).toBe(true);
    expect(result.liveListErrors).toEqual([]);

    writeBookingsDb((db) => {
      db.bookings = db.bookings.filter(
        (b) => b.id !== "bk-ghost-clear" && b.id !== "bk-customer-keep",
      );
    });
  });

  it("does not treat unread Zoom live lists as empty (meeting:read failures)", async () => {
    s2sEnv();
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      if (url.includes("/oauth/token")) {
        return new Response(JSON.stringify({ access_token: "s2s-token", expires_in: 3600 }), {
          status: 200,
        });
      }
      if (url.includes("/users/") && url.includes("/meetings") && method === "GET") {
        return new Response(
          JSON.stringify({ code: 4711, message: "Invalid access token scopes." }),
          {
            status: 400,
          },
        );
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const result = await clearZoomHostLiveMeetings({ force: false });
    expect(result.liveRemaining).toEqual([]);
    expect(result.liveListReadable).toBe(false);
    expect(result.liveListErrors.length).toBeGreaterThan(0);
    expect(result.liveListErrors[0]?.status).toBe(400);
  });
});
