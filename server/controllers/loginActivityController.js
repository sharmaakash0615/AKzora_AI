
import LoginActivity from "../models/LoginActivity.js";

// Get recent login activity of the logged-in user
export const getLoginActivity = async (req, res) => {
    try {
        const clerkId = req.user.clerkId;

        const activities = await LoginActivity.find({ clerkId })
            .sort({ loginAt: -1 })
            .limit(50)
            .select("-clerkId -__v");

        return res.status(200).json({
            success: true,
            totalActivities: activities.length,
            activities
        });

    } catch (error) {
        console.error("Get Login Activity Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch login activity"
        });
    }
};
