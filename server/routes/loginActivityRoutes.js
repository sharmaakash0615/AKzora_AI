import express from "express";

import {
    getLoginActivity
} from "../controllers/loginActivityController.js";

import { protect } from "../middlewares/auth.js";

const loginActivityRouter = express.Router();

// Get recent login activity
loginActivityRouter.get("/", protect, getLoginActivity);

export default loginActivityRouter;
