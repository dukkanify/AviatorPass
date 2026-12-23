import { ROLES } from "@/constants/roles";
import type { UserProfile } from "@/types";

/** Display name for the signed-in role. Chat persona stays student, instructor, or admin. */
export function assistantRoleLabel(user: Pick<UserProfile, "role">): string {
  if (user.role === ROLES.SUPER_ADMIN) return "Super Admin";
  if (user.role === ROLES.ADMIN) return "Admin";
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "Chief Ground Instructor";
  if (user.role === ROLES.INSTRUCTOR) return "Instructor";
  return "Student";
}

export function assistantHubHref(user: Pick<UserProfile, "role">): string {
  if (user.role === ROLES.SUPER_ADMIN) return "/super-admin/ai";
  if (user.role === ROLES.ADMIN) return "/admin/ai";
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "/cgi/ai";
  if (user.role === ROLES.INSTRUCTOR) return "/instructor/ai";
  return "/student/ai";
}
