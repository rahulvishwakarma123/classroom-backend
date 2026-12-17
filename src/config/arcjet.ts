import arcjet, { shield, detectBot } from "@arcjet/node";

const isDev = process.env.NODE_ENV === "development";

if (!process.env.ARCJET_KEY && process.env.NODE_ENV !== "test") {
  throw new Error("ARCJET_KEY env is required.");
}

export const aj = arcjet({
  key: process.env.ARCJET_KEY!,
  rules: [
    shield({
      mode: isDev ? "DRY_RUN" : "LIVE",
    }),
    detectBot({
      mode: isDev ? "DRY_RUN" : "LIVE",
      allow: isDev
        ? ["CATEGORY:SEARCH_ENGINE", "CATEGORY:PREVIEW", "POSTMAN"]
        : ["CATEGORY:SEARCH_ENGINE", "CATEGORY:PREVIEW"],
    }),
  ],
});