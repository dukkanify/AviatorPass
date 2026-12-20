import { StudentLearningShell } from "@/components/layout/student-learning-shell";
import { ROLES } from "@/constants/roles";
import { requirePageRole } from "@/services/auth/guards";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageRole(ROLES.STUDENT);
  return <StudentLearningShell serverUser={user}>{children}</StudentLearningShell>;
}
