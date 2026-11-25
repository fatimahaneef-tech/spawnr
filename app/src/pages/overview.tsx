import { Link } from "react-router";
import { ArrowRight, Boxes, FolderGit2, GitBranch, Plus, Users } from "lucide-react";
import { api, type OverviewStats } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/lib/use-fetch";
import { timeAgo, ttlRemaining } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState, PageHeader, TableSkeleton } from "@/components/page-primitives";
import { CreateEnvironmentDialog } from "@/components/create-environment-dialog";
import { Button } from "@/components/ui/button";

function StatCard({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="panel p-4">
      <p className="label-mono">{label}</p>
      <p className="mt-2 font-mono text-3xl font-semibold tracking-tight">{value}</p>
      {sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

export default function OverviewPage() {
  const { user } = useAuth();
  const { state, refetch } = useFetch<OverviewStats>(() => api.overview());

  if (state.status === "loading") {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="panel h-24 animate-pulse" />
          ))}
        </div>
        <TableSkeleton />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
        <ErrorState message={state.message} onRetry={refetch} />
      </div>
    );
  }

  const stats = state.data;
  const isEmpty =
    stats.workspaces === 0 && stats.repositories === 0 && stats.environments.total === 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description={`Welcome back, ${user?.name?.split(" ")[0]}.`}>
        <CreateEnvironmentDialog
          trigger={
            <Button size="sm" className="min-h-11 gap-1.5 sm:min-h-9">
              <Plus className="h-4 w-4" aria-hidden="true" /> Create environment
            </Button>
          }
          onCreated={refetch}
        />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active environments" value={stats.environments.active} sub={`${stats.environments.total} total`} />
        <StatCard label="Ready now" value={stats.environments.ready} sub={`${stats.environments.failed} failed`} />
        <StatCard label="Workspaces" value={stats.workspaces} />
        <StatCard label="Team members" value={stats.members} />
      </div>

      {isEmpty ? (
        <div className="panel flex flex-col items-center px-6 py-16 text-center">
          <span className="status-dot bg-primary text-primary mb-4 h-2.5 w-2.5" data-pulse="true" aria-hidden="true" />
          <h2 className="text-lg font-semibold tracking-tight">Set up your first application</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Create a workspace, connect a Git repository, and build an application template — then
            anyone on your team can spawn an isolated environment in one click.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button asChild className="min-h-11">
              <Link to="/workspaces">
                <FolderGit2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Create workspace
              </Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11">
              <Link to="/repositories">
                <GitBranch className="mr-1.5 h-4 w-4" aria-hidden="true" /> Connect repository
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="label-mono">Recent environments</h2>
            <Button asChild variant="ghost" size="sm" className="min-h-11 gap-1 sm:min-h-8">
              <Link to="/environments">
                View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {stats.recentEnvironments.length === 0 ? (
            <div className="rounded-md border border-dashed border-border px-6 py-10 text-center">
              <Boxes className="mx-auto mb-2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">No environments yet.</p>
            </div>
          ) : (
            <div className="panel overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="label-mono px-4 py-2.5 font-medium">Name</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Status</th>
                    <th className="label-mono hidden px-4 py-2.5 font-medium sm:table-cell">Branch</th>
                    <th className="label-mono hidden px-4 py-2.5 font-medium md:table-cell">Expires</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentEnvironments.map((env) => (
                    <tr key={env.id} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3 font-medium">{env.name}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={env.status} />
                      </td>
                      <td className="hidden px-4 py-3 font-mono text-xs text-muted-foreground sm:table-cell">
                        {env.branch}
                      </td>
                      <td className="hidden px-4 py-3 font-mono text-xs text-muted-foreground md:table-cell">
                        {env.status === "destroyed" ? "—" : ttlRemaining(env.expiresAt)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{timeAgo(env.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          to="/employees"
          className="panel group flex items-center gap-3 p-4 transition-colors hover:border-border/80 hover:bg-accent/40"
        >
          <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Invite your team</p>
            <p className="text-xs text-muted-foreground">Admins, developers, reviewers</p>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <Link
          to="/repositories"
          className="panel group flex items-center gap-3 p-4 transition-colors hover:bg-accent/40"
        >
          <GitBranch className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{stats.repositories} repositories</p>
            <p className="text-xs text-muted-foreground">{stats.templates} templates built</p>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <Link
          to="/environments"
          className="panel group flex items-center gap-3 p-4 transition-colors hover:bg-accent/40"
        >
          <Boxes className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{stats.environments.active} active environments</p>
            <p className="text-xs text-muted-foreground">TTL-managed, auto-cleaned</p>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
