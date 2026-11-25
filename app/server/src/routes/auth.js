import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { query, withTransaction } from "../db.js";
import { signToken, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { companyRow, userRow } from "../rows.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts, try again later" },
});

const slugify = (name) =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const registerSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is too short").max(100),
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, "Password is required"),
});

/** POST /api/auth/register — create a company and its first admin user. */
router.post("/register", authLimiter, validate(registerSchema), async (req, res, next) => {
  try {
    const { companyName, name, email, password } = req.body;

    const existing = await query("SELECT 1 FROM users WHERE email = $1", [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const { user, company } = await withTransaction(async (client) => {
      let slug = slugify(companyName);
      // keep slugs unique without leaking which slugs exist
      let suffix = 0;
      for (;;) {
        const clash = await client.query("SELECT 1 FROM companies WHERE slug = $1", [slug]);
        if (clash.rows.length === 0) break;
        suffix += 1;
        slug = `${slugify(companyName)}-${suffix}`;
      }
      const companyRes = await client.query(
        "INSERT INTO companies (name, slug) VALUES ($1, $2) RETURNING *",
        [companyName, slug],
      );
      const userRes = await client.query(
        `INSERT INTO users (company_id, name, email, password_hash, role)
         VALUES ($1, $2, $3, $4, 'admin') RETURNING *`,
        [companyRes.rows[0].id, name, email, passwordHash],
      );
      return { user: userRes.rows[0], company: companyRes.rows[0] };
    });

    res.status(201).json({
      token: signToken(user),
      user: userRow(user),
      company: companyRow(company),
    });
  } catch (err) {
    next(err);
  }
});

/** POST /api/auth/login */
router.post("/login", authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { rows } = await query("SELECT * FROM users WHERE email = $1", [email]);
    const user = rows[0];
    // Constant-shape failure: same message whether the email or password is wrong.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const companyRes = await query("SELECT * FROM companies WHERE id = $1", [user.company_id]);
    res.json({
      token: signToken(user),
      user: userRow(user),
      company: companyRow(companyRes.rows[0]),
    });
  } catch (err) {
    next(err);
  }
});

/** GET /api/auth/me */
router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query("SELECT * FROM companies WHERE id = $1", [req.user.companyId]);
    res.json({ user: req.user, company: companyRow(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
