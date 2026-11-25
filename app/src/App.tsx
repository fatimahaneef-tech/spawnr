import { Navigate, Route, Routes, useLocation } from "react-router";
import { useAuth } from "@/lib/auth";
import { AppLayout } from "@/components/app-layout";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import OverviewPage from "@/pages/overview";
import EnvironmentsPage from "@/pages/environments";
import WorkspacesPage from "@/pages/workspaces";
import RepositoriesPage from "@/pages/repositories";
import EmployeesPage from "@/pages/employees";
import SettingsPage from "@/pages/settings";
import NotFoundPage from "@/pages/not-found";

function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <span className="status-dot bg-primary text-primary h-2.5 w-2.5" data-pulse="true" aria-label="Loading" />
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <>{children}</>;
}

function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <RedirectIfAuthed>
            <LoginPage />
          </RedirectIfAuthed>
        }
      />
      <Route
        path="/register"
        element={
          <RedirectIfAuthed>
            <RegisterPage />
          </RedirectIfAuthed>
        }
      />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<OverviewPage />} />
        <Route path="/environments" element={<EnvironmentsPage />} />
        <Route path="/workspaces" element={<WorkspacesPage />} />
        <Route path="/repositories" element={<RepositoriesPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
