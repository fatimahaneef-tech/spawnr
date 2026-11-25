import { Router } from "express";
import { query } from "../db.js";
import { environmentRow } from "../rows.js";

const router = Router();

/** GET /api/overview — dashboard statistics, company-scoped. */
router.get("/", async (req, res, next) => {
  try {
    const cid = req.user.companyId;

    await query(
      `UPDATE environments SET status = 'expired'
       WHERE company_id = $1 AND status IN ('queued','provisioning','ready') AND expires_at < now()`,
      [cid],
    );

    const [workspaces, repositories, templates, members, envCounts, recent] = await Promise.all([
      query("SELECT count(*)::int AS c FROM workspaces WHERE company_id = $1", [cid]),
      query("SELECT count(*)::int AS c FROM repositories WHERE company_id = $1", [cid]),
      query("SELECT count(*)::int AS c FROM application_templates WHERE company_id = $1", [cid]),
      query("SELECT count(*)::int AS c FROM users WHERE company_id = $1", [cid]),
      query(
        `SELECT
           count(*)::int AS total,
           count(*) FILTER (WHERE status IN ('queued','provisioning','ready'))::int AS active,
           count(*) FILTER (WHERE status = 'ready')::int AS ready,
           count(*) FILTER (WHERE status = 'failed')::int AS failed
         FROM environments WHERE company_id = $1`,
        [cid],
      ),
      query(
        `SELECT e.*, w.name AS workspace_name, t.name AS template_name, u.name AS created_by_name
         FROM environments e
         JOIN workspaces w ON w.id = e.workspace_id
         JOIN application_templates t ON t.id = e.template_id
         LEFT JOIN users u ON u.id = e.created_by
         WHERE e.company_id = $1
         ORDER BY e.created_at DESC LIMIT 6`,
        [cid],
      ),
    ]);

    res.json({
      workspaces: workspaces.rows[0].c,
      repositories: repositories.rows[0].c,
      templates: templates.rows[0].c,
      members: members.rows[0].c,
      environments: envCounts.rows[0],
      recentEnvironments: recent.rows.map(environmentRow),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
