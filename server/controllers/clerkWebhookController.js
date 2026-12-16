

import { verifyWebhook } from "@clerk/express/webhooks";
import LoginActivity from "../models/LoginActivity.js";

// Identify browser from User-Agent
const getBrowser = (userAgent = "") => {
    if (/Edg\//i.test(userAgent)) return "Microsoft Edge";
    if (/OPR\//i.test(userAgent)) return "Opera";
    if (/Chrome\//i.test(userAgent)) return "Google Chrome";
    if (/Firefox\//i.test(userAgent)) return "Mozilla Firefox";
    if (/Safari\//i.test(userAgent)) return "Safari";

    return "Unknown Browser";
};

// Identify device and operating system
const getDevice = (userAgent = "") => {
    let os = "Unknown OS";
    let type = "Desktop";

    if (/Windows NT 10/i.test(userAgent)) {
        os = "Windows 10/11";
    } else if (/Windows/i.test(userAgent)) {
        os = "Windows";
    } else if (/Android/i.test(userAgent)) {
        os = "Android";
    } else if (/iPhone|iPad|iPod/i.test(userAgent)) {
        os = "iOS";
    } else if (/Mac OS X/i.test(userAgent)) {
        os = "macOS";
    } else if (/Linux/i.test(userAgent)) {
        os = "Linux";
    }

    if (/iPad|Tablet/i.test(userAgent)) {
        type = "Tablet";
    } else if (/Mobile|Android|iPhone|iPod/i.test(userAgent)) {
        type = "Mobile";
    }

    return `${os} (${type})`;
};

export const handleClerkWebhook = async (req, res) => {
    try {
        // Verify Clerk webhook signature
        const event = await verifyWebhook(req);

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

            // Read request details from Clerk webhook
            const httpRequest =
                event.event_attributes?.http_request || {};

            const userAgent = httpRequest.user_agent || "";

            const device = userAgent
                ? getDevice(userAgent)
                : "Unknown Device";

            const browser = userAgent
                ? getBrowser(userAgent)
                : "Unknown Browser";

            const ipAddress =
                httpRequest.client_ip || "Unavailable";

            // Clerk webhook does not guarantee city/country.
            const location = "Unavailable";

            // Save or update login activity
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

            console.log("Login activity saved:", {
                sessionId: id,
                device,
                browser,
                ipAddress
            });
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
