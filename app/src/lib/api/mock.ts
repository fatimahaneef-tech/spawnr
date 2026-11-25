/**
 * DEVELOPMENT MOCK MODE
 * ---------------------
 * A localStorage-backed stand-in for the Express + PostgreSQL backend.
 * It exists so the dashboard can be exercised (and previewed) before the
 * real API and the Python orchestration engine are connected.
 *
 * - Passwords are stored PLAINTEXT here on purpose: this is demo data in
 *   your own browser, never a credential store. The real backend uses bcrypt.
 * - Environment "provisioning" is simulated client-side (queued →
 *   provisioning → ready with a fake preview URL). No containers are
 *   created. The UI labels this mode clearly wherever it is active.
 */
import {
  ApiError,
  type AppTemplate,
  type AuthSession,
  type Company,
  type Environment,
  type OverviewStats,
  type Repository,
  type Role,
  type SpawnrApi,
  type User,
  type Workspace,
} from "./types";

const DB_KEY = "spawnr_mock_db_v1";
const SESSION_KEY = "spawnr_mock_session_v1";
const LATENCY_MS = 300;
const PROVISION_MS = 6000;

interface MockUserRow extends User {
  password: string;
}

interface MockDb {
  companies: Company[];
  users: MockUserRow[];
  workspaces: Workspace[];
  repositories: Repository[];
  templates: AppTemplate[];
  environments: Environment[];
}

function emptyDb(): MockDb {
  return { companies: [], users: [], workspaces: [], repositories: [], templates: [], environments: [] };
}

function load(): MockDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    return raw ? (JSON.parse(raw) as MockDb) : emptyDb();
  } catch {
    return emptyDb();
  }
}

