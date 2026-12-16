import { clerkClient, getAuth } from "@clerk/express";

// Get all active sessions of the logged-in user
export const getActiveSessions = async (req, res) => {
    try {
        const clerkId = req.user.clerkId;
        const { sessionId: currentSessionId } = getAuth(req);

        const { data } = await clerkClient.sessions.getSessionList({
            userId: clerkId,
            status: "active",
            limit: 500
        });

        const sessions = data.map((session) => {
            const activity = session.latestActivity || {};

            return {
                id: session.id,
                isCurrent: session.id === currentSessionId,
                status: session.status,
                createdAt: session.createdAt,
                lastActiveAt: session.lastActiveAt,
                expireAt: session.expireAt,

                device: activity.deviceType || "Unknown Device",
                browser: [
                    activity.browserName,
                    activity.browserVersion
                ].filter(Boolean).join(" ") || "Unknown Browser",

                ipAddress: activity.ipAddress || "Unavailable",

                location: [
                    activity.city,
                    activity.country
                ].filter(Boolean).join(", ") || "Unknown Location"
            };
        });

        return res.status(200).json({
            success: true,
            currentSessionId,
            totalSessions: sessions.length,
            sessions
        });

    } catch (error) {
        console.error("Get Active Sessions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch active sessions"
        });
    }
};


// Revoke a specific session
export const revokeSession = async (req, res) => {
    try {
        const clerkId = req.user.clerkId;
        const { sessionId: currentSessionId } = getAuth(req);
        const { id } = req.params;

        if (!id) {
            return res.status(400).json({
                success: false,
                message: "Session ID is required"
            });
        }

        // Prevent revoking the currently logged-in session
        if (id === currentSessionId) {
            return res.status(400).json({
                success: false,
                message: "You cannot revoke your current session here"
            });
        }

        // Verify that the session belongs to the logged-in user
        const { data } = await clerkClient.sessions.getSessionList({
            userId: clerkId,
            status: "active",
            limit: 500
        });

        const targetSession = data.find(
            (session) => session.id === id
        );

        if (!targetSession) {
            return res.status(404).json({
                success: false,
                message: "Active session not found"
            });
        }

        await clerkClient.sessions.revokeSession(id);

        return res.status(200).json({
            success: true,
            message: "Session revoked successfully"
        });

    } catch (error) {
        console.error("Revoke Session Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to revoke session"
        });
    }
};


// Revoke all other active sessions
export const revokeOtherSessions = async (req, res) => {
    try {
        const clerkId = req.user.clerkId;
        const { sessionId: currentSessionId } = getAuth(req);

        if (!currentSessionId) {
            return res.status(400).json({
                success: false,
                message: "Current session could not be identified"
            });
        }

        let offset = 0;
        let totalCount = 0;
        const otherSessionIds = [];

        // Fetch all active sessions with pagination
        do {
            const result = await clerkClient.sessions.getSessionList({
                userId: clerkId,
                status: "active",
                limit: 500,
                offset
            });

            const sessions = result.data || [];
            totalCount = result.totalCount || 0;

            for (const session of sessions) {
                if (session.id !== currentSessionId) {
                    otherSessionIds.push(session.id);
                }
            }

            offset += sessions.length;

            if (sessions.length === 0) break;

        } while (offset < totalCount);

        // Revoke other sessions one by one
        for (const id of otherSessionIds) {
            await clerkClient.sessions.revokeSession(id);
        }

        return res.status(200).json({
            success: true,
            message: "All other sessions have been revoked",
            revokedCount: otherSessionIds.length
        });

    } catch (error) {
        console.error("Revoke Other Sessions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to revoke other sessions"
        });
    }
};
