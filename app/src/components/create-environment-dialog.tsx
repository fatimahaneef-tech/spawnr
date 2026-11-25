import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Boxes } from "lucide-react";
import { toast } from "sonner";
import { api, isMockMode, type AppTemplate, type Environment, type Workspace } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TTL_OPTIONS = [
  { value: 1, label: "1 hour" },
  { value: 4, label: "4 hours" },
  { value: 8, label: "8 hours" },
  { value: 24, label: "24 hours" },
];

export function CreateEnvironmentDialog({
  trigger,
  onCreated,
}: {
  trigger: React.ReactNode;
  onCreated?: (env: Environment) => void;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [templates, setTemplates] = useState<AppTemplate[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [workspaceId, setWorkspaceId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [name, setName] = useState("");
  const [branch, setBranch] = useState("main");
  const [ttl, setTtl] = useState("4");

  const canCreate = user?.role === "admin" || user?.role === "developer";
  const readyTemplates = useMemo(() => templates.filter((t) => t.status === "ready"), [templates]);

  useEffect(() => {
    if (!open) return;
    setLoadingData(true);
    setError(null);
    Promise.all([api.listWorkspaces(), api.listTemplates()])
      .then(([ws, tpl]) => {
        setWorkspaces(ws);
        setTemplates(tpl);
        if (ws.length > 0) setWorkspaceId((prev) => prev || ws[0].id);
      })
      .catch((e) => setError(e.message ?? "Failed to load workspaces"))
      .finally(() => setLoadingData(false));
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!workspaceId || !templateId || !name.trim()) {
      setError("Name, workspace and template are required.");
      return;
    }
    setSubmitting(true);
    try {
      const env = await api.createEnvironment({
        workspaceId,
        templateId,
        name: name.trim(),
        branch: branch.trim() || "main",
        ttlHours: Number(ttl),
      });
      toast.success(
        isMockMode
          ? `Environment "${env.name}" queued (mock provisioning).`
          : `Environment "${env.name}" queued for the orchestration engine.`,
      );
      setOpen(false);
      setName("");
      setTemplateId("");
      onCreated?.(env);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create environment");
    } finally {
      setSubmitting(false);
    }
  }

  if (!canCreate) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Boxes className="h-4 w-4 text-primary" aria-hidden="true" />
            Create environment
          </DialogTitle>
          <DialogDescription>
            Spin up an isolated copy of an application template for testing or review.
            {isMockMode
              ? " Mock mode: provisioning is simulated in your browser."
              : " The request is queued for the orchestration engine."}
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="rounded-md border border-status-failed/30 bg-status-failed/5 px-3 py-2 text-sm text-status-failed">
            {error}
          </div>
        ) : null}

        {loadingData ? (
          <div className="space-y-3 py-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-9 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        ) : workspaces.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No workspaces yet. Create a workspace and connect a repository first.
          </p>
        ) : readyTemplates.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No ready application templates. Connect a repository and build a template first.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="env-name">Environment name</Label>
              <Input
                id="env-name"
                placeholder="pr-142-checkout-fix"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Workspace</Label>
                <Select value={workspaceId} onValueChange={setWorkspaceId}>
                  <SelectTrigger>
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
                <Label>Template</Label>
                <Select value={templateId} onValueChange={setTemplateId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select template" />
                  </SelectTrigger>
                  <SelectContent>
                    {readyTemplates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                        {t.repositoryName ? ` · ${t.repositoryName}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="env-branch">Branch</Label>
                <Input
                  id="env-branch"
                  placeholder="main"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label>Time to live</Label>
                <Select value={ttl} onValueChange={setTtl}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TTL_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={String(o.value)}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={submitting} className="min-h-11">
                {submitting ? "Creating…" : "Create environment"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
