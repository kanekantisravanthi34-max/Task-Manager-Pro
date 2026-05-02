import { Router } from "express";
import { db, tasksTable, projectsTable } from "@workspace/db";
import { eq, and, lt, ne, count } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";
import { enrichTask } from "./tasks-helper";

const router = Router();

router.get("/stats", requireAuth, async (req: AuthRequest, res) => {
  const now = new Date();

  const [totalProjects] = await db.select({ count: count() }).from(projectsTable);
  const [totalTasks] = await db.select({ count: count() }).from(tasksTable);
  const [completedTasks] = await db.select({ count: count() }).from(tasksTable).where(eq(tasksTable.status, "completed"));
  const [pendingTasks] = await db.select({ count: count() }).from(tasksTable).where(eq(tasksTable.status, "pending"));
  const [inProgressTasks] = await db.select({ count: count() }).from(tasksTable).where(eq(tasksTable.status, "in_progress"));
  const [overdueTasks] = await db.select({ count: count() }).from(tasksTable)
    .where(and(lt(tasksTable.dueDate, now), ne(tasksTable.status, "completed")));
  const [myTasks] = await db.select({ count: count() }).from(tasksTable).where(eq(tasksTable.assigneeId, req.user!.userId));

  const total = Number(totalTasks.count);
  const completed = Number(completedTasks.count);

  res.json({
    totalProjects: Number(totalProjects.count),
    totalTasks: total,
    completedTasks: completed,
    pendingTasks: Number(pendingTasks.count),
    inProgressTasks: Number(inProgressTasks.count),
    overdueTasks: Number(overdueTasks.count),
    completionRate: total > 0 ? Math.round((completed / total) * 100) / 100 : 0,
    myAssignedTasks: Number(myTasks.count),
  });
});

router.get("/recent-activity", requireAuth, async (_req, res) => {
  const recentTasks = await db.select().from(tasksTable).orderBy(tasksTable.updatedAt).limit(10);
  const recentProjects = await db.select().from(projectsTable).orderBy(projectsTable.updatedAt).limit(5);
  const enrichedTasks = await Promise.all(recentTasks.map(enrichTask));
  res.json({ recentTasks: enrichedTasks, recentProjects });
});

router.get("/overdue-tasks", requireAuth, async (_req, res) => {
  const now = new Date();
  const tasks = await db.select().from(tasksTable)
    .where(and(lt(tasksTable.dueDate, now), ne(tasksTable.status, "completed")))
    .orderBy(tasksTable.dueDate).limit(20);
  const enriched = await Promise.all(tasks.map(enrichTask));
  res.json(enriched);
});

export default router;
