import { Router } from "express";
import { db, projectsTable, projectMembersTable, usersTable, tasksTable } from "@workspace/db";
import { eq, and, count, sql } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";
import { CreateProjectBody, UpdateProjectBody, AddProjectMemberBody } from "@workspace/api-zod";

const router = Router();

async function enrichProject(p: typeof projectsTable.$inferSelect) {
  const [memberCount] = await db.select({ count: count() }).from(projectMembersTable).where(eq(projectMembersTable.projectId, p.id));
  const [taskCount] = await db.select({ count: count() }).from(tasksTable).where(eq(tasksTable.projectId, p.id));
  const [completedCount] = await db.select({ count: count() }).from(tasksTable).where(and(eq(tasksTable.projectId, p.id), eq(tasksTable.status, "completed")));
  return {
    ...p,
    memberCount: Number(memberCount.count),
    taskCount: Number(taskCount.count),
    completedTaskCount: Number(completedCount.count),
  };
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const role = req.user!.role;
  let projects: (typeof projectsTable.$inferSelect)[];
  if (role === "admin" || role === "manager") {
    projects = await db.select().from(projectsTable).orderBy(projectsTable.createdAt);
  } else {
    const memberProjects = await db
      .selectDistinct({ project: projectsTable })
      .from(projectsTable)
      .leftJoin(projectMembersTable, eq(projectMembersTable.projectId, projectsTable.id))
      .where(sql`${projectsTable.ownerId} = ${userId} OR ${projectMembersTable.userId} = ${userId}`)
      .orderBy(projectsTable.createdAt);
    projects = memberProjects.map((r: any) => r.project);
  }
  const enriched = await Promise.all(projects.map(enrichProject));
  res.json(enriched);
});

router.post("/", requireAuth, async (req: AuthRequest, res) => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation error", message: parsed.error.message }); return; }
  const [project] = await db.insert(projectsTable).values({
    name: parsed.data.name,
    description: parsed.data.description,
    ownerId: req.user!.userId,
    status: (parsed.data.status as "active" | "archived") || "active",
    updatedAt: new Date(),
  }).returning();
  await db.insert(projectMembersTable).values({ projectId: project.id, userId: req.user!.userId });
  res.status(201).json(await enrichProject(project));
});

router.get("/:projectId", requireAuth, async (req: AuthRequest, res) => {
  const projectId = parseInt(req.params.projectId as string);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId)).limit(1);
  if (!project) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichProject(project));
});

router.put("/:projectId", requireAuth, async (req: AuthRequest, res) => {
  const projectId = parseInt(req.params.projectId as string);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation error", message: parsed.error.message }); return; }
  const updates: Partial<typeof projectsTable.$inferInsert> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status as "active" | "archived";
  const [project] = await db.update(projectsTable).set(updates).where(eq(projectsTable.id, projectId)).returning();
  if (!project) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichProject(project));
});

router.delete("/:projectId", requireAuth, async (req: AuthRequest, res) => {
  const projectId = parseInt(req.params.projectId as string);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(projectsTable).where(eq(projectsTable.id, projectId));
  res.status(204).send();
});

router.get("/:projectId/members", requireAuth, async (req: AuthRequest, res) => {
  const projectId = parseInt(req.params.projectId as string);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const members = await db
    .select({ userId: projectMembersTable.userId, projectId: projectMembersTable.projectId, joinedAt: projectMembersTable.joinedAt, user: usersTable })
    .from(projectMembersTable)
    .innerJoin(usersTable, eq(usersTable.id, projectMembersTable.userId))
    .where(eq(projectMembersTable.projectId, projectId));
  res.json(members.map((m: any) => ({
    userId: m.userId, projectId: m.projectId, joinedAt: m.joinedAt,
    user: { id: m.user.id, name: m.user.name, email: m.user.email, role: m.user.role, createdAt: m.user.createdAt },
  })));
});

router.post("/:projectId/members", requireAuth, async (req: AuthRequest, res) => {
  const projectId = parseInt(req.params.projectId as string);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const parsed = AddProjectMemberBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation error", message: parsed.error.message }); return; }
  const [existing] = await db.select().from(projectMembersTable)
    .where(and(eq(projectMembersTable.projectId, projectId), eq(projectMembersTable.userId, parsed.data.userId))).limit(1);
  if (existing) { res.status(409).json({ error: "Already a member" }); return; }
  const [member] = await db.insert(projectMembersTable).values({ projectId, userId: parsed.data.userId }).returning();
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, parsed.data.userId)).limit(1);
  res.status(201).json({
    userId: member.userId, projectId: member.projectId, joinedAt: member.joinedAt,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt },
  });
});

router.delete("/:projectId/members/:userId", requireAuth, async (req: AuthRequest, res) => {
  const projectId = parseInt(req.params.projectId as string);
  const userId = parseInt(req.params.userId as string);
  if (isNaN(projectId) || isNaN(userId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(projectMembersTable)
    .where(and(eq(projectMembersTable.projectId, projectId), eq(projectMembersTable.userId, userId)));
  res.status(204).send();
});

export default router;
