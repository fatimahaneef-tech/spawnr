/** Map PostgreSQL snake_case rows to the camelCase shapes the frontend consumes. */

export const companyRow = (r) => ({ id: r.id, name: r.name, slug: r.slug, createdAt: r.created_at });

export const userRow = (r) => ({
  id: r.id,
  companyId: r.company_id,
  name: r.name,
  email: r.email,
  role: r.role,
  status: r.status,
  createdAt: r.created_at,
});

export const workspaceRow = (r) => ({
  id: r.id,
  companyId: r.company_id,
  name: r.name,
  slug: r.slug,
  description: r.description,
  createdBy: r.created_by,
  createdAt: r.created_at,
  repositoryCount: Number(r.repository_count ?? 0),
  environmentCount: Number(r.environment_count ?? 0),
});

export const repositoryRow = (r) => ({
  id: r.id,
  companyId: r.company_id,
  workspaceId: r.workspace_id,
  workspaceName: r.workspace_name,
  name: r.name,
  gitUrl: r.git_url,
  defaultBranch: r.default_branch,
  dockerfilePath: r.dockerfile_path,
  createdAt: r.created_at,
});

export const templateRow = (r) => ({
  id: r.id,
  companyId: r.company_id,
  repositoryId: r.repository_id,
  repositoryName: r.repository_name,
  name: r.name,
  status: r.status,
  createdAt: r.created_at,
});

export const environmentRow = (r) => ({
  id: r.id,
  companyId: r.company_id,
  workspaceId: r.workspace_id,
  workspaceName: r.workspace_name,
  templateId: r.template_id,
  templateName: r.template_name,
  name: r.name,
  branch: r.branch,
  status: r.status,
  previewUrl: r.preview_url,
  ttlHours: r.ttl_hours,
  createdBy: r.created_by,
  createdByName: r.created_by_name,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  destroyedAt: r.destroyed_at,
});
