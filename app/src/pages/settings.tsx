import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Check, Copy, LogOut } from "lucide-react";
import { toast } from "sonner";
import { api, isMockMode } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/page-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5">
      <h2 className="label-mono mb-1">{title}</h2>
      {description ? <p className="mb-4 text-sm text-muted-foreground">{description}</p> : <div className="mb-4" />}
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const { user, company, setCompany, logout } = useAuth();
  const navigate = useNavigate();
  const [companyName, setCompanyName] = useState(company?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isAdmin = user?.role === "admin";

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaveError(null);
    if (!companyName.trim()) {
      setSaveError("Company name is required.");
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateCompany(companyName.trim());
      setCompany(updated);
      toast.success("Company settings saved.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  function copyCompanyId() {
    if (!company) return;
    navigator.clipboard
      .writeText(company.id)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => toast.error("Could not copy to clipboard."));
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" description="Company profile and platform configuration." />

      <div className="space-y-4">
        <Section title="Company profile" description="Only admins can change the company profile.">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="company-name">Company name</Label>
              <Input
                id="company-name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                disabled={!isAdmin}
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label>Company ID</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={company?.id ?? ""} className="min-h-11 font-mono text-xs" />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="min-h-11 min-w-11 shrink-0"
                  onClick={copyCompanyId}
                  aria-label="Copy company ID"
                >
                  {copied ? <Check className="h-4 w-4 text-status-ready" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            {saveError ? (
              <p role="alert" className="text-sm text-status-failed">{saveError}</p>
            ) : null}
            {isAdmin ? (
              <Button type="submit" disabled={saving} className="min-h-11">
                {saving ? "Saving…" : "Save changes"}
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">You need the Admin role to edit these settings.</p>
            )}
          </form>
        </Section>

        <Section
          title="Orchestration engine"
          description="The Python Kubernetes orchestration service connects here in the next milestone."
        >
          <div className="flex items-center gap-3 rounded-md border border-dashed border-border px-4 py-3">
            <span
              className={`status-dot h-2 w-2 ${isMockMode ? "bg-status-provisioning text-status-provisioning" : "bg-status-queued text-status-queued"}`}
              data-pulse="true"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-medium">{isMockMode ? "Mock mode active" : "Not connected"}</p>
              <p className="text-xs text-muted-foreground">
                {isMockMode
                  ? "The dashboard is running against the in-browser mock adapter. No real infrastructure is touched."
                  : "Set ORCHESTRATOR_URL on the API server to dispatch provisioning jobs to the Python engine."}
              </p>
            </div>
          </div>
        </Section>

        <Section title="Session">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">{user?.email}</p>
              <p className="text-xs capitalize text-muted-foreground">Signed in as {user?.role}</p>
            </div>
            <Button
              variant="outline"
              className="min-h-11 gap-1.5 text-status-failed hover:text-status-failed"
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </Button>
          </div>
        </Section>
      </div>
    </div>
  );
}
