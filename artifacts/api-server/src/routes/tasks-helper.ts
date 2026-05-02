import { db, tasksTable, projectsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function enrichTask(t: typeof tasksTable.$inferSelect) {
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, t.projectId)).limit(1);
  let assignee = null;
  if (t.assigneeId) {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, t.assigneeId)).limit(1);
    if (u) assignee = { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt };
  }
  return {
    ...t,
    project: project
      ? { id: project.id, name: project.name, description: project.description, ownerId: project.ownerId, status: project.status, createdAt: project.createdAt, updatedAt: project.updatedAt }
      : undefined,
    assignee: assignee || undefined,
  };
}
