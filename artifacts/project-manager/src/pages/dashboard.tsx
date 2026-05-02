import { useGetDashboardStats, useGetRecentActivity, useGetOverdueTasks } from "@workspace/api-client-react";
import { getGetDashboardStatsQueryKey, getGetRecentActivityQueryKey, getGetOverdueTasksQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CheckSquare, Clock, AlertTriangle, FolderKanban, TrendingUp, User } from "lucide-react";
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

function StatCard({ title, value, icon, sub, accent }: { title: string; value: number | string; icon: React.ReactNode; sub?: string; accent?: string }) {
  return (
    <Card className="border border-card-border shadow-xs">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{title}</p>
            <p className={cn("text-3xl font-bold tabular-nums", accent)}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className="p-2 rounded-lg bg-muted/50">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats({ query: { queryKey: getGetDashboardStatsQueryKey() } });
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity({ query: { queryKey: getGetRecentActivityQueryKey() } });
  const { data: overdue, isLoading: overdueLoading } = useGetOverdueTasks({ query: { queryKey: getGetOverdueTasksQueryKey() } });

  return (
    <Layout>
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Your workspace at a glance</p>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statsLoading ? (
            Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)
          ) : stats ? (
            <>
              <StatCard title="Projects" value={stats.totalProjects} icon={<FolderKanban className="w-4 h-4 text-primary" />} />
              <StatCard title="Total Tasks" value={stats.totalTasks} icon={<CheckSquare className="w-4 h-4 text-primary" />} />
              <StatCard title="Completed" value={stats.completedTasks} icon={<TrendingUp className="w-4 h-4 text-emerald-500" />} accent="text-emerald-600" sub={`${Math.round(stats.completionRate * 100)}% rate`} />
              <StatCard title="In Progress" value={stats.inProgressTasks} icon={<Clock className="w-4 h-4 text-blue-500" />} accent="text-blue-600" />
              <StatCard title="Pending" value={stats.pendingTasks} icon={<Clock className="w-4 h-4 text-amber-500" />} accent="text-amber-600" />
              <StatCard title="Overdue" value={stats.overdueTasks} icon={<AlertTriangle className="w-4 h-4 text-red-500" />} accent={stats.overdueTasks > 0 ? "text-red-600" : undefined} />
              <StatCard title="My Tasks" value={stats.myAssignedTasks} icon={<User className="w-4 h-4 text-primary" />} />
              <div className="col-span-1">
                <Card className="border border-card-border shadow-xs h-full">
                  <CardContent className="p-5 flex items-center justify-center h-full">
                    <div className="text-center">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Completion</p>
                      <p className="text-3xl font-bold text-primary tabular-nums">{Math.round(stats.completionRate * 100)}%</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          ) : null}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Overdue tasks */}
          <Card className="border border-card-border shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                Overdue Tasks
                {overdue && overdue.length > 0 && (
                  <Badge variant="destructive" className="ml-auto text-xs">{overdue.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {overdueLoading ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
              ) : overdue && overdue.length > 0 ? (
                <div className="space-y-2">
                  {overdue.slice(0, 8).map(task => (
                    <div key={task.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{task.title}</p>
                        <p className="text-xs text-muted-foreground">{task.project?.name || "No project"}</p>
                      </div>
                      <div className="flex-shrink-0 text-right">
                        <p className="text-xs text-red-600 font-medium">
                          {task.dueDate ? formatDistanceToNow(new Date(task.dueDate), { addSuffix: true }) : "No date"}
                        </p>
                        <span className={cn("inline-block text-[10px] px-1.5 py-0.5 rounded font-medium mt-0.5", PRIORITY_COLORS[task.priority])}>
                          {task.priority}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-6">No overdue tasks</p>
              )}
            </CardContent>
          </Card>

          {/* Recent activity */}
          <Card className="border border-card-border shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {activityLoading ? (
                <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
              ) : activity ? (
                <div className="space-y-2">
                  {activity.recentTasks.slice(0, 8).map(task => (
                    <div key={task.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{task.title}</p>
                        <p className="text-xs text-muted-foreground">{task.project?.name || "No project"}</p>
                      </div>
                      <div className="flex-shrink-0 flex items-center gap-2">
                        <span className={cn("inline-block text-[10px] px-1.5 py-0.5 rounded border font-medium", STATUS_COLORS[task.status])}>
                          {task.status.replace("_", " ")}
                        </span>
                        {task.dueDate && isPast(new Date(task.dueDate)) && task.status !== "completed" && (
                          <AlertTriangle className="w-3 h-3 text-red-500 flex-shrink-0" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
