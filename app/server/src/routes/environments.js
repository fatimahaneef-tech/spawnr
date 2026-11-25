import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { validate, httpError } from "../middleware/validate.js";
import { environmentRow } from "../rows.js";
import { orchestrator } from "../services/orchestrator.js";

const router = Router();

const createSchema = z.object({
  workspaceId: z.string().uuid("Invalid workspace id"),
  templateId: z.string().uuid("Invalid template id"),
  name: z.string().trim().min(1, "Name is required").max(100),
  branch: z.string().trim().max(100).optional().default("main"),
  ttlHours: z.number().int().min(1).max(168),
});

const extendSchema = z.object({
  hours: z.number().int().min(1).max(168),
});

const ENV_SELECT = `
  SELECT e.*, w.name AS workspace_name, t.name AS template_name, u.name AS created_by_name
  FROM environments e
  JOIN workspaces w ON w.id = e.workspace_id
  JOIN application_templates t ON t.id = e.template_id
  LEFT JOIN users u ON u.id = e.created_by
`;

/** Expire any environment past its TTL whose expiry hasn't been recorded yet. */
async function sweepExpired(companyId) {
  await query(
    `UPDATE environments SET status = 'expired'
     WHERE company_id = $1
       AND status IN ('queued', 'provisioning', 'ready')
       AND expires_at < now()`,
    [companyId],
  );
}

/** GET /api/environments */
router.get("/", async (req, res, next) => {
  try {
    await sweepExpired(req.user.companyId);
    const { rows } = await query(
      `${ENV_SELECT} WHERE e.company_id = $1 ORDER BY e.created_at DESC`,
      [req.user.companyId],
    );
    res.json(rows.map(environmentRow));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/environments — record the request and hand it to the
 * orchestration engine. The environment starts as 'queued'; the engine
 * transitions it to provisioning/ready/failed and sets preview_url.
 */
router.post("/", requireRole("admin", "developer"), validate(createSchema), async (req, res, next) => {
  try {
    const { workspaceId, templateId, name, branch, ttlHours } = req.body;

    const tpl = await query(
      `SELECT t.id, t.status FROM application_templates t
       WHERE t.id = $1 AND t.company_id = $2`,
      [templateId, req.user.companyId],
    );
    if (tpl.rows.length === 0) throw httpError(404, "Template not found");
    if (tpl.rows[0].status !== "ready") throw httpError(409, "Template is not ready yet");

    const { rows } = await query(
      `INSERT INTO environments (company_id, workspace_id, template_id, name, branch, ttl_hours, created_by, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now() + make_interval(hours => $6))
       RETURNING *`,
      [req.user.companyId, workspaceId, templateId, name, branch, ttlHours, req.user.id],
    );

    // Fire-and-forget dispatch; failures are logged, the row stays 'queued'.
    orchestrator
      .provision({ environmentId: rows[0].id, templateId, branch })
      .catch((err) => console.error("[orchestrator] provision dispatch failed:", err.message));

    const { rows: full } = await query(`${ENV_SELECT} WHERE e.id = $1`, [rows[0].id]);
    res.status(201).json(environmentRow(full[0]));
  } catch (err) {
    next(err);
  }
});

/** POST /api/environments/:id/extend — push expires_at out by N hours. */
router.post("/:id/extend", requireRole("admin", "developer"), validate(extendSchema), async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE environments
       SET expires_at = GREATEST(now(), expires_at) + make_interval(hours => $3),
           status = CASE WHEN status = 'expired' AND preview_url IS NOT NULL THEN 'ready'
                         WHEN status = 'expired' THEN 'provisioning'
                         ELSE status END
       WHERE id = $1 AND company_id = $2 AND status != 'destroyed'
       RETURNING *`,
      [req.params.id, req.user.companyId, req.body.hours],
    );
    if (rows.length === 0) throw httpError(404, "Environment not found or already destroyed");

    orchestrator
      .extend({ environmentId: rows[0].id, expiresAt: rows[0].expires_at })
      .catch((err) => console.error("[orchestrator] extend dispatch failed:", err.message));

    res.json(environmentRow(rows[0]));
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/environments/:id — owner (developer) or admin. */
router.delete("/:id", requireRole("admin", "developer"), async (req, res, next) => {
  try {
    const found = await query(
      "SELECT id, created_by FROM environments WHERE id = $1 AND company_id = $2",
      [req.params.id, req.user.companyId],
    );
    if (found.rows.length === 0) throw httpError(404, "Environment not found");
    if (req.user.role === "developer" && found.rows[0].created_by !== req.user.id) {
      throw httpError(403, "Developers can only destroy their own environments");
    }

    await query(
      `UPDATE environments
       SET status = 'destroyed', destroyed_at = now(), preview_url = NULL
       WHERE id = $1 AND status != 'destroyed'`,
      [req.params.id],
    );

    orchestrator
      .destroy({ environmentId: req.params.id })
      .catch((err) => console.error("[orchestrator] destroy dispatch failed:", err.message));

    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
