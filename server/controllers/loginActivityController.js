
import LoginActivity from "../models/LoginActivity.js";

// Get paginated login activity of the logged-in user
export const getLoginActivity = async (req, res) => {
    try {
        const clerkId = req.user.clerkId;

        // Pagination settings
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 5;
        const skip = (page - 1) * limit;

        // Fetch activities and total count
        const [activities, totalActivities] = await Promise.all([
            LoginActivity.find({ clerkId })
                .sort({ loginAt: -1 })
                .skip(skip)
                .limit(limit)
                .select("-clerkId -__v"),

            LoginActivity.countDocuments({ clerkId })
        ]);

        const totalPages = Math.ceil(totalActivities / limit);

        return res.status(200).json({
            success: true,
            totalActivities,
            currentPage: page,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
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

