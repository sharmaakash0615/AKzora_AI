
import { verifyWebhook } from "@clerk/express/webhooks";
import nodemailer from "nodemailer";

import LoginActivity from "../models/LoginActivity.js";
import User from "../models/User.js";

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

// Get approximate location using IP address
const getLocationFromIP = async (ipAddress) => {
    try {
        if (
            !ipAddress ||
            ipAddress === "Unavailable" ||
            ipAddress === "127.0.0.1" ||
            ipAddress === "::1"
        ) {
            return "Unavailable";
        }

        const response = await fetch(
            `https://ipwho.is/${encodeURIComponent(ipAddress)}`,
            {
                signal: AbortSignal.timeout(5000)
            }
        );

        if (!response.ok) {
            return "Unavailable";
        }

        const data = await response.json();

        if (!data.success) {
            return "Unavailable";
        }

        const locationParts = [
            data.city,
            data.region,
            data.country
        ].filter(Boolean);

        return locationParts.length
            ? locationParts.join(", ")
            : "Unavailable";

    } catch (error) {
        console.error("IP Geolocation Error:", error.message);
        return "Unavailable";
    }
};

// Send security alert email
const sendSecurityAlert = async ({
    email,
    device,
    browser,
    ipAddress,
    location,
    loginAt
}) => {
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.SUPPORT_EMAIL,
            pass: process.env.SUPPORT_EMAIL_PASSWORD
        }
    });

    await transporter.sendMail({
        from: `"Akzora AI Security" <${process.env.SUPPORT_EMAIL}>`,
        to: email,
        subject: "New sign-in to your Akzora AI account",
        text: `
Hello,

A new sign-in to your Akzora AI account was detected.

Sign-in details:

Device: ${device}
Browser: ${browser}
IP Address: ${ipAddress}
Approximate Location: ${location}
Login Time: ${loginAt.toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata"
        })}

If this was you, no action is required.

If you do not recognize this activity, please secure your account immediately.

Akzora AI Security Team
        `.trim()
    });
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

            // Extract request details from Clerk webhook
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

            // Get approximate location
            const location = await getLocationFromIP(ipAddress);

            const loginAt = created_at
                ? new Date(created_at)
                : new Date();

            // Create a login record only once per session.
            // The unique compound index prevents duplicate records.
            let isNewSession = false;

            try {
                await LoginActivity.create({
                    clerkId: user_id,
                    sessionId: id,
                    device,
                    browser,
                    ipAddress,
                    location,
                    loginAt
                });

                isNewSession = true;

            } catch (error) {
                // Duplicate webhook delivery for an existing session
                if (error.code === 11000) {
                    console.log(
                        "Duplicate login session ignored:",
                        id
                    );
                } else {
                    throw error;
                }
            }

            console.log("Login activity processed:", {
                sessionId: id,
                isNewSession,
                device,
                browser,
                ipAddress,
                location
            });

            // Send security email only for a newly created session
            if (isNewSession) {
                try {
                    const user = await User.findOne({
                        clerkId: user_id
                    }).select(
                        "email notificationPreferences"
                    );

                    const securityAlertsEnabled =
                        user?.notificationPreferences?.securityAlerts === true;

                    if (
                        user?.email &&
                        securityAlertsEnabled
                    ) {
                        await sendSecurityAlert({
                            email: user.email,
                            device,
                            browser,
                            ipAddress,
                            location,
                            loginAt
                        });

                        console.log(
                            "Security alert email sent:",
                            user.email
                        );

                    } else {
                        console.log(
                            "Security alert email skipped:",
                            "User not found, email unavailable, or security alerts disabled."
                        );
                    }

                } catch (emailError) {
                    // Email failure should not undo login activity
                    console.error(
                        "Security Alert Email Error:",
                        emailError.message
                    );
                }
            }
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
