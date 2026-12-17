
import express from "express";

import {
    createChat,
    deleteChat,
    deleteAllChats,
    exportMyData,
    getChats,
    renameChat,
    updateChatPin,
    lockChat,
    unlockChat
} from "../controllers/chatController.js";

import { protect } from "../middlewares/auth.js";

const chatRouter = express.Router();

// Protect all chat routes with Clerk authentication
chatRouter.use(protect);

// Create and fetch chats
chatRouter.get("/create", createChat);
chatRouter.get("/get", getChats);

// Export all user data
chatRouter.get("/export", exportMyData);

// Rename, pin and lock chats
chatRouter.patch("/rename", renameChat);
chatRouter.patch("/pin", updateChatPin);
chatRouter.patch("/lock", lockChat);

// Unlock a locked chat using PIN
chatRouter.post("/unlock", unlockChat);

// Delete a single chat
chatRouter.post("/delete", deleteChat);

// Delete all chats of logged-in user
chatRouter.delete("/delete-all", deleteAllChats);

export default chatRouter;
