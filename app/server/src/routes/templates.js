import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { validate, httpError } from "../middleware/validate.js";
import { templateRow } from "../rows.js";

const router = Router();

const createSchema = z.object({
  repositoryId: z.string().uuid("Invalid repository id"),
  name: z.string().trim().min(1, "Name is required").max(100),
});

/** GET /api/templates */
router.get("/", async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT t.*, r.name AS repository_name
       FROM application_templates t
       JOIN repositories r ON r.id = t.repository_id
       WHERE t.company_id = $1
       ORDER BY t.created_at ASC`,
      [req.user.companyId],
    );
    res.json(rows.map(templateRow));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/templates — register a template and mark it ready.
 *
 * In this milestone the API only records template metadata. Once the Python
 * orchestration engine is connected, it will pick up 'draft'/'building'
 * templates, build the container images, and flip status to 'ready'.
 * For now we set status = 'ready' when ORCHESTRATOR_URL is unset so teams can
 * exercise the full dashboard workflow against the metadata store.
 */
router.post("/", requireRole("admin", "developer"), validate(createSchema), async (req, res, next) => {
  try {
    const { repositoryId, name } = req.body;

    const repo = await query("SELECT 1 FROM repositories WHERE id = $1 AND company_id = $2", [
      repositoryId,
      req.user.companyId,
    ]);
    if (repo.rows.length === 0) throw httpError(404, "Repository not found");

    const status = process.env.ORCHESTRATOR_URL ? "building" : "ready";

    try {
      const { rows } = await query(
        `INSERT INTO application_templates (company_id, repository_id, name, status)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [req.user.companyId, repositoryId, name, status],
      );
      res.status(201).json(templateRow(rows[0]));
    } catch (err) {
      if (err.code === "23505") throw httpError(409, "A template with this name already exists for this repository");
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

export default router;
