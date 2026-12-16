
import express from "express";

import {
    getActiveSessions,
    revokeSession,
    revokeOtherSessions
} from "../controllers/sessionController.js";

import { protect } from "../middlewares/auth.js";

const sessionRouter = express.Router();

// Get all active sessions
sessionRouter.get("/", protect, getActiveSessions);

// Revoke all other sessions
sessionRouter.delete("/revoke-others", protect, revokeOtherSessions);

// Revoke a specific session
sessionRouter.delete("/:id", protect, revokeSession);

export default sessionRouter;
