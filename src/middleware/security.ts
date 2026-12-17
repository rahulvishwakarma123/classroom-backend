import { Request, Response, NextFunction } from "express";
import { aj } from "../config/arcjet.js";
import { ArcjetNodeRequest, slidingWindow } from "@arcjet/node";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";

type RateLimitRole = "admin" | "teacher" | "student" | "guest";

const ROLE_LIMITS: Record<
  RateLimitRole,
  { limit: number; message: string; retryAfter: number }
> = {
  admin: {
    limit: 120,
    message: "Admin request limit exceeded (120 per minute). Slow down.",
    retryAfter: 30,
  },
  teacher: {
    limit: 60,
    message: "Teacher request limit exceeded (60 per minute). Please wait.",
    retryAfter: 45,
  },
  student: {
    limit: 60,
    message: "Student request limit exceeded (60 per minute). Please wait.",
    retryAfter: 60,
  },
  guest: {
    limit: 30,
    message:
      "Guest request limit exceeded (30 per minute). Please sign up for greater limits.",
    retryAfter: 60,
  },
};

const roleClients = {
  admin: aj.withRule(
    slidingWindow({
      mode: "LIVE",
      interval: "1m",
      max: ROLE_LIMITS.admin.limit,
    }),
  ),
  teacher: aj.withRule(
    slidingWindow({
      mode: "LIVE",
      interval: "1m",
      max: ROLE_LIMITS.teacher.limit,
    }),
  ),
  student: aj.withRule(
    slidingWindow({
      mode: "LIVE",
      interval: "1m",
      max: ROLE_LIMITS.student.limit,
    }),
  ),
  guest: aj.withRule(
    slidingWindow({
      mode: "LIVE",
      interval: "1m",
      max: ROLE_LIMITS.guest.limit,
    }),
  ),
};

const securityMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (process.env.NODE_ENV === "test" || req.method === "OPTIONS") {
    return next();
  }

  try {
    // Verify session using Web Headers so cookies are read properly
    let role: RateLimitRole = "guest";

    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      const sessionRole = session?.user?.role as RateLimitRole | undefined;
      if (sessionRole && sessionRole in ROLE_LIMITS) {
        role = sessionRole;
      }
    } catch (error) {
      // If session verification fails, treat as guest
      console.log("Session verification failed, treating as guest:", error);
    }

    const { message, retryAfter } = ROLE_LIMITS[role];
    const client = roleClients[role];

    const arcjetRequest: ArcjetNodeRequest = {
      headers: req.headers,
      method: req.method,
      url: req.originalUrl ?? req.url,
      socket: {
        remoteAddress: req.socket.remoteAddress ?? req.ip ?? "0.0.0.0",
      },
    };

    const decision = await client.protect(arcjetRequest);

    if (decision.isDenied()) {
      if (decision.reason.isBot()) {
        return res.status(403).json({
          error: "Forbidden",
          message: "auto requests are not allowed",
        });
      }

      if (decision.reason.isRateLimit()) {
        res.setHeader("Retry-After", String(retryAfter));
        return res.status(429).json({
          error: "Too Many Requests",
          message: message,
          retryAfter: retryAfter,
        });
      }

      if (decision.reason.isShield()) {
        return res.status(403).json({
          error: "Forbidden",
          message: "Request blocked by security policy.",
        });
      }
    }

    next();
  } catch (error) {
    console.log(`arcjet middleware error`, error);
    res.status(500).json({
      error: "Internal Error",
      message: "Something went wrong with security middleware",
    });
  }
};

export default securityMiddleware;
