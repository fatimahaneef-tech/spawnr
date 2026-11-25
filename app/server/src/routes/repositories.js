import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { validate, httpError } from "../middleware/validate.js";
import { repositoryRow } from "../rows.js";

const router = Router();

const createSchema = z.object({
  workspaceId: z.string().uuid("Invalid workspace id"),
  name: z.string().trim().min(1, "Name is required").max(100),
  gitUrl: z
    .string()
    .trim()
    .max(500)
    .regex(/^(https?:\/\/|git@)[\w./:@-]+$/, "Invalid Git URL"),
  defaultBranch: z.string().trim().max(100).optional().default("main"),
  dockerfilePath: z.string().trim().max(200).optional().default("Dockerfile"),
});

/** GET /api/repositories */
router.get("/", async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT r.*, w.name AS workspace_name
       FROM repositories r
       JOIN workspaces w ON w.id = r.workspace_id
       WHERE r.company_id = $1
       ORDER BY r.created_at ASC`,
      [req.user.companyId],
    );
    res.json(rows.map(repositoryRow));
  } catch (err) {
    next(err);
  }
});

/** POST /api/repositories */
router.post("/", requireRole("admin", "developer"), validate(createSchema), async (req, res, next) => {
  try {
    const { workspaceId, name, gitUrl, defaultBranch, dockerfilePath } = req.body;

    // ensure the workspace belongs to the caller's company
    const ws = await query("SELECT 1 FROM workspaces WHERE id = $1 AND company_id = $2", [
      workspaceId,
      req.user.companyId,
    ]);
    if (ws.rows.length === 0) throw httpError(404, "Workspace not found");

    try {
      const { rows } = await query(
        `INSERT INTO repositories (company_id, workspace_id, name, git_url, default_branch, dockerfile_path)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [req.user.companyId, workspaceId, name, gitUrl, defaultBranch, dockerfilePath],
      );
      res.status(201).json(repositoryRow(rows[0]));
    } catch (err) {
      if (err.code === "23505") throw httpError(409, "This repository is already connected to the workspace");
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/repositories/:id — admin only. */
router.delete("/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(
      "DELETE FROM repositories WHERE id = $1 AND company_id = $2 RETURNING id",
      [req.params.id, req.user.companyId],
    );
    if (rows.length === 0) throw httpError(404, "Repository not found");
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
