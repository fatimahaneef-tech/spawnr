import { useEffect, useMemo, useState } from "react";
import { Boxes, Clock, Copy, ExternalLink, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, type Environment, type EnvironmentStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/lib/use-fetch";
import { timeAgo, ttlRemaining } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/page-primitives";
import { CreateEnvironmentDialog } from "@/components/create-environment-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active (queued / provisioning / ready)" },
  { value: "ready", label: "Ready" },
  { value: "provisioning", label: "Provisioning" },
  { value: "queued", label: "Queued" },
  { value: "failed", label: "Failed" },
  { value: "expired", label: "Expired" },
  { value: "destroyed", label: "Destroyed" },
];

const ACTIVE: EnvironmentStatus[] = ["queued", "provisioning", "ready"];

export default function EnvironmentsPage() {
  const { user } = useAuth();
  const { state, refetch } = useFetch<Environment[]>(() => api.listEnvironments());
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [destroyTarget, setDestroyTarget] = useState<Environment | null>(null);
  const [acting, setActing] = useState(false);

  // Refresh while anything is queued/provisioning so statuses advance.
  useEffect(() => {
    if (state.status !== "ready") return;
    const hasLive = state.data.some((e) => e.status === "queued" || e.status === "provisioning");
    if (!hasLive) return;
    const t = setInterval(refetch, 3000);
    return () => clearInterval(t);
  }, [state, refetch]);

  const filtered = useMemo(() => {
    if (state.status !== "ready") return [];
    const q = query.trim().toLowerCase();
    return state.data.filter((env) => {
      const matchesQuery =
        !q ||
        env.name.toLowerCase().includes(q) ||
        env.branch.toLowerCase().includes(q) ||
        (env.templateName ?? "").toLowerCase().includes(q) ||
        (env.workspaceName ?? "").toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" ? ACTIVE.includes(env.status) : env.status === statusFilter);
      return matchesQuery && matchesStatus;
    });
  }, [state, query, statusFilter]);

  async function handleExtend(env: Environment) {
    try {
      await api.extendEnvironment(env.id, 24);
      toast.success(`Extended "${env.name}" by 24 hours.`);
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to extend TTL");
    }
  }

  async function handleDestroy() {
    if (!destroyTarget) return;
    setActing(true);
    try {
      await api.destroyEnvironment(destroyTarget.id);
      toast.success(`Environment "${destroyTarget.name}" destroyed.`);
      setDestroyTarget(null);
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to destroy environment");
    } finally {
      setActing(false);
    }
  }

  function copyUrl(url: string) {
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success("Preview URL copied."))
      .catch(() => toast.error("Could not copy to clipboard."));
  }

  const canMutate = user?.role === "admin" || user?.role === "developer";

  return (
    <div>
      <PageHeader title="Environments" description="Isolated, TTL-bound copies of your application templates.">
        <CreateEnvironmentDialog
          trigger={
            <Button size="sm" className="min-h-11 gap-1.5 sm:min-h-9">
              <Plus className="h-4 w-4" aria-hidden="true" /> Create environment
            </Button>
          }
          onCreated={refetch}
        />
      </PageHeader>

      {state.status === "loading" ? (
        <TableSkeleton rows={5} cols={6} />
      ) : state.status === "error" ? (
        <ErrorState message={state.message} onRetry={refetch} />
      ) : state.data.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No environments yet"
          description="Create an environment from an application template to get an isolated, TTL-bound copy for testing or review."
          action={
            <CreateEnvironmentDialog
              trigger={
                <Button size="sm" className="min-h-11 gap-1.5 sm:min-h-9">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Create environment
                </Button>
              }
              onCreated={refetch}
            />
          }
        />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Search by name, branch, template…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-11 pl-9"
                aria-label="Search environments"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="min-h-11 sm:w-64" aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={Search} title="No matching environments" description="Try a different search term or status filter." />
          ) : (
            <div className="panel overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="label-mono px-4 py-2.5 font-medium">Environment</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Status</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Preview URL</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Created</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Expires in</th>
                    <th className="label-mono px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((env) => {
                    const live = ACTIVE.includes(env.status);
                    const canDestroyRow =
                      user?.role === "admin" || (user?.role === "developer" && env.createdBy === user.id);
                    return (
                      <tr key={env.id} className="border-b border-border/60 last:border-0 hover:bg-accent/30">
                        <td className="px-4 py-3">
                          <p className="font-medium">{env.name}</p>
                          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                            {env.templateName ?? "template"} · {env.branch}
                            {env.workspaceName ? ` · ${env.workspaceName}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={env.status} />
                        </td>
                        <td className="px-4 py-3">
                          {env.previewUrl ? (
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                              <span className="max-w-52 truncate text-muted-foreground">{env.previewUrl}</span>
                              <button
                                onClick={() => copyUrl(env.previewUrl!)}
                                className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                                aria-label={`Copy preview URL for ${env.name}`}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {timeAgo(env.createdAt)}
                          {env.createdByName ? (
                            <p className="text-xs text-muted-foreground/70">by {env.createdByName}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {env.status === "destroyed" ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <span className={live ? "text-foreground" : "text-muted-foreground"}>
                              {ttlRemaining(env.expiresAt)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Actions for ${env.name}`}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              {env.previewUrl ? (
                                <DropdownMenuItem asChild className="min-h-11">
                                  <a href={env.previewUrl} target="_blank" rel="noreferrer">
                                    <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" /> Open preview
                                  </a>
                                </DropdownMenuItem>
                              ) : null}
                              {env.previewUrl ? (
                                <DropdownMenuItem className="min-h-11" onClick={() => copyUrl(env.previewUrl!)}>
                                  <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Copy preview URL
                                </DropdownMenuItem>
                              ) : null}
                              {canMutate && env.status !== "destroyed" ? (
                                <DropdownMenuItem className="min-h-11" onClick={() => handleExtend(env)}>
                                  <Clock className="mr-2 h-4 w-4" aria-hidden="true" /> Extend TTL +24h
                                </DropdownMenuItem>
                              ) : null}
                              {canDestroyRow && env.status !== "destroyed" ? (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="min-h-11 text-status-failed focus:text-status-failed"
                                    onClick={() => setDestroyTarget(env)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Destroy
                                  </DropdownMenuItem>
                                </>
                              ) : null}
                              {!canMutate ? (
                                <DropdownMenuItem disabled className="min-h-11">
                                  Read-only (reviewer role)
                                </DropdownMenuItem>
                              ) : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <AlertDialog open={destroyTarget !== null} onOpenChange={(open) => !open && setDestroyTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Destroy environment?</AlertDialogTitle>
            <AlertDialogDescription>
              "{destroyTarget?.name}" and all of its resources will be torn down immediately. This cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDestroy}
              disabled={acting}
              className="min-h-11 bg-status-failed text-background hover:bg-status-failed/90"
            >
              {acting ? "Destroying…" : "Destroy environment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
