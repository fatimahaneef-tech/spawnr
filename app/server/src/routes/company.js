import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { validate, httpError } from "../middleware/validate.js";
import { companyRow } from "../rows.js";

const router = Router();

const updateSchema = z.object({
  name: z.string().trim().min(2, "Company name is too short").max(100),
});

/** PATCH /api/company — update the company profile (admin only). */
router.patch("/", requireRole("admin"), validate(updateSchema), async (req, res, next) => {
  try {
    const { rows } = await query(
      "UPDATE companies SET name = $2 WHERE id = $1 RETURNING *",
      [req.user.companyId, req.body.name],
    );
    if (rows.length === 0) throw httpError(404, "Company not found");
    res.json(companyRow(rows[0]));
  } catch (err) {
    next(err);
  }
});

export default router;
