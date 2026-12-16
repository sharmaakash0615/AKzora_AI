
import express from "express";
import {
    getPublishedImages,
    getUser,
    setupChatPin,
    verifyChatPin,
    changeChatPin
} from "../controllers/userController.js";

import { protect } from "../middlewares/auth.js";

const userRouter = express.Router();

// Get logged-in user data
userRouter.get("/data", protect, getUser);

// Get logged-in user's published images
userRouter.get("/published-images", protect, getPublishedImages);

// Setup 6-digit chat PIN
userRouter.post("/setup-chat-pin", protect, setupChatPin);

// Verify 6-digit chat PIN
userRouter.post("/verify-chat-pin", protect, verifyChatPin);

// Change existing chat PIN
userRouter.patch("/change-chat-pin", protect, changeChatPin);

export default userRouter;
