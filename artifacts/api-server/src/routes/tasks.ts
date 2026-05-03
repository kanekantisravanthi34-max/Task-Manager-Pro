import { Router } from "express";
import { db, tasksTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";
import { CreateTaskBody, UpdateTaskBody } from "@workspace/api-zod";
import { enrichTask } from "./tasks-helper";

const router = Router();

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const { projectId, assigneeId, status } = req.query;
  const conditions = [];
  if (projectId) conditions.push(eq(tasksTable.projectId, parseInt(projectId as string)));
  if (assigneeId) conditions.push(eq(tasksTable.assigneeId, parseInt(assigneeId as string)));
  if (status) conditions.push(eq(tasksTable.status, status as "pending" | "in_progress" | "completed"));
  const tasks = conditions.length > 0
    ? await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt)
    : await db.select().from(tasksTable).orderBy(tasksTable.createdAt);
  const enriched = await Promise.all(tasks.map(enrichTask));
  res.json(enriched);
});

router.post("/", requireAuth, async (req: AuthRequest, res) => {
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation error", message: parsed.error.message }); return; }
  const [task] = await db.insert(tasksTable).values({
    title: parsed.data.title,
    description: parsed.data.description,
    projectId: parsed.data.projectId,
    assigneeId: parsed.data.assigneeId ?? null,
    creatorId: req.user!.userId,
    status: (parsed.data.status as "pending" | "in_progress" | "completed") || "pending",
    priority: (parsed.data.priority as "low" | "medium" | "high") || "medium",
    dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate as unknown as string) : null,
    updatedAt: new Date(),
  }).returning();
  res.status(201).json(await enrichTask(task));
});

router.get("/:taskId", requireAuth, async (req: AuthRequest, res) => {
  const taskId = parseInt(req.params.taskId as string);
  if (isNaN(taskId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).limit(1);
  if (!task) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichTask(task));
});

router.put("/:taskId", requireAuth, async (req: AuthRequest, res) => {
  const taskId = parseInt(req.params.taskId as string);
  if (isNaN(taskId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation error", message: parsed.error.message }); return; }
  const updates: Partial<typeof tasksTable.$inferInsert> = { updatedAt: new Date() };
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status as "pending" | "in_progress" | "completed";
  if (parsed.data.priority !== undefined) updates.priority = parsed.data.priority as "low" | "medium" | "high";
  if ("assigneeId" in parsed.data) updates.assigneeId = (parsed.data.assigneeId as number | null) ?? null;
  if ("dueDate" in parsed.data) updates.dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate as unknown as string) : null;
  const [task] = await db.update(tasksTable).set(updates).where(eq(tasksTable.id, taskId)).returning();
  if (!task) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichTask(task));
});

router.delete("/:taskId", requireAuth, async (req: AuthRequest, res) => {
  const taskId = parseInt(req.params.taskId as string);
  if (isNaN(taskId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(tasksTable).where(eq(tasksTable.id, taskId));
  res.status(204).send();
});

export default router;
