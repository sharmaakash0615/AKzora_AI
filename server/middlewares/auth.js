// here we are creating a middleware to protect our routes and ensure that only authenticated users can access them. We will use JWT (JSON Web Tokens) for authentication and authorization.
import { getAuth, clerkClient } from "@clerk/express";
import User from "../models/User.js";

export const protect = async (req, res, next) => {
    try {
        const { userId } = getAuth(req);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to continue."
            });
        }

        let user = await User.findOne({ clerkId: userId });

        if (!user) {
            // Fetch user directly using clerkClient
            const clerkUser = await clerkClient.users.getUser(userId);

            const primaryEmail = clerkUser.emailAddresses.find(
                email => email.id === clerkUser.primaryEmailAddressId
            );

            if (!primaryEmail || primaryEmail.verification?.status !== "verified") {
                return res.status(403).json({
                    success: false,
                    message: "A verified email address is required."
                });
            }

            const email = primaryEmail.emailAddress;

            const name =
                [clerkUser.firstName, clerkUser.lastName]
                    .filter(Boolean)
                    .join(" ") || "User";

            user = await User.findOne({ email });

            if (user) {
                user.clerkId = userId;
                user.name = name;
                await user.save();
            } else {
                user = await User.create({
                    clerkId: userId,
                    name,
                    email,
                    credits: 20
                });
            }
        }

        req.user = user;
        next();

    } catch (error) {
        console.error("Clerk authentication error:", error);

        return res.status(401).json({
            success: false,
            message: "Authentication failed. Please sign in again."
        });
    }
};


