import mongoose from "mongoose";

const loginActivitySchema = new mongoose.Schema(
    {
        clerkId: {
            type: String,
            required: true,
            index: true
        },

        sessionId: {
            type: String,
            required: true
        },

        device: {
            type: String,
            default: "Unknown Device"
        },

        browser: {
            type: String,
            default: "Unknown Browser"
        },

        ipAddress: {
            type: String,
            default: "Unknown"
        },

        location: {
            type: String,
            default: "Unknown"
        },

        loginAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate login records for the same session.
loginActivitySchema.index(
    { clerkId: 1, sessionId: 1 },
    { unique: true }
);

// Automatically remove records older than 90 days.
loginActivitySchema.index(
    { loginAt: 1 },
    { expireAfterSeconds: 90 * 24 * 60 * 60 }
);

const LoginActivity = mongoose.model(
    "LoginActivity",
    loginActivitySchema
);

export default LoginActivity;
