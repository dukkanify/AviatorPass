import { redirect } from "next/navigation";

import { LearningDashboardView } from "@/features/learning";
import { routes } from "@/constants/routes";
import { ROLES } from "@/constants/roles";
import { getCurrentSession } from "@/services/auth/auth-service";
import {
  getStudentAtplPackageSchedule,
  hydratePaidAtplStudentAccess,
} from "@/services/cgi/journey-service";
import { getLearningDashboard } from "@/services/learning/learning-service";

export default async function StudentDashboardPage() {
  const { user } = await getCurrentSession();
  if (!user) redirect(routes.login);
  if (user.role !== ROLES.STUDENT) redirect(routes.accessDenied);

  let initialOverview = null;
  let initialSchedule = null;
  try {
    await hydratePaidAtplStudentAccess(user.id, user.email);
    initialOverview = getLearningDashboard(user);
    initialSchedule = getStudentAtplPackageSchedule(user.id, user.email);
  } catch (error) {
    console.error("[student/dashboard] initial overview failed", error);
  }

  return (
    <LearningDashboardView
      initialOverview={initialOverview}
      initialSchedule={initialSchedule}
      initialViewer={user}
    />
  );
}
