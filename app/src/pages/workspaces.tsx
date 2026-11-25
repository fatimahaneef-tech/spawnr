import { useMemo, useState, type FormEvent } from "react";
import { FolderGit2, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, type Workspace } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/lib/use-fetch";
import { formatDate } from "@/lib/format";
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/page-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function CreateWorkspaceDialog({ onCreated }: { onCreated: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canCreate = user?.role === "admin" || user?.role === "developer";
  if (!canCreate) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Workspace name is required.");
      return;
    }
    setSubmitting(true);
    try {
      await api.createWorkspace({ name: name.trim(), description: description.trim() });
      toast.success(`Workspace "${name.trim()}" created.`);
      setOpen(false);
      setName("");
      setDescription("");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create workspace");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="min-h-11 gap-1.5 sm:min-h-9">
          <Plus className="h-4 w-4" aria-hidden="true" /> New workspace
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create workspace</DialogTitle>
          <DialogDescription>
            A workspace groups repositories, templates, and environments for one application or team.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="rounded-md border border-status-failed/30 bg-status-failed/5 px-3 py-2 text-sm text-status-failed">
            {error}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ws-name">Name</Label>
            <Input
              id="ws-name"
              placeholder="food-delivery-app"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-11"
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ws-desc">Description (optional)</Label>
            <Textarea
              id="ws-desc"
              placeholder="Full-stack food delivery application — React frontend, Node API, PostgreSQL."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting} className="min-h-11">
              {submitting ? "Creating…" : "Create workspace"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function WorkspacesPage() {
  const { user } = useAuth();
  const { state, refetch } = useFetch<Workspace[]>(() => api.listWorkspaces());
  const [query, setQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Workspace | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    if (state.status !== "ready") return [];
    const q = query.trim().toLowerCase();
    return state.data.filter(
      (w) => !q || w.name.toLowerCase().includes(q) || w.description.toLowerCase().includes(q),
    );
  }, [state, query]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteWorkspace(deleteTarget.id);
      toast.success(`Workspace "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete workspace");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Workspaces"
        description="Workspaces group the repositories, templates, and environments of one application."
      >
        <CreateWorkspaceDialog onCreated={refetch} />
      </PageHeader>

      {state.status === "loading" ? (
        <TableSkeleton rows={3} cols={4} />
      ) : state.status === "error" ? (
        <ErrorState message={state.message} onRetry={refetch} />
      ) : state.data.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title="No workspaces yet"
          description="Create your first workspace to start connecting repositories and building templates."
          action={<CreateWorkspaceDialog onCreated={refetch} />}
        />
      ) : (
        <>
          <div className="mb-4">
            <div className="relative sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Search workspaces…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-11 pl-9"
                aria-label="Search workspaces"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={Search} title="No matching workspaces" description="Try a different search term." />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((ws) => (
                <div key={ws.id} className="panel flex flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{ws.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{ws.slug}</p>
                    </div>
                    {user?.role === "admin" ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Actions for ${ws.name}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="min-h-11 text-status-failed focus:text-status-failed"
                            onClick={() => setDeleteTarget(ws)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Delete workspace
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </div>
                  <p className="mt-2 line-clamp-2 min-h-10 flex-1 text-sm text-muted-foreground">
                    {ws.description || "No description."}
                  </p>
                  <div className="mt-4 flex items-center gap-4 border-t border-border pt-3">
                    <div>
                      <p className="font-mono text-lg font-semibold">{ws.repositoryCount}</p>
                      <p className="label-mono">Repos</p>
                    </div>
                    <div>
                      <p className="font-mono text-lg font-semibold">{ws.environmentCount}</p>
                      <p className="label-mono">Active envs</p>
                    </div>
                    <p className="ml-auto font-mono text-xs text-muted-foreground">{formatDate(ws.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete workspace?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.name}" and its repositories and environment records will be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="min-h-11 bg-status-failed text-background hover:bg-status-failed/90"
            >
              {deleting ? "Deleting…" : "Delete workspace"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
