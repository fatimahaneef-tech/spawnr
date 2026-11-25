import type { ReactNode } from "react";
import { Link } from "react-router";

const STEPS = [
  { n: "01", title: "Connect your application", body: "Point Spawnr at a Git repository with a Dockerfile." },
  { n: "02", title: "Save a template", body: "Images are built once and stored as a reusable application template." },
  { n: "03", title: "Spawn on demand", body: "Any team member creates an isolated, TTL-bound environment in one click." },
];

/** Split-screen layout for the login / register pages. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-background">
      {/* Brand panel */}
      <div className="hidden w-[42%] flex-col justify-between border-r border-border bg-sidebar-background p-10 lg:flex">
        <div className="flex items-center gap-2">
          <span className="status-dot bg-primary text-primary h-2.5 w-2.5" data-pulse="true" aria-hidden="true" />
          <span className="text-[15px] font-semibold tracking-tight">Spawnr</span>
        </div>
        <div>
          <p className="label-mono mb-4">Ephemeral environments</p>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            One click. An isolated, full-stack testing environment.
          </h2>
          <div className="mt-10 space-y-6">
            {STEPS.map((s) => (
              <div key={s.n} className="flex gap-4">
                <span className="font-mono text-xs text-primary">{s.n}</span>
                <div>
                  <p className="text-sm font-medium">{s.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          TTL-bound · namespace-isolated · zero DevOps required
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Link to="/login" className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="status-dot bg-primary text-primary h-2.5 w-2.5" data-pulse="true" aria-hidden="true" />
            <span className="text-[15px] font-semibold tracking-tight">Spawnr</span>
          </Link>
          {children}
        </div>
      </div>
    </div>
  );
}
