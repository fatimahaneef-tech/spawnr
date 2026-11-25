import { cn } from "@/lib/utils";
import type { EnvironmentStatus, TemplateStatus } from "@/lib/api";

type AnyStatus = EnvironmentStatus | TemplateStatus | "active" | "invited";

const CONFIG: Record<AnyStatus, { label: string; className: string; dot: string; pulse: boolean }> = {
  queued: {
    label: "Queued",
    className: "text-status-queued border-status-queued/30 bg-status-queued/10",
    dot: "bg-status-queued text-status-queued",
    pulse: true,
  },
  provisioning: {
    label: "Provisioning",
    className: "text-status-provisioning border-status-provisioning/30 bg-status-provisioning/10",
    dot: "bg-status-provisioning text-status-provisioning",
    pulse: true,
  },
  building: {
    label: "Building",
    className: "text-status-provisioning border-status-provisioning/30 bg-status-provisioning/10",
    dot: "bg-status-provisioning text-status-provisioning",
    pulse: true,
  },
  ready: {
    label: "Ready",
    className: "text-status-ready border-status-ready/30 bg-status-ready/10",
    dot: "bg-status-ready text-status-ready",
    pulse: true,
  },
  failed: {
    label: "Failed",
    className: "text-status-failed border-status-failed/30 bg-status-failed/10",
    dot: "bg-status-failed text-status-failed",
    pulse: false,
  },
  expired: {
    label: "Expired",
    className: "text-status-expired border-status-expired/30 bg-status-expired/10",
    dot: "bg-status-expired text-status-expired",
    pulse: false,
  },
  destroyed: {
    label: "Destroyed",
    className: "text-status-destroyed border-status-destroyed/30 bg-status-destroyed/10",
    dot: "bg-status-destroyed text-status-destroyed",
    pulse: false,
  },
  draft: {
    label: "Draft",
    className: "text-status-expired border-status-expired/30 bg-status-expired/10",
    dot: "bg-status-expired text-status-expired",
    pulse: false,
  },
  active: {
    label: "Active",
    className: "text-status-ready border-status-ready/30 bg-status-ready/10",
    dot: "bg-status-ready text-status-ready",
    pulse: false,
  },
  invited: {
    label: "Invited",
    className: "text-status-queued border-status-queued/30 bg-status-queued/10",
    dot: "bg-status-queued text-status-queued",
    pulse: false,
  },
};

export function StatusBadge({ status, className }: { status: AnyStatus; className?: string }) {
  const cfg = CONFIG[status] ?? CONFIG.draft;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider",
        cfg.className,
        className,
      )}
    >
      <span className={cn("status-dot", cfg.dot)} data-pulse={cfg.pulse} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
