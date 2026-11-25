import jwt from "jsonwebtoken";
import config from "../config.js";
import { query } from "../db.js";

/** Attach req.user ({ id, companyId, role, name, email }) from a Bearer JWT. */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret || "dev-only-secret");
    const { rows } = await query(
      "SELECT id, company_id, name, email, role FROM users WHERE id = $1",
      [payload.sub],
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: "Account no longer exists" });
    }
    const u = rows[0];
    req.user = { id: u.id, companyId: u.company_id, name: u.name, email: u.email, role: u.role };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

/**
 * Server-side role-based authorization.
 * Usage: router.post("/", requireRole("admin", "developer"), handler)
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Requires one of: ${roles.join(", ")}` });
    }
    next();
  };
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, companyId: user.company_id }, config.jwtSecret || "dev-only-secret", {
    expiresIn: config.jwtExpiresIn,
  });
}
