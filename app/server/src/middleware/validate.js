import { ZodError } from "zod";

/** Validate req.body against a Zod schema; 400 with a readable message on failure. */
export function validate(schema) {
  return (req, res, next) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const issue = err.issues[0];
        return res.status(400).json({ error: `${issue.path.join(".") || "body"}: ${issue.message}` });
      }
      next(err);
    }
  };
}

/** JSON error handler — keep stack traces and internals out of responses. */
export function errorHandler(err, _req, res, _next) {
  console.error(err);
  const status = err.status ?? 500;
  const message = status < 500 ? err.message : "Internal server error";
  res.status(status).json({ error: message });
}

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}
