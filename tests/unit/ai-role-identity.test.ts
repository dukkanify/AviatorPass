import { describe, expect, it } from "vitest";

import { findUserByEmail, toUserProfile } from "@/services/auth/store";
import { assistantHubHref, assistantRoleLabel } from "@/services/ai/assistant-identity";
import { buildUserContext } from "@/services/ai/context-service";
import { resolvePersona } from "@/services/ai/access";
import { platformGuide } from "@/services/ai/platform-guide";
import { generateAssistantReply } from "@/services/ai/provider";

function profile(email: string) {
  const user = findUserByEmail(email);
  if (!user) throw new Error(`${email} demo user missing`);
  return toUserProfile(user);
}

describe("AI role identity", () => {
  it("labels each signed-in role without changing the chat persona", () => {
    const cases = [
      ["superadmin@aviatorpass.com", "Super Admin", "admin", "/super-admin/ai"],
      ["admin@aviatorpass.com", "Admin", "admin", "/admin/ai"],
      ["cgi@aviatorpass.com", "Chief Ground Instructor", "instructor", "/cgi/ai"],
      ["instructor@aviatorpass.com", "Instructor", "instructor", "/instructor/ai"],
      ["student@aviatorpass.com", "Student", "student", "/student/ai"],
    ] as const;

    for (const [email, label, persona, href] of cases) {
      const user = profile(email);
      expect(assistantRoleLabel(user)).toBe(label);
      expect(resolvePersona(user)).toBe(persona);
      expect(assistantHubHref(user)).toBe(href);
      expect(buildUserContext(user).roleLabel).toBe(label);
    }
  });

  it("names the Super Admin in a fallback assistant reply", () => {
    const context = buildUserContext(profile("superadmin@aviatorpass.com"));
    const reply = generateAssistantReply({
      message: "hello",
      persona: "admin",
      intent: "chat",
      context,
    });
    expect(reply).toMatch(/Super Admin AI learning assistant/);
    expect(reply).not.toMatch(/your admin AI learning assistant/);
  });

  it("points each role at its own AI Assistant page", () => {
    const cgi = platformGuide(profile("cgi@aviatorpass.com"), "where is the AI assistant?");
    expect(cgi?.answer).toMatch(/AI Learning Assistant/);
    expect(cgi?.results[0]?.href).toBe("/cgi/ai");

    const superAdmin = platformGuide(
      profile("superadmin@aviatorpass.com"),
      "where is the AI assistant?",
    );
    expect(superAdmin?.results[0]?.href).toBe("/super-admin/ai");
  });
});
