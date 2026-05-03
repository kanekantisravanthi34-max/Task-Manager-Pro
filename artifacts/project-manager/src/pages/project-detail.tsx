import { useState } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetProject, useUpdateProject, useListProjectMembers, useAddProjectMember, useRemoveProjectMember,
  useListTasks, useCreateTask, useListUsers,
  getGetProjectQueryKey, getListProjectMembersQueryKey, getListTasksQueryKey, getListUsersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { Plus, UserPlus, UserMinus, ChevronLeft, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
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

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id);
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [taskOpen, setTaskOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskPriority, setTaskPriority] = useState("medium");
  const [taskDue, setTaskDue] = useState("");
  const [memberUserId, setMemberUserId] = useState("");
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const { data: project, isLoading: projLoading } = useGetProject(projectId, { query: { queryKey: getGetProjectQueryKey(projectId) } });
  const { data: members } = useListProjectMembers(projectId, { query: { queryKey: getListProjectMembersQueryKey(projectId) } });
  const { data: tasks, isLoading: tasksLoading } = useListTasks({ projectId }, { query: { queryKey: getListTasksQueryKey({ projectId }) } });
  const { data: allUsers } = useListUsers({ query: { queryKey: getListUsersQueryKey() } });

  const canManage = user?.role === "admin" || user?.role === "manager";

  const { mutate: createTask, isPending: creatingTask } = useCreateTask({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTasksQueryKey({ projectId }) });
        qc.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        setTaskOpen(false); setTaskTitle(""); setTaskDesc(""); setTaskAssignee(""); setTaskPriority("medium"); setTaskDue("");
        toast({ title: "Task created" });
      },
      onError: () => toast({ title: "Failed to create task", variant: "destructive" }),
    },
  });

  const { mutate: addMember } = useAddProjectMember({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListProjectMembersQueryKey(projectId) });
        setMemberOpen(false); setMemberUserId("");
        toast({ title: "Member added" });
      },
      onError: () => toast({ title: "Failed to add member", variant: "destructive" }),
    },
  });

  const { mutate: removeMember } = useRemoveProjectMember({
    mutation: {
      onSuccess: () => qc.invalidateQueries({ queryKey: getListProjectMembersQueryKey(projectId) }),
      onError: () => toast({ title: "Failed to remove member", variant: "destructive" }),
    },
  });

  const { mutate: updateProject } = useUpdateProject({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        setEditOpen(false);
        toast({ title: "Project updated" });
      },
      onError: () => toast({ title: "Failed to update project", variant: "destructive" }),
    },
  });

  if (projLoading) {
    return <Layout><div className="p-6"><Skeleton className="h-48 w-full" /></div></Layout>;
  }
  if (!project) {
    return <Layout><div className="p-6 text-muted-foreground">Project not found</div></Layout>;
  }

  const memberIds = new Set(members?.map((m: any) => m.userId) ?? []);
  const nonMembers = allUsers?.filter((u: any) => !memberIds.has(u.id)) ?? [];

  return (
    <Layout>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <button onClick={() => navigate("/projects")} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mb-3">
            <ChevronLeft className="w-3 h-3" /> Projects
          </button>
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold">{project.name}</h1>
                <Badge variant={project.status === "active" ? "default" : "secondary"}>{project.status}</Badge>
              </div>
              {project.description && <p className="text-sm text-muted-foreground mt-1">{project.description}</p>}
            </div>
            {canManage && (
              <Button variant="outline" size="sm" onClick={() => { setEditName(project.name); setEditDesc(project.description ?? ""); setEditOpen(true); }}>
                Edit
              </Button>
            )}
          </div>
          <div className="flex gap-4 mt-3 text-sm text-muted-foreground">
            <span>{members?.length ?? 0} members</span>
            <span>{project.completedTaskCount ?? 0}/{project.taskCount ?? 0} tasks completed</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tasks */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Tasks</h2>
              <Button size="sm" variant="outline" onClick={() => setTaskOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Task
              </Button>
            </div>
            {tasksLoading ? (
              <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : tasks && tasks.length > 0 ? (
              <div className="space-y-2">
                {tasks.map((task: any) => {
                  const isOverdue = task.dueDate && isPast(new Date(task.dueDate)) && task.status !== "completed";
                  return (
                    <div key={task.id} className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card hover:bg-muted/20 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-foreground">{task.title}</span>
                          {isOverdue && <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {task.assignee && (
                            <span className="text-xs text-muted-foreground">{task.assignee.name}</span>
                          )}
                          {task.dueDate && (
                            <span className={cn("text-xs", isOverdue ? "text-red-600 font-medium" : "text-muted-foreground")}>
                              Due {formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", PRIORITY_COLORS[task.priority])}>{task.priority}</span>
                        <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", STATUS_COLORS[task.status])}>{task.status.replace("_", " ")}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 text-muted-foreground text-sm">No tasks yet</div>
            )}
          </div>

          {/* Members */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Members</h2>
              {canManage && (
                <Button size="sm" variant="outline" onClick={() => setMemberOpen(true)}>
                  <UserPlus className="w-3.5 h-3.5 mr-1" /> Add
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              {members?.map((m: any) => (
                <div key={m.userId} className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border bg-card">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-xs font-medium text-primary">{m.user.name[0]?.toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.user.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{m.user.role}</p>
                  </div>
                  {canManage && m.userId !== user?.id && (
                    <button onClick={() => removeMember({ projectId, userId: m.userId })} className="text-muted-foreground hover:text-destructive transition-colors">
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Create Task Dialog */}
      <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Task</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input placeholder="Task title" value={taskTitle} onChange={e => setTaskTitle(e.target.value)} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea placeholder="Optional description" value={taskDesc} onChange={e => setTaskDesc(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={taskPriority} onValueChange={setTaskPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Assignee</Label>
                <Select value={taskAssignee} onValueChange={setTaskAssignee}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {members?.map((m: any) => <SelectItem key={m.userId} value={String(m.userId)}>{m.user.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Due Date</Label>
              <Input type="datetime-local" value={taskDue} onChange={e => setTaskDue(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTaskOpen(false)}>Cancel</Button>
            <Button disabled={!taskTitle || creatingTask} onClick={() => createTask({ data: { title: taskTitle, description: taskDesc, projectId, assigneeId: taskAssignee ? parseInt(taskAssignee) : undefined, priority: taskPriority as "low" | "medium" | "high", dueDate: taskDue ? new Date(taskDue).toISOString() as any : undefined } })}>
              {creatingTask ? "Creating..." : "Create Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Member Dialog */}
      <Dialog open={memberOpen} onOpenChange={setMemberOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Member</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>User</Label>
              <Select value={memberUserId} onValueChange={setMemberUserId}>
                <SelectTrigger><SelectValue placeholder="Select a user" /></SelectTrigger>
                <SelectContent>
                  {nonMembers.map((u: any) => <SelectItem key={u.id} value={String(u.id)}>{u.name} ({u.email})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMemberOpen(false)}>Cancel</Button>
            <Button disabled={!memberUserId} onClick={() => addMember({ projectId, data: { userId: parseInt(memberUserId) } })}>
              Add Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Project Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Project</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={editName} onChange={e => setEditName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button disabled={!editName} onClick={() => updateProject({ projectId, data: { name: editName, description: editDesc } })}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
