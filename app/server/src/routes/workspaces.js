import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { validate, httpError } from "../middleware/validate.js";
import { workspaceRow } from "../rows.js";

const router = Router();

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().max(500).optional().default(""),
});

const slugify = (name) =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** GET /api/workspaces — company-scoped list with counts. */
router.get("/", async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT w.*,
              (SELECT count(*) FROM repositories r WHERE r.workspace_id = w.id) AS repository_count,
              (SELECT count(*) FROM environments e
                 WHERE e.workspace_id = w.id AND e.status IN ('queued','provisioning','ready')) AS environment_count
       FROM workspaces w
       WHERE w.company_id = $1
       ORDER BY w.created_at ASC`,
      [req.user.companyId],
    );
    res.json(rows.map(workspaceRow));
  } catch (err) {
    next(err);
  }
});

/** POST /api/workspaces */
router.post("/", requireRole("admin", "developer"), validate(createSchema), async (req, res, next) => {
  try {
    const { name, description } = req.body;
    try {
      const { rows } = await query(
        `INSERT INTO workspaces (company_id, name, slug, description, created_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [req.user.companyId, name, slugify(name), description, req.user.id],
      );
      res.status(201).json(workspaceRow(rows[0]));
    } catch (err) {
      if (err.code === "23505") throw httpError(409, "A workspace with this name already exists");
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/workspaces/:id — admin only. */
router.delete("/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(
      "DELETE FROM workspaces WHERE id = $1 AND company_id = $2 RETURNING id",
      [req.params.id, req.user.companyId],
    );
    if (rows.length === 0) throw httpError(404, "Workspace not found");
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
