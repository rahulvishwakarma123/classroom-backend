import AgentAPI from 'apminsight';
AgentAPI.config();

import "dotenv/config";
import express from "express";
import subjectsRouter from "./router/subjects.js";
import usersRouter from "./router/users.js";
import classesRouter from "./router/classes.js";
import enrollmentsRouter from "./router/enrollments.js";
import statesRouter from "./router/states.js";
import departmentsRouter from "./router/departments.js";
import cors from "cors";
import securityMiddleware from "./middleware/security.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";
import { getAllowedOrigins } from "./lib/origins.js";

const app = express();
const PORT = process.env.PORT || 8000;

app.use(
  cors({
    origin: getAllowedOrigins(),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Health check endpoint for Railway
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use(securityMiddleware);

// Better Auth handler - mount at specific path
app.use("/api/auth", toNodeHandler(auth));

app.use(express.json());

app.use("/api/subjects", subjectsRouter);
app.use("/api/users", usersRouter);
app.use("/api/classes", classesRouter);
app.use("/api/departments", departmentsRouter);
app.use("/api/states", statesRouter);
app.use("/api/enrollments", enrollmentsRouter);

app.get("/", (req, res) => {
  res.send("Hello, Welcome to classroom API.");
});

app.listen(PORT, () => {
  console.log(`app is running at http://localhost:${PORT}`);
});
