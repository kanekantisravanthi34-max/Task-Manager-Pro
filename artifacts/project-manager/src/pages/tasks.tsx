import { useState } from "react";
import { useListTasks, useUpdateTask, useDeleteTask, useListProjects, useListUsers, getListTasksQueryKey, getListProjectsQueryKey, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { Trash2, AlertTriangle, Edit } from "lucide-react";
import { formatDistanceToNow, isPast } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  in_progress: "bg-blue-100 text-blue-700 border-blue-200",
  completed: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-amber-100 text-amber-700",
  high: "bg-red-100 text-red-700",
};

interface Task {
  id: number;
  title: string;
  description?: string;
  projectId: number;
  assigneeId?: number | null;
  creatorId: number;
  status: "pending" | "in_progress" | "completed";
  priority: "low" | "medium" | "high";
  dueDate?: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  project?: { id: number; name: string; status: string; ownerId: number; createdAt: string | Date; updatedAt: string | Date };
  assignee?: { id: number; name: string; email: string; role: string; createdAt: string | Date };
}

export default function Tasks() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [editTask, setEditTask] = useState<Task | null>(null);

  const params: Record<string, string | number> = {};
  if (statusFilter !== "all") params.status = statusFilter;

  const { data: tasks, isLoading } = useListTasks(params as { status?: "pending" | "in_progress" | "completed"; projectId?: number }, { query: { queryKey: getListTasksQueryKey(params as Parameters<typeof getListTasksQueryKey>[0]) } });
  const { data: projects } = useListProjects({ query: { queryKey: getListProjectsQueryKey() } });
  const { data: allUsers } = useListUsers({ query: { queryKey: getListUsersQueryKey() } });

  const { mutate: updateTask, isPending: updating } = useUpdateTask({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTasksQueryKey() });
        setEditTask(null);
        toast({ title: "Task updated" });
      },
      onError: () => toast({ title: "Failed to update task", variant: "destructive" }),
    },
  });

  const { mutate: deleteTask } = useDeleteTask({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTasksQueryKey() });
        toast({ title: "Task deleted" });
      },
      onError: () => toast({ title: "Failed to delete task", variant: "destructive" }),
    },
  });

  const filtered = tasks?.filter((t: any) => {
    if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
    return true;
  }) ?? [];

  return (
    <Layout>
      <div className="p-6 max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground">Tasks</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{filtered.length} tasks</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : filtered.length > 0 ? (
          <div className="space-y-2">
            {filtered.map((task: any) => {
              const isOverdue = task.dueDate && isPast(new Date(task.dueDate as string)) && task.status !== "completed";
              const isHigh = task.priority === "high";
              return (
                <div
                  key={task.id}
                  className={cn(
                    "flex items-center gap-3 p-3.5 rounded-lg border bg-card hover:bg-muted/20 transition-colors",
                    isHigh && task.status !== "completed" ? "border-red-200" : "border-border"
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{task.title}</span>
                      {isOverdue && <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {task.project && <span className="text-xs text-muted-foreground">{task.project.name}</span>}
                      {task.assignee && <span className="text-xs text-muted-foreground">→ {task.assignee.name}</span>}
                      {task.dueDate && (
                        <span className={cn("text-xs", isOverdue ? "text-red-600 font-medium" : "text-muted-foreground")}>
                          {formatDistanceToNow(new Date(task.dueDate as string), { addSuffix: true })}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", PRIORITY_COLORS[task.priority])}>{task.priority}</span>
                    <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", STATUS_COLORS[task.status])}>{task.status.replace("_", " ")}</span>
                    <button onClick={() => setEditTask(task as Task)} className="text-muted-foreground hover:text-foreground transition-colors">
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    {(user?.role === "admin" || user?.role === "manager") && (
                      <button
                        onClick={() => { if (confirm("Delete task?")) deleteTask({ taskId: task.id }); }}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 text-muted-foreground text-sm">No tasks found</div>
        )}
      </div>

      {/* Edit Task Dialog */}
      {editTask && (
        <Dialog open={!!editTask} onOpenChange={() => setEditTask(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Edit Task</DialogTitle></DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-1.5">
                <Label>Title</Label>
                <Input value={editTask.title} onChange={e => setEditTask({ ...editTask, title: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Textarea value={editTask.description ?? ""} onChange={e => setEditTask({ ...editTask, description: e.target.value })} rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={editTask.status} onValueChange={v => setEditTask({ ...editTask, status: v as Task["status"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Select value={editTask.priority} onValueChange={v => setEditTask({ ...editTask, priority: v as Task["priority"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Assignee</Label>
                <Select value={editTask.assigneeId ? String(editTask.assigneeId) : ""} onValueChange={v => setEditTask({ ...editTask, assigneeId: v ? parseInt(v) : null })}>
                  <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Unassigned</SelectItem>
                    {allUsers?.map((u: any) => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Due Date</Label>
                <Input
                  type="datetime-local"
                  value={editTask.dueDate ? new Date(editTask.dueDate as string).toISOString().slice(0, 16) : ""}
                  onChange={e => setEditTask({ ...editTask, dueDate: e.target.value ? e.target.value : null })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditTask(null)}>Cancel</Button>
              <Button disabled={updating} onClick={() => updateTask({ taskId: editTask.id, data: { title: editTask.title, description: editTask.description, status: editTask.status, priority: editTask.priority, assigneeId: editTask.assigneeId, dueDate: editTask.dueDate ? new Date(editTask.dueDate as string).toISOString() as any : null } })}>
                {updating ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Layout>
  );
}
