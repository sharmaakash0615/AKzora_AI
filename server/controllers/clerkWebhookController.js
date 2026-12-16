
import { verifyWebhook } from "@clerk/express/webhooks";
import { clerkClient } from "@clerk/express";
import LoginActivity from "../models/LoginActivity.js";

export const handleClerkWebhook = async (req, res) => {
    try {
        // Verify Clerk webhook signature
        const event = await verifyWebhook(req);

        // Handle new session creation
        if (event.type === "session.created") {
            const {
                id,
                user_id,
                created_at
            } = event.data;

            if (!id || !user_id) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid session event data"
                });
            }

            let device = "Unknown Device";
            let browser = "Unknown Browser";
            let ipAddress = "Unavailable";
            let location = "Unknown Location";

            // Fetch session activity details from Clerk
            try {
                const session = await clerkClient.sessions.getSession(id);
                const activity = session.latestActivity || {};

                device = activity.deviceType || device;

                browser = [
                    activity.browserName,
                    activity.browserVersion
                ].filter(Boolean).join(" ") || browser;

                ipAddress = activity.ipAddress || ipAddress;

                location = [
                    activity.city,
                    activity.country
                ].filter(Boolean).join(", ") || location;

            } catch (activityError) {
                console.error(
                    "Session activity details unavailable:",
                    activityError.message
                );
            }

            // Save login activity in MongoDB
            await LoginActivity.findOneAndUpdate(
                {
                    clerkId: user_id,
                    sessionId: id
                },
                {
                    $set: {
                        device,
                        browser,
                        ipAddress,
                        location,
                        loginAt: created_at
                            ? new Date(created_at)
                            : new Date()
                    }
                },
                {
                    upsert: true,
                    new: true,
                    setDefaultsOnInsert: true
                }
            );
        }

        return res.status(200).json({
            success: true,
            message: "Webhook processed successfully"
        });

    } catch (error) {
        console.error("Clerk Webhook Error:", error);

        return res.status(400).json({
            success: false,
            message: "Webhook verification or processing failed"
        });
    }
};
