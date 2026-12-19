import "./config/env.js";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import seedSuperAdmin from "./config/seedSuperAdmin.js";
import { isOriginAllowed, validateSecurityEnv } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/errorHandler.js";
import {
  sanitizeRequest,
  apiLimiter,
  aiLimiter,
} from "./middlewares/securityMiddleware.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import mentorshipRoutes from "./routes/mentorshipRoutes.js";
import referralRoutes from "./routes/referralRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import collegeRoutes from "./routes/collegeRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import collegeAdminRoutes from "./routes/collegeAdminRoutes.js";
import alumniRoutes from "./routes/alumniRoutes.js";
import donationRoutes from "./routes/donationRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import superAdminRoutes from "./routes/superAdminRoutes.js";
import noticeRoutes from "./routes/noticeRoutes.js";
import goalRoutes from "./routes/goalRoutes.js";
import gamificationRoutes from "./routes/gamificationRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";
import driveRoutes from "./routes/driveRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";
import { initSocket } from "./services/socketService.js";

const app = express();
const server = http.createServer(app);

// Respect reverse proxy headers (Render / Vercel / Nginx) for accurate rate-limiting & IP logging
app.set("trust proxy", 1);

// Initialize Socket.io
const io = initSocket(server);

// Core security & performance middleware
app.use(helmet());
app.use(compression());
app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    exposedHeaders: ["RateLimit", "RateLimit-Policy", "Retry-After"],
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(sanitizeRequest);

app.get("/", (req, res) =>
  res.json({ message: "Campus Nexus API", version: "2.0", status: "ok" })
);

// Rate limiting across API surface
app.use("/api", apiLimiter);

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/colleges", collegeRoutes);
app.use("/api/mentorship", mentorshipRoutes);
app.use("/api/referrals", referralRoutes);
app.use("/api/ai", aiLimiter, aiRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/college-admin", collegeAdminRoutes);
app.use("/api/alumni", alumniRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/super", superAdminRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/goals", goalRoutes);
app.use("/api/gamification", gamificationRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/drives", driveRoutes);
app.use("/api/search", searchRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

let isShuttingDown = false;

const gracefulShutdown = (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n🛑 Received ${signal}. Gracefully shutting down Campus Nexus server...`);

  const forceExitTimer = setTimeout(() => {
    console.error("❌ Graceful shutdown timed out. Forcing exit.");
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  const closeDatabaseAndExit = async () => {
    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
      }
      clearTimeout(forceExitTimer);
      process.exit(0);
    } catch (err) {
      console.error("❌ Error closing MongoDB connection:", err.message);
      clearTimeout(forceExitTimer);
      process.exit(1);
    }
  };

  if (io) {
    io.close(() => {
      if (server.listening) {
        server.close(closeDatabaseAndExit);
      } else {
        closeDatabaseAndExit();
      }
    });
  } else if (server.listening) {
    server.close(closeDatabaseAndExit);
  } else {
    closeDatabaseAndExit();
  }
};

const startServer = async (port = PORT) => {
  validateSecurityEnv();
  await connectDB();
  await seedSuperAdmin();

  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off("listening", onListening);
      if (err.code === "EADDRINUSE") {
        console.error(
          `\n❌ Port ${port} is already in use. Stop the other process first.\n`
        );
      }
      reject(err);
    };

    const onListening = () => {
      server.off("error", onError);
      console.log(
        `🚀 Campus Nexus server on port ${port} [${process.env.NODE_ENV || "development"}]`
      );
      resolve(server);
    };

    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port);
  });
};

const normalizeEntryPath = (targetPath) => {
  if (!targetPath) return "";
  let resolved;
  try {
    resolved = fs.realpathSync(targetPath);
  } catch {
    resolved = path.resolve(targetPath);
  }
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
};

const isDirectRun =
  Boolean(process.argv[1]) &&
  normalizeEntryPath(process.argv[1]) ===
    normalizeEntryPath(fileURLToPath(import.meta.url));

if (isDirectRun && process.env.NODE_ENV !== "test") {
  process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.once("SIGINT", () => gracefulShutdown("SIGINT"));

  startServer().catch((err) => {
    console.error("❌ Failed to start server:", err.message);
    process.exit(1);
  });
}

export { app, server, startServer };
