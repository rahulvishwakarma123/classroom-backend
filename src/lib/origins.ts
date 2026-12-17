/**
 * Returns normalized, deduplicated frontend origins allowed for CORS and Better Auth CSRF checks.
 */
export function getAllowedOrigins(): string[] {
  const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

  const devOrigins =
    process.env.NODE_ENV !== "production"
      ? ["http://localhost:5173", "http://localhost:5174"]
      : [];

  return Array.from(new Set([...configuredOrigins, ...devOrigins]));
}
