import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { z } from "zod";
import { query } from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { validate, httpError } from "../middleware/validate.js";
import { userRow } from "../rows.js";

const router = Router();

const inviteSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  role: z.enum(["admin", "developer", "reviewer"]),
});

const roleSchema = z.object({
  role: z.enum(["admin", "developer", "reviewer"]),
});

/** GET /api/employees — everyone in the company can see the member list. */
router.get("/", async (req, res, next) => {
  try {
    const { rows } = await query(
      "SELECT * FROM users WHERE company_id = $1 ORDER BY created_at ASC",
      [req.user.companyId],
    );
    res.json(rows.map(userRow));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/employees/invite — admin only.
 * Creates the account in 'invited' status with a random unusable password.
 * A full invite-email flow is out of scope for this milestone; the admin
 * shares the login page URL and the member's credentials are set on first
 * login flow (or by an admin reset) — for the FYP demo, invitees can sign in
 * after an admin shares a temporary password set here:
 * the temporary password is NOT returned to the client.
 */
router.post("/invite", requireRole("admin"), validate(inviteSchema), async (req, res, next) => {
  try {
    const { name, email, role } = req.body;
    const existing = await query("SELECT 1 FROM users WHERE email = $1", [email]);
    if (existing.rows.length > 0) throw httpError(409, "A member with this email already exists");

    const tempPassword = crypto.randomBytes(16).toString("hex");
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const { rows } = await query(
      `INSERT INTO users (company_id, name, email, password_hash, role, status)
       VALUES ($1, $2, $3, $4, $5, 'invited') RETURNING *`,
      [req.user.companyId, name, email, passwordHash, role],
    );
    res.status(201).json(userRow(rows[0]));
  } catch (err) {
    next(err);
  }
});

/** PATCH /api/employees/:id — change a member's role (admin only). */
router.patch("/:id", requireRole("admin"), validate(roleSchema), async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) throw httpError(409, "You cannot change your own role");
    const { rows } = await query(
      `UPDATE users SET role = $3
       WHERE id = $1 AND company_id = $2
       RETURNING *`,
      [req.params.id, req.user.companyId, req.body.role],
    );
    if (rows.length === 0) throw httpError(404, "Member not found");
    res.json(userRow(rows[0]));
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/employees/:id — remove a member (admin only). */
router.delete("/:id", requireRole("admin"), async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) throw httpError(409, "You cannot remove yourself");
    const { rows } = await query(
      "DELETE FROM users WHERE id = $1 AND company_id = $2 RETURNING id",
      [req.params.id, req.user.companyId],
    );
    if (rows.length === 0) throw httpError(404, "Member not found");
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
