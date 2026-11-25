import { useMemo, useState, type FormEvent } from "react";
import { MoreHorizontal, Search, Shield, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { api, ROLES, type Role, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/lib/use-fetch";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/page-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const ROLE_STYLES: Record<Role, string> = {
  admin: "text-primary border-primary/30 bg-primary/10",
  developer: "text-status-queued border-status-queued/30 bg-status-queued/10",
  reviewer: "text-status-provisioning border-status-provisioning/30 bg-status-provisioning/10",
};

function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider",
        ROLE_STYLES[role],
      )}
    >
      <Shield className="h-3 w-3" aria-hidden="true" />
      {role}
    </span>
  );
}

function InviteDialog({ onInvited }: { onInvited: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("developer");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user?.role !== "admin") return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) {
      setError("Name and email are required.");
      return;
    }
    setSubmitting(true);
    try {
      await api.inviteEmployee({ name: name.trim(), email: email.trim(), role });
      toast.success(`Invitation recorded for ${email.trim()}.`);
      setOpen(false);
      setName("");
      setEmail("");
      setRole("developer");
      onInvited();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to invite member");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="min-h-11 gap-1.5 sm:min-h-9">
          <UserPlus className="h-4 w-4" aria-hidden="true" /> Invite member
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite team member</DialogTitle>
          <DialogDescription>
            Invited members join the company workspace with the role you assign.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="rounded-md border border-status-failed/30 bg-status-failed/5 px-3 py-2 text-sm text-status-failed">
            {error}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="inv-name">Name</Label>
            <Input
              id="inv-name"
              placeholder="Grace Hopper"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-11"
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="inv-email">Email</Label>
            <Input
              id="inv-email"
              type="email"
              placeholder="grace@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-11"
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger className="min-h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    <span className="font-medium capitalize">{r.label}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{r.description}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting} className="min-h-11">
              {submitting ? "Inviting…" : "Send invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function EmployeesPage() {
  const { user } = useAuth();
  const { state, refetch } = useFetch<User[]>(() => api.listEmployees());
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (state.status !== "ready") return [];
    const q = query.trim().toLowerCase();
    return state.data.filter(
      (u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [state, query]);

  const isAdmin = user?.role === "admin";

  async function changeRole(target: User, role: Role) {
    try {
      await api.updateEmployeeRole(target.id, role);
      toast.success(`${target.name} is now a ${role}.`);
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update role");
    }
  }

  async function removeMember(target: User) {
    try {
      await api.removeEmployee(target.id);
      toast.success(`${target.name} removed from the company.`);
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove member");
    }
  }

  return (
    <div>
      <PageHeader
        title="Employees"
        description="Manage who can access this company workspace and what they can do."
      >
        <InviteDialog onInvited={refetch} />
      </PageHeader>

      {state.status === "loading" ? (
        <TableSkeleton rows={4} cols={4} />
      ) : state.status === "error" ? (
        <ErrorState message={state.message} onRetry={refetch} />
      ) : state.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No team members"
          description="Invite developers and reviewers to collaborate on environments."
          action={<InviteDialog onInvited={refetch} />}
        />
      ) : (
        <>
          <div className="mb-4">
            <div className="relative sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Search by name or email…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-11 pl-9"
                aria-label="Search employees"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={Search} title="No matching members" description="Try a different search term." />
          ) : (
            <div className="panel overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="label-mono px-4 py-2.5 font-medium">Member</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Role</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Status</th>
                    <th className="label-mono px-4 py-2.5 font-medium">Joined</th>
                    {isAdmin ? <th className="label-mono px-4 py-2.5 text-right font-medium">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((member) => (
                    <tr key={member.id} className="border-b border-border/60 last:border-0 hover:bg-accent/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-[11px] font-semibold text-primary">
                            {member.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div>
                            <p className="font-medium">
                              {member.name}
                              {member.id === user?.id ? (
                                <span className="ml-2 font-mono text-[11px] text-muted-foreground">(you)</span>
                              ) : null}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <RoleBadge role={member.role} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={member.status} />
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(member.createdAt)}</td>
                      {isAdmin ? (
                        <td className="px-4 py-3 text-right">
                          {member.id !== user?.id ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Actions for ${member.name}`}>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuLabel className="label-mono">Change role</DropdownMenuLabel>
                                {ROLES.filter((r) => r.value !== member.role).map((r) => (
                                  <DropdownMenuItem key={r.value} className="min-h-11" onClick={() => changeRole(member, r.value)}>
                                    Make {r.label}
                                  </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="min-h-11 text-status-failed focus:text-status-failed"
                                  onClick={() => removeMember(member)}
                                >
                                  Remove member
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
