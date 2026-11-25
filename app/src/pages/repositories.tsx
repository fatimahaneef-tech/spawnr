import { useMemo, useState, type FormEvent } from "react";
import { GitBranch, Layers, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  api,
  type AppTemplate,
  type Repository,
  type Workspace,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/lib/use-fetch";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/page-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function ConnectRepoDialog({
  workspaces,
  onCreated,
}: {
  workspaces: Workspace[];
  onCreated: () => void;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [workspaceId, setWorkspaceId] = useState("");
  const [name, setName] = useState("");
  const [gitUrl, setGitUrl] = useState("");
  const [branch, setBranch] = useState("main");
  const [dockerfile, setDockerfile] = useState("Dockerfile");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canCreate = user?.role === "admin" || user?.role === "developer";
  if (!canCreate) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const ws = workspaceId || workspaces[0]?.id;
    if (!ws || !name.trim() || !gitUrl.trim()) {
      setError("Workspace, name, and Git URL are required.");
      return;
    }
    setSubmitting(true);
    try {
      await api.createRepository({
        workspaceId: ws,
        name: name.trim(),
        gitUrl: gitUrl.trim(),
        defaultBranch: branch.trim() || "main",
        dockerfilePath: dockerfile.trim() || "Dockerfile",
      });
      toast.success(`Repository "${name.trim()}" connected.`);
      setOpen(false);
      setName("");
      setGitUrl("");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect repository");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="min-h-11 gap-1.5 sm:min-h-9" disabled={workspaces.length === 0}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Connect repository
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Connect repository</DialogTitle>
          <DialogDescription>
            Spawnr builds a reusable application template from a Git repository with a Dockerfile.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="rounded-md border border-status-failed/30 bg-status-failed/5 px-3 py-2 text-sm text-status-failed">
            {error}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Workspace</Label>
            <Select value={workspaceId || workspaces[0]?.id} onValueChange={setWorkspaceId}>
              <SelectTrigger className="min-h-11">
                <SelectValue placeholder="Select workspace" />
              </SelectTrigger>
              <SelectContent>
                {workspaces.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="repo-name">Repository name</Label>
            <Input
              id="repo-name"
              placeholder="food-delivery-api"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="repo-url">Git URL</Label>
            <Input
              id="repo-url"
              placeholder="https://github.com/acme/food-delivery-api.git"
              value={gitUrl}
              onChange={(e) => setGitUrl(e.target.value)}
              className="min-h-11 font-mono text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="repo-branch">Default branch</Label>
              <Input
                id="repo-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="min-h-11 font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="repo-dockerfile">Dockerfile path</Label>
              <Input
                id="repo-dockerfile"
                value={dockerfile}
                onChange={(e) => setDockerfile(e.target.value)}
                className="min-h-11 font-mono"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting} className="min-h-11">
              {submitting ? "Connecting…" : "Connect repository"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreateTemplateDialog({
  repositories,
  onCreated,
}: {
  repositories: Repository[];
  onCreated: () => void;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [repositoryId, setRepositoryId] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canCreate = user?.role === "admin" || user?.role === "developer";
  if (!canCreate) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const repo = repositoryId || repositories[0]?.id;
    if (!repo || !name.trim()) {
      setError("Repository and template name are required.");
      return;
    }
    setSubmitting(true);
    try {
      await api.createTemplate({ repositoryId: repo, name: name.trim() });
      toast.success(`Template "${name.trim()}" build started.`);
      setOpen(false);
      setName("");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create template");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="min-h-11 gap-1.5 sm:min-h-9" disabled={repositories.length === 0}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New template
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New application template</DialogTitle>
          <DialogDescription>
            Builds container images from the repository and saves a reusable template that
            environments are spawned from.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="rounded-md border border-status-failed/30 bg-status-failed/5 px-3 py-2 text-sm text-status-failed">
            {error}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Source repository</Label>
            <Select value={repositoryId || repositories[0]?.id} onValueChange={setRepositoryId}>
              <SelectTrigger className="min-h-11">
                <SelectValue placeholder="Select repository" />
              </SelectTrigger>
              <SelectContent>
                {repositories.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tpl-name">Template name</Label>
            <Input
              id="tpl-name"
              placeholder="food-delivery-fullstack-v1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-11"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting} className="min-h-11">
              {submitting ? "Starting build…" : "Build template"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function RepositoriesPage() {
  const { user } = useAuth();
  const reposFetch = useFetch<Repository[]>(() => api.listRepositories());
  const templatesFetch = useFetch<AppTemplate[]>(() => api.listTemplates());
  const workspacesFetch = useFetch<Workspace[]>(() => api.listWorkspaces());
  const [query, setQuery] = useState("");

  const workspaces = workspacesFetch.state.status === "ready" ? workspacesFetch.state.data : [];
  const repositories = reposFetch.state.status === "ready" ? reposFetch.state.data : [];
  const templates = templatesFetch.state.status === "ready" ? templatesFetch.state.data : [];

  const filteredRepos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repositories.filter(
      (r) => !q || r.name.toLowerCase().includes(q) || r.gitUrl.toLowerCase().includes(q),
    );
  }, [repositories, query]);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter(
      (t) => !q || t.name.toLowerCase().includes(q) || (t.repositoryName ?? "").toLowerCase().includes(q),
    );
  }, [templates, query]);

  function refetchAll() {
    reposFetch.refetch();
    templatesFetch.refetch();
    workspacesFetch.refetch();
  }

  async function handleDeleteRepo(repo: Repository) {
    try {
      await api.deleteRepository(repo.id);
      toast.success(`Repository "${repo.name}" removed.`);
      refetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove repository");
    }
  }

  const isAdmin = user?.role === "admin";
  const loading =
    reposFetch.state.status === "loading" ||
    templatesFetch.state.status === "loading" ||
    workspacesFetch.state.status === "loading";
  const firstError =
    (reposFetch.state.status === "error" && reposFetch.state.message) ||
    (templatesFetch.state.status === "error" && templatesFetch.state.message) ||
    (workspacesFetch.state.status === "error" && workspacesFetch.state.message) ||
    null;

  return (
    <div>
      <PageHeader
        title="Repositories & templates"
        description="Connect Git repositories and build reusable application templates."
      >
        <CreateTemplateDialog repositories={repositories} onCreated={refetchAll} />
        <ConnectRepoDialog workspaces={workspaces} onCreated={refetchAll} />
      </PageHeader>

      {loading ? (
        <TableSkeleton rows={4} cols={5} />
      ) : firstError ? (
        <ErrorState message={firstError} onRetry={refetchAll} />
      ) : (
        <>
          <div className="mb-4">
            <div className="relative sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Search repositories or templates…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-11 pl-9"
                aria-label="Search repositories and templates"
              />
            </div>
          </div>

          <Tabs defaultValue="repositories">
            <TabsList className="mb-4">
              <TabsTrigger value="repositories" className="min-h-11 sm:min-h-9">
                Repositories ({repositories.length})
              </TabsTrigger>
              <TabsTrigger value="templates" className="min-h-11 sm:min-h-9">
                Templates ({templates.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="repositories">
              {repositories.length === 0 ? (
                <EmptyState
                  icon={GitBranch}
                  title="No repositories connected"
                  description="Connect a Git repository with a Dockerfile so Spawnr can build an application template."
                  action={<ConnectRepoDialog workspaces={workspaces} onCreated={refetchAll} />}
                />
              ) : filteredRepos.length === 0 ? (
                <EmptyState icon={Search} title="No matching repositories" description="Try a different search term." />
              ) : (
                <div className="panel overflow-x-auto">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left">
                        <th className="label-mono px-4 py-2.5 font-medium">Repository</th>
                        <th className="label-mono px-4 py-2.5 font-medium">Git URL</th>
                        <th className="label-mono px-4 py-2.5 font-medium">Branch</th>
                        <th className="label-mono px-4 py-2.5 font-medium">Dockerfile</th>
                        <th className="label-mono px-4 py-2.5 font-medium">Workspace</th>
                        {isAdmin ? <th className="label-mono px-4 py-2.5 text-right font-medium">Actions</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRepos.map((repo) => (
                        <tr key={repo.id} className="border-b border-border/60 last:border-0 hover:bg-accent/30">
                          <td className="px-4 py-3 font-medium">{repo.name}</td>
                          <td className="max-w-60 truncate px-4 py-3 font-mono text-xs text-muted-foreground">
                            {repo.gitUrl}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{repo.defaultBranch}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{repo.dockerfilePath}</td>
                          <td className="px-4 py-3 text-muted-foreground">{repo.workspaceName ?? "—"}</td>
                          {isAdmin ? (
                            <td className="px-4 py-3 text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Actions for ${repo.name}`}>
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    className="min-h-11 text-status-failed focus:text-status-failed"
                                    onClick={() => handleDeleteRepo(repo)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Remove repository
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="templates">
              {templates.length === 0 ? (
                <EmptyState
                  icon={Layers}
                  title="No templates yet"
                  description="Build an application template from a connected repository. Templates are what environments are spawned from."
                  action={<CreateTemplateDialog repositories={repositories} onCreated={refetchAll} />}
                />
              ) : filteredTemplates.length === 0 ? (
                <EmptyState icon={Search} title="No matching templates" description="Try a different search term." />
              ) : (
                <div className="panel overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left">
                        <th className="label-mono px-4 py-2.5 font-medium">Template</th>
                        <th className="label-mono px-4 py-2.5 font-medium">Repository</th>
                        <th className="label-mono px-4 py-2.5 font-medium">Status</th>
                        <th className="label-mono px-4 py-2.5 font-medium">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTemplates.map((tpl) => (
                        <tr key={tpl.id} className="border-b border-border/60 last:border-0 hover:bg-accent/30">
                          <td className="px-4 py-3 font-medium">{tpl.name}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {tpl.repositoryName ?? "—"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={tpl.status} />
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{formatDate(tpl.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
