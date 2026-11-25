import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import {
  Boxes,
  ChevronsUpDown,
  FolderGit2,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { isMockMode } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateEnvironmentDialog } from "@/components/create-environment-dialog";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/environments", label: "Environments", icon: Boxes },
  { to: "/workspaces", label: "Workspaces", icon: FolderGit2 },
  { to: "/repositories", label: "Repositories", icon: GitBranch },
  { to: "/employees", label: "Employees", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];

function Wordmark() {
  return (
    <div className="flex items-center gap-2 px-1">
      <span className="relative flex h-5 w-5 items-center justify-center">
        <span className="status-dot bg-primary text-primary h-2.5 w-2.5" data-pulse="true" aria-hidden="true" />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">Spawnr</span>
      <span className="label-mono ml-1 hidden lg:inline">beta</span>
    </div>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex min-h-11 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )
          }
        >
          <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { user, company } = useAuth();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-sidebar-border px-4">
        <Wordmark />
      </div>
      <div className="px-4 pt-4 pb-2">
        <p className="label-mono">Workspace</p>
        <div className="mt-1.5 flex min-h-11 items-center justify-between rounded-md border border-sidebar-border bg-sidebar-accent/40 px-2.5">
          <span className="truncate text-sm font-medium text-sidebar-accent-foreground">
            {company?.name ?? "—"}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>
      <div className="mt-2 flex-1 overflow-y-auto">
        <NavItems onNavigate={onNavigate} />
      </div>
      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-[11px] font-semibold text-primary">
            {user?.name?.slice(0, 2).toUpperCase() ?? "??"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-sidebar-accent-foreground">{user?.name}</p>
            <p className="label-mono capitalize">{user?.role}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { user, company, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border bg-sidebar-background md:block">
        <SidebarBody />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:pl-60">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="min-h-11 min-w-11 md:hidden" aria-label="Open navigation">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 border-sidebar-border bg-sidebar-background p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarBody onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            {isMockMode ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-status-provisioning/30 bg-status-provisioning/10 px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-status-provisioning">
                Mock mode
              </span>
            ) : null}
          </div>

          <CreateEnvironmentDialog
            trigger={
              <Button size="sm" className="min-h-11 gap-1.5 sm:min-h-9">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Create environment</span>
                <span className="sm:hidden">Create</span>
              </Button>
            }
            onCreated={() => navigate("/environments")}
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label="Account menu">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 font-mono text-[11px] font-semibold text-primary">
                  {user?.name?.slice(0, 2).toUpperCase() ?? "??"}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <p className="truncate text-sm font-medium">{user?.name}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">{user?.email}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{company?.name}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/settings")} className="min-h-11">
                <Settings className="mr-2 h-4 w-4" aria-hidden="true" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-11 text-status-failed focus:text-status-failed"
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
              >
                <LogOut className="mr-2 h-4 w-4" aria-hidden="true" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {isMockMode ? (
          <div className="border-b border-status-provisioning/25 border-l-2 border-l-status-provisioning bg-status-provisioning/5 px-4 py-2">
            <p className="text-xs text-status-provisioning">
              <span className="font-mono font-semibold uppercase tracking-wider">Development mock mode</span>
              {" — "}the Express API is not connected. Data lives only in this browser; environment
              provisioning is simulated. No containers are created.
            </p>
          </div>
        ) : null}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
