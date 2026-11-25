/**
 * Shared domain types for the Spawnr company platform.
 * These mirror the PostgreSQL tables in server/migrations and the
 * REST API responses from the Express backend.
 */

export type Role = "admin" | "developer" | "reviewer";

export const ROLES: { value: Role; label: string; description: string }[] = [
  { value: "admin", label: "Admin", description: "Full control: members, repositories, templates, environments, settings" },
  { value: "developer", label: "Developer", description: "Create and manage environments, view repositories and templates" },
  { value: "reviewer", label: "Reviewer", description: "Read-only access to environments and preview URLs" },
];

export interface Company {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface User {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "invited";
  createdAt: string;
}

export interface Workspace {
  id: string;
  companyId: string;
  name: string;
  slug: string;
  description: string;
  createdBy: string | null;
  createdAt: string;
  repositoryCount: number;
  environmentCount: number;
}

export interface Repository {
  id: string;
  companyId: string;
  workspaceId: string;
  workspaceName?: string;
  name: string;
  gitUrl: string;
  defaultBranch: string;
  dockerfilePath: string;
  createdAt: string;
}

export type TemplateStatus = "draft" | "building" | "ready" | "failed";

export interface AppTemplate {
  id: string;
  companyId: string;
  repositoryId: string;
  repositoryName?: string;
  name: string;
  status: TemplateStatus;
  createdAt: string;
}

export type EnvironmentStatus =
  | "queued"
  | "provisioning"
  | "ready"
  | "failed"
  | "expired"
  | "destroyed";

export interface Environment {
  id: string;
  companyId: string;
  workspaceId: string;
  workspaceName?: string;
  templateId: string;
  templateName?: string;
  name: string;
  branch: string;
  status: EnvironmentStatus;
  previewUrl: string | null;
  ttlHours: number;
  createdBy: string | null;
  createdByName?: string;
  createdAt: string;
  expiresAt: string;
  destroyedAt: string | null;
}

export interface OverviewStats {
  workspaces: number;
  repositories: number;
  templates: number;
  members: number;
  environments: {
    total: number;
    active: number; // queued + provisioning + ready
    ready: number;
    failed: number;
  };
  recentEnvironments: Environment[];
}

export interface AuthSession {
  token: string;
  user: User;
  company: Company;
}

/* ---- request payloads ---- */

export interface RegisterCompanyInput {
  companyName: string;
  name: string;
  email: string;
  password: string;
}

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
}

export interface CreateRepositoryInput {
  workspaceId: string;
  name: string;
  gitUrl: string;
  defaultBranch: string;
  dockerfilePath: string;
}

export interface CreateTemplateInput {
  repositoryId: string;
  name: string;
}

export interface CreateEnvironmentInput {
  workspaceId: string;
  templateId: string;
  name: string;
  branch: string;
  ttlHours: number;
}

export interface InviteEmployeeInput {
  name: string;
  email: string;
  role: Role;
}

/** Uniform error thrown by both the HTTP client and the mock adapter. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * The contract implemented by the real HTTP client (server/) and by the
 * development mock adapter. Method names map 1:1 onto REST endpoints.
 */
export interface SpawnrApi {
  registerCompany(input: RegisterCompanyInput): Promise<AuthSession>;
  login(email: string, password: string): Promise<AuthSession>;
  me(): Promise<{ user: User; company: Company }>;

  overview(): Promise<OverviewStats>;

  listWorkspaces(): Promise<Workspace[]>;
  createWorkspace(input: CreateWorkspaceInput): Promise<Workspace>;
  deleteWorkspace(id: string): Promise<void>;

  listRepositories(): Promise<Repository[]>;
  createRepository(input: CreateRepositoryInput): Promise<Repository>;
  deleteRepository(id: string): Promise<void>;

  listTemplates(): Promise<AppTemplate[]>;
  createTemplate(input: CreateTemplateInput): Promise<AppTemplate>;

  listEnvironments(): Promise<Environment[]>;
  createEnvironment(input: CreateEnvironmentInput): Promise<Environment>;
  extendEnvironment(id: string, hours: number): Promise<Environment>;
  destroyEnvironment(id: string): Promise<void>;

  listEmployees(): Promise<User[]>;
  inviteEmployee(input: InviteEmployeeInput): Promise<User>;
  updateEmployeeRole(id: string, role: Role): Promise<User>;
  removeEmployee(id: string): Promise<void>;

  updateCompany(name: string): Promise<Company>;
}