function save(db: MockDb) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function uid(): string {
  return crypto.randomUUID();
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function delay() {
  return new Promise((r) => setTimeout(r, LATENCY_MS + Math.random() * 200));
}

/** Advance environment statuses based on elapsed time (simulated lifecycle). */
function tick(db: MockDb) {
  const now = Date.now();
  for (const env of db.environments) {
    if (env.status === "destroyed" || env.status === "failed") continue;
    if (now >= new Date(env.expiresAt).getTime()) {
      if (env.status !== "expired") env.status = "expired";
      continue;
    }
    const age = now - new Date(env.createdAt).getTime();
    if (env.status === "queued" && age > 1200) env.status = "provisioning";
    if (env.status === "provisioning" && age > PROVISION_MS) {
      env.status = "ready";
      env.previewUrl = `https://${slugify(env.name)}--${slugify(env.branch)}.preview.spawnr.dev`;
    }
  }
}

function requireSession(db: MockDb): MockUserRow {
  const userId = localStorage.getItem(SESSION_KEY);
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new ApiError(401, "Not authenticated");
  return user;
}

function requireRole(user: MockUserRow, roles: Role[]) {
  if (!roles.includes(user.role)) {
    throw new ApiError(403, `Requires one of: ${roles.join(", ")}`);
  }
}

function publicUser(u: MockUserRow): User {
  const { password: _password, ...rest } = u;
  return rest;
}

function decorateEnvironment(db: MockDb, env: Environment): Environment {
  const ws = db.workspaces.find((w) => w.id === env.workspaceId);
  const tpl = db.templates.find((t) => t.id === env.templateId);
  const creator = db.users.find((u) => u.id === env.createdBy);
  return {
    ...env,
    workspaceName: ws?.name,
    templateName: tpl?.name,
    createdByName: creator?.name,
  };
}

export const mockApi: SpawnrApi = {
  async registerCompany(input) {
    await delay();
    const db = load();
    const email = input.email.toLowerCase().trim();
    if (db.users.some((u) => u.email === email)) {
      throw new ApiError(409, "An account with this email already exists");
    }
    const company: Company = {
      id: uid(),
      name: input.companyName,
      slug: slugify(input.companyName),
      createdAt: new Date().toISOString(),
    };
    const user: MockUserRow = {
      id: uid(),
      companyId: company.id,
      name: input.name,
      email,
      role: "admin",
      status: "active",
      createdAt: new Date().toISOString(),
      password: input.password,
    };
    db.companies.push(company);
    db.users.push(user);
    save(db);
    localStorage.setItem(SESSION_KEY, user.id);
    const session: AuthSession = { token: `mock.${user.id}`, user: publicUser(user), company };
    localStorage.setItem("spawnr_token", session.token);
    return session;
  },

  async login(email, password) {
    await delay();
    const db = load();
    const user = db.users.find((u) => u.email === email.toLowerCase().trim());
    if (!user || user.password !== password) {
      throw new ApiError(401, "Invalid email or password");
    }
    const company = db.companies.find((c) => c.id === user.companyId);
    if (!company) throw new ApiError(500, "Company not found for this account");
    localStorage.setItem(SESSION_KEY, user.id);
    const session: AuthSession = { token: `mock.${user.id}`, user: publicUser(user), company };
    localStorage.setItem("spawnr_token", session.token);
    return session;
  },

  async me() {
    await delay();
    const db = load();
    const user = requireSession(db);
    const company = db.companies.find((c) => c.id === user.companyId);
    if (!company) throw new ApiError(500, "Company not found");
    return { user: publicUser(user), company };
  },

  async overview() {
    await delay();
    const db = load();
    tick(db);
    save(db);
    const me = requireSession(db);
    const cid = me.companyId;
    const envs = db.environments.filter((e) => e.companyId === cid);
    const active = envs.filter((e) => ["queued", "provisioning", "ready"].includes(e.status));
    return {
      workspaces: db.workspaces.filter((w) => w.companyId === cid).length,
      repositories: db.repositories.filter((r) => r.companyId === cid).length,
      templates: db.templates.filter((t) => t.companyId === cid).length,
      members: db.users.filter((u) => u.companyId === cid).length,
      environments: {
        total: envs.length,
        active: active.length,
        ready: envs.filter((e) => e.status === "ready").length,
        failed: envs.filter((e) => e.status === "failed").length,
      },
      recentEnvironments: envs
        .slice()
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        .slice(0, 6)
        .map((e) => decorateEnvironment(db, e)),
    } satisfies OverviewStats;
  },

  async listWorkspaces() {
    await delay();
    const db = load();
    tick(db);
    const me = requireSession(db);
    return db.workspaces
      .filter((w) => w.companyId === me.companyId)
      .map((w) => ({
        ...w,
        repositoryCount: db.repositories.filter((r) => r.workspaceId === w.id).length,
        environmentCount: db.environments.filter(
          (e) => e.workspaceId === w.id && ["queued", "provisioning", "ready"].includes(e.status),
        ).length,
      }));
  },

  async createWorkspace(input) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin", "developer"]);
    if (!input.name.trim()) throw new ApiError(400, "Workspace name is required");
    const ws: Workspace = {
      id: uid(),
      companyId: me.companyId,
      name: input.name.trim(),
      slug: slugify(input.name),
      description: input.description?.trim() ?? "",
      createdBy: me.id,
      createdAt: new Date().toISOString(),
      repositoryCount: 0,
      environmentCount: 0,
    };
    db.workspaces.push(ws);
    save(db);
    return ws;
  },

  async deleteWorkspace(id) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin"]);
    const ws = db.workspaces.find((w) => w.id === id && w.companyId === me.companyId);
    if (!ws) throw new ApiError(404, "Workspace not found");
    db.workspaces = db.workspaces.filter((w) => w.id !== id);
    db.repositories = db.repositories.filter((r) => r.workspaceId !== id);
    db.environments = db.environments.filter((e) => e.workspaceId !== id);
    save(db);
  },

  async listRepositories() {
    await delay();
    const db = load();
    const me = requireSession(db);
    return db.repositories
      .filter((r) => r.companyId === me.companyId)
      .map((r) => ({ ...r, workspaceName: db.workspaces.find((w) => w.id === r.workspaceId)?.name }));
  },

  async createRepository(input) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin", "developer"]);
    if (!input.gitUrl.trim()) throw new ApiError(400, "Git URL is required");
    const repo: Repository = {
      id: uid(),
      companyId: me.companyId,
      workspaceId: input.workspaceId,
      name: input.name.trim(),
      gitUrl: input.gitUrl.trim(),
      defaultBranch: input.defaultBranch.trim() || "main",
      dockerfilePath: input.dockerfilePath.trim() || "Dockerfile",
      createdAt: new Date().toISOString(),
    };
    db.repositories.push(repo);
    save(db);
    return repo;
  },

  async deleteRepository(id) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin"]);
    db.repositories = db.repositories.filter((r) => !(r.id === id && r.companyId === me.companyId));
    db.templates = db.templates.filter((t) => t.repositoryId !== id);
    save(db);
  },

  async listTemplates() {
    await delay();
    const db = load();
    const me = requireSession(db);
    // simulate a template "build" finishing shortly after creation
    for (const t of db.templates) {
      if (t.status === "building" && Date.now() - +new Date(t.createdAt) > 5000) t.status = "ready";
    }
    save(db);
    return db.templates
      .filter((t) => t.companyId === me.companyId)
      .map((t) => ({ ...t, repositoryName: db.repositories.find((r) => r.id === t.repositoryId)?.name }));
  },

  async createTemplate(input) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin", "developer"]);
    const repo = db.repositories.find((r) => r.id === input.repositoryId && r.companyId === me.companyId);
    if (!repo) throw new ApiError(404, "Repository not found");
    const tpl: AppTemplate = {
      id: uid(),
      companyId: me.companyId,
      repositoryId: input.repositoryId,
      name: input.name.trim(),
      status: "building", // mock: becomes "ready" after a few seconds
      createdAt: new Date().toISOString(),
    };
    db.templates.push(tpl);
    save(db);
    return tpl;
  },

  async listEnvironments() {
    await delay();
    const db = load();
    tick(db);
    save(db);
    const me = requireSession(db);
    return db.environments
      .filter((e) => e.companyId === me.companyId)
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
      .map((e) => decorateEnvironment(db, e));
  },

  async createEnvironment(input) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin", "developer"]);
    const env: Environment = {
      id: uid(),
      companyId: me.companyId,
      workspaceId: input.workspaceId,
      templateId: input.templateId,
      name: input.name.trim(),
      branch: input.branch.trim() || "main",
      status: "queued",
      previewUrl: null,
      ttlHours: input.ttlHours,
      createdBy: me.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + input.ttlHours * 3600_000).toISOString(),
      destroyedAt: null,
    };
    db.environments.push(env);
    save(db);
    return decorateEnvironment(db, env);
  },

  async extendEnvironment(id, hours) {
    await delay();
    const db = load();
    const me = requireSession(db);
    const env = db.environments.find((e) => e.id === id && e.companyId === me.companyId);
    if (!env) throw new ApiError(404, "Environment not found");
    if (env.status === "destroyed") throw new ApiError(409, "Environment has been destroyed");
    const base = Math.max(Date.now(), +new Date(env.expiresAt));
    env.expiresAt = new Date(base + hours * 3600_000).toISOString();
    if (env.status === "expired") env.status = env.previewUrl ? "ready" : "provisioning";
    save(db);
    return decorateEnvironment(db, env);
  },

  async destroyEnvironment(id) {
    await delay();
    const db = load();
    const me = requireSession(db);
    const env = db.environments.find((e) => e.id === id && e.companyId === me.companyId);
    if (!env) throw new ApiError(404, "Environment not found");
    if (me.role === "developer" && env.createdBy !== me.id) {
      throw new ApiError(403, "Developers can only destroy their own environments");
    }
    requireRole(me, ["admin", "developer"]);
    env.status = "destroyed";
    env.destroyedAt = new Date().toISOString();
    env.previewUrl = null;
    save(db);
  },

  async listEmployees() {
    await delay();
    const db = load();
    const me = requireSession(db);
    return db.users.filter((u) => u.companyId === me.companyId).map(publicUser);
  },

  async inviteEmployee(input) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin"]);
    const email = input.email.toLowerCase().trim();
    if (db.users.some((u) => u.email === email)) {
      throw new ApiError(409, "A member with this email already exists");
    }
    const user: MockUserRow = {
      id: uid(),
      companyId: me.companyId,
      name: input.name.trim(),
      email,
      role: input.role,
      status: "invited",
      createdAt: new Date().toISOString(),
      password: "mock-invite",
    };
    db.users.push(user);
    save(db);
    return publicUser(user);
  },

  async updateEmployeeRole(id, role) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin"]);
    const user = db.users.find((u) => u.id === id && u.companyId === me.companyId);
    if (!user) throw new ApiError(404, "Member not found");
    if (user.id === me.id) throw new ApiError(409, "You cannot change your own role");
    user.role = role;
    save(db);
    return publicUser(user);
  },

  async removeEmployee(id) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin"]);
    if (id === me.id) throw new ApiError(409, "You cannot remove yourself");
    db.users = db.users.filter((u) => !(u.id === id && u.companyId === me.companyId));
    save(db);
  },

  async updateCompany(name) {
    await delay();
    const db = load();
    const me = requireSession(db);
    requireRole(me, ["admin"]);
    const company = db.companies.find((c) => c.id === me.companyId);
    if (!company) throw new ApiError(404, "Company not found");
    company.name = name.trim();
    company.slug = slugify(name);
    save(db);
    return company;
  },
};
