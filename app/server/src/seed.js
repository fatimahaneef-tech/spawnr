/**
 * Seed a demo company (admin@demo.dev / demo-password-123) with a workspace,
 * repository, template, and one environment. Run AFTER migrations:
 *
 *   npm run seed
 */
import bcrypt from "bcryptjs";
import { pool, withTransaction } from "./db.js";

async function main() {
  await withTransaction(async (client) => {
    const existing = await client.query("SELECT 1 FROM users WHERE email = 'admin@demo.dev'");
    if (existing.rows.length > 0) {
      console.log("Demo data already seeded.");
      return;
    }

    const company = await client.query(
      "INSERT INTO companies (name, slug) VALUES ('Demo Labs', 'demo-labs') RETURNING id",
    );
    const companyId = company.rows[0].id;

    const hash = await bcrypt.hash("demo-password-123", 10);
    const admin = await client.query(
      `INSERT INTO users (company_id, name, email, password_hash, role)
       VALUES ($1, 'Demo Admin', 'admin@demo.dev', $2, 'admin') RETURNING id`,
      [companyId, hash],
    );

    const ws = await client.query(
      `INSERT INTO workspaces (company_id, name, slug, description, created_by)
       VALUES ($1, 'Food Delivery App', 'food-delivery-app',
               'React frontend + Node API + PostgreSQL, with seed data.', $2) RETURNING id`,
      [companyId, admin.rows[0].id],
    );

    const repo = await client.query(
      `INSERT INTO repositories (company_id, workspace_id, name, git_url, default_branch, dockerfile_path)
       VALUES ($1, $2, 'food-delivery-api', 'https://github.com/demo/food-delivery-api.git', 'main', 'Dockerfile') RETURNING id`,
      [companyId, ws.rows[0].id],
    );

    const tpl = await client.query(
      `INSERT INTO application_templates (company_id, repository_id, name, status)
       VALUES ($1, $2, 'food-delivery-fullstack-v1', 'ready') RETURNING id`,
      [companyId, repo.rows[0].id],
    );

    await client.query(
      `INSERT INTO environments (company_id, workspace_id, template_id, name, branch, status, ttl_hours, created_by, expires_at)
       VALUES ($1, $2, $3, 'demo-review', 'main', 'queued', 8, $4, now() + interval '8 hours')`,
      [companyId, ws.rows[0].id, tpl.rows[0].id, admin.rows[0].id],
    );
  });

  await pool.end();
  console.log("Seeded demo company. Sign in with admin@demo.dev / demo-password-123");
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
