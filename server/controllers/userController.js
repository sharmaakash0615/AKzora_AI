import User from "../models/User.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import Chat from "../models/Chat.js";
import { sendEmail } from "../services/emailService.js";


// Generate JWT
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: "40d"
    });
};

// API to register user
export const registerUser = async (req, res) => {
    const { name, email, password } = req.body;

    try {
        const userExists = await User.findOne({ email });

        if (userExists) {
            return res.json({
                success: false,
                message: "User already exists"
            });
        }

        const user = await User.create({ name, email, password });
        const token = generateToken(user._id);

        return res.json({
            success: true,
            token
        });

    } catch (error) {
        return res.json({
            success: false,
            message: error.message
        });
    }
};

// API to login user
export const loginUser = async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });

        if (user) {
            const isMatch = await bcrypt.compare(password, user.password);

            if (isMatch) {
                const token = generateToken(user._id);

                return res.json({
                    success: true,
                    token
                });
            }
        }

        return res.json({
            success: false,
            message: "Invalid email or password"
        });

    } catch (error) {
        return res.json({
            success: false,
            message: error.message
        });
    }
};

// API to get user data
export const getUser = async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .select("+chatPinHash -password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const safeUser = user.toObject();

        delete safeUser.chatPinHash;
        delete safeUser.password;

        safeUser.hasChatPin = Boolean(user.chatPinHash);

        return res.status(200).json({
            success: true,
            user: safeUser
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// API to setup 6-digit chat PIN
export const setupChatPin = async (req, res) => {
    try {
        const { pin, confirmPin } = req.body;

        if (!/^\d{6}$/.test(pin || "")) {
            return res.status(400).json({
                success: false,
                message: "PIN must contain exactly 6 digits"
            });
        }

        if (pin !== confirmPin) {
            return res.status(400).json({
                success: false,
                message: "PINs do not match"
            });
        }

        const user = await User.findById(req.user._id)
            .select("+chatPinHash");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (user.chatPinHash) {
            return res.status(400).json({
                success: false,
                message: "Chat PIN is already configured"
            });
        }

        // Hash and save PIN
        user.chatPinHash = await bcrypt.hash(pin, 12);

        await user.save({
            validateModifiedOnly: true
        });

        // Send confirmation email if Email Notifications are enabled
        if (
            user.email &&
            user.notificationPreferences?.emailNotifications === true
        ) {
            try {
                await sendEmail({
                    to: user.email,
                    subject: "Chat PIN Setup Successful - Akzora AI",
                    text: `Hello ${user.name || "User"},

Your 6-digit Chat PIN has been successfully set up on your Akzora AI account.

If you did not perform this action, please review your account security.

For your security, your PIN is not included in this email.

Regards,
Akzora AI Team`,
                    html: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px;">
                            <h2 style="color: #333;">Chat PIN Setup Successful</h2>

                            <p>Hello ${user.name || "User"},</p>

                            <p>Your 6-digit Chat PIN has been successfully set up on your Akzora AI account.</p>

                            <p>If you did not perform this action, please review your account security.</p>

                            <p style="color: #666; font-size: 13px;">
                                For your security, your PIN is not included in this email.
                            </p>

                            <p>Regards,<br/><strong>Akzora AI Team</strong></p>
                        </div>
                    `
                });
            } catch (emailError) {
                console.error(
                    "Chat PIN setup email failed:",
                    emailError.message
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: "Chat PIN setup successful"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// API to verify 6-digit chat PIN
export const verifyChatPin = async (req, res) => {
    try {
        const { pin } = req.body;

        if (!/^\d{6}$/.test(pin || "")) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid 6-digit PIN"
            });
        }

        const user = await User.findById(req.user._id)
            .select("+chatPinHash");

        if (!user || !user.chatPinHash) {
            return res.status(400).json({
                success: false,
                message: "Please setup your chat PIN first"
            });
        }

        const isMatch = await bcrypt.compare(pin, user.chatPinHash);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Incorrect PIN"
            });
        }

        return res.status(200).json({
            success: true,
            message: "PIN verified successfully"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// API to change existing chat PIN


export const changeChatPin = async (req, res) => {
    try {
        const { currentPin, newPin, confirmNewPin } = req.body;

        // Validate current PIN
        if (!/^\d{6}$/.test(currentPin || "")) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid current 6-digit PIN"
            });
        }

        // Validate new PIN
        if (!/^\d{6}$/.test(newPin || "")) {
            return res.status(400).json({
                success: false,
                message: "New PIN must contain exactly 6 digits"
            });
        }

        // Confirm new PIN
        if (newPin !== confirmNewPin) {
            return res.status(400).json({
                success: false,
                message: "New PINs do not match"
            });
        }

        const user = await User.findById(req.user._id)
            .select("+chatPinHash");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (!user.chatPinHash) {
            return res.status(400).json({
                success: false,
                message: "Please setup your chat PIN first"
            });
        }

        // Verify current PIN
        const isMatch = await bcrypt.compare(
            currentPin,
            user.chatPinHash
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Current PIN is incorrect"
            });
        }

        // Prevent using the same PIN
        const isSamePin = await bcrypt.compare(
            newPin,
            user.chatPinHash
        );

        if (isSamePin) {
            return res.status(400).json({
                success: false,
                message: "New PIN must be different from current PIN"
            });
        }

        // Hash and save new PIN
        user.chatPinHash = await bcrypt.hash(newPin, 12);

        await user.save({
            validateModifiedOnly: true
        });

        // Send confirmation email if Email Notifications are enabled
        if (
            user.email &&
            user.notificationPreferences?.emailNotifications === true
        ) {
            try {
                await sendEmail({
                    to: user.email,
                    subject: "Your Akzora AI Chat PIN was changed",
                    text: `
Hello ${user.name || "User"},

Your Akzora AI Chat PIN was successfully changed.

If you made this change, no further action is required.

If you did not make this change, please review your account security immediately.

For your security, your PIN has not been included in this email.

Akzora AI Security Team
                    `.trim()
                });

            } catch (emailError) {
                console.error(
                    "Chat PIN Change Email Error:",
                    emailError.message
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: "Chat PIN changed successfully"
        });

    } catch (error) {
        console.error("Change Chat PIN Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};



 // API to update user profile

export const updateUserProfile = async (req, res) => {
    try {
        const { name, mobile } = req.body;

        // Store previous profile values
        const previousName = req.user.name;
        const previousMobile = req.user.mobile;

        // Validate name
        if (name !== undefined) {
            if (
                typeof name !== "string" ||
                name.trim().length < 2 ||
                name.trim().length > 50
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Name must be between 2 and 50 characters"
                });
            }

            req.user.name = name.trim();
        }

        // Validate mobile number
        if (mobile !== undefined) {
            if (
                typeof mobile !== "string" ||
                (mobile.trim() !== "" &&
                    !/^[0-9+\-\s()]{7,20}$/.test(mobile.trim()))
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid mobile number"
                });
            }

            req.user.mobile = mobile.trim();
        }

        // Check whether profile actually changed
        const nameChanged = previousName !== req.user.name;
        const mobileChanged = previousMobile !== req.user.mobile;

       await req.user.save({ validateModifiedOnly: true });

        // Send profile update confirmation email
        if (
            (nameChanged || mobileChanged) &&
            req.user.email &&
            req.user.notificationPreferences?.emailNotifications === true
        ) {
            try {
                const updatedFields = [];

                if (nameChanged) {
                    updatedFields.push("Name");
                }

                if (mobileChanged) {
                    updatedFields.push("Mobile number");
                }

                await sendEmail({
                    to: req.user.email,
                    subject: "Your Akzora AI profile was updated",
                    text: `
Hello ${req.user.name},

Your Akzora AI profile has been successfully updated.

Updated information:
${updatedFields.map(field => `- ${field}`).join("\n")}

If you did not make this change, please review your account security.

Akzora AI Team
                    `.trim()
                });

            } catch (emailError) {
                // Profile update should succeed even if email fails
                console.error(
                    "Profile Update Email Error:",
                    emailError.message
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: {
                _id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                mobile: req.user.mobile,
                credits: req.user.credits,
                plan: req.user.plan
            }
        });

    } catch (error) {
        console.error("Update User Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};




// API to update Settings preferences
export const updateSettingsPreferences = async (req, res) => {
    try {
        const {
            appearancePreferences,
            chatPreferences,
            notificationPreferences
        } = req.body;

        const allowedAppearance = {
            theme: ["light", "dark", "system"],
            accentColor: ["blue", "purple", "green", "orange", "rose"],
            fontSize: ["small", "medium", "large"],
            chatDensity: ["compact", "comfortable"],
            chatBackground: ["default", "gray", "warm"]
        };

        const allowedChat = [
            "enterToSend",
            "autoScroll",
            "soundNotifications"
        ];

        const allowedNotifications = [
            "emailNotifications",
            "securityAlerts",
            "productUpdates",
            "promotionalEmails",
            "inAppNotifications"
        ];

        const isPlainObject = (value) =>
            value !== null &&
            typeof value === "object" &&
            !Array.isArray(value);

        // Validate request objects
        if (
            (appearancePreferences !== undefined &&
                !isPlainObject(appearancePreferences)) ||
            (chatPreferences !== undefined &&
                !isPlainObject(chatPreferences)) ||
            (notificationPreferences !== undefined &&
                !isPlainObject(notificationPreferences))
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid preferences data"
            });
        }

        // Validate appearance preferences
        if (appearancePreferences) {
            for (const [key, value] of Object.entries(appearancePreferences)) {
                if (
                    !allowedAppearance[key] ||
                    !allowedAppearance[key].includes(value)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid appearance preference: ${key}`
                    });
                }
            }
        }

        // Validate chat preferences
        if (chatPreferences) {
            for (const [key, value] of Object.entries(chatPreferences)) {
                if (key === "defaultModel") {
                    if (
                        typeof value !== "string" ||
                        !value.trim() ||
                        value.length > 100
                    ) {
                        return res.status(400).json({
                            success: false,
                            message: "Invalid default model"
                        });
                    }
                } else if (
                    !allowedChat.includes(key) ||
                    typeof value !== "boolean"
                ) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid chat preference: ${key}`
                    });
                }
            }
        }

        // Validate notification preferences
        if (notificationPreferences) {
            for (const [key, value] of Object.entries(notificationPreferences)) {
                if (
                    !allowedNotifications.includes(key) ||
                    typeof value !== "boolean"
                ) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid notification preference: ${key}`
                    });
                }
            }
        }

        // Save appearance preferences
        if (appearancePreferences) {
            for (const [key, value] of Object.entries(appearancePreferences)) {
                req.user.set(`appearancePreferences.${key}`, value);
            }
        }

        // Save chat preferences
        if (chatPreferences) {
            for (const [key, value] of Object.entries(chatPreferences)) {
                req.user.set(
                    `chatPreferences.${key}`,
                    key === "defaultModel" ? value.trim() : value
                );
            }
        }

        // Save notification preferences
        if (notificationPreferences) {
            for (const [key, value] of Object.entries(notificationPreferences)) {
                req.user.set(`notificationPreferences.${key}`, value);
            }
        }

        await req.user.save({ validateModifiedOnly: true });

        return res.status(200).json({
            success: true,
            message: "Settings preferences updated successfully",
            preferences: {
                appearancePreferences: req.user.appearancePreferences,
                chatPreferences: req.user.chatPreferences,
                notificationPreferences: req.user.notificationPreferences
            }
        });

    } catch (error) {
        console.error("Update Settings Preferences Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// API to get all public images
export const getPublishedImages = async (req, res) => {
    try {
        const userId = String(req.user._id);

        const publishedImageMessages = await Chat.aggregate([
            {
                $match: {
                    userId: userId
                }
            },
            {
                $unwind: "$messages"
            },
            {
                $match: {
                    "messages.isImage": true,
                    "messages.isPublished": true
                }
            },
            {
                $sort: {
                    "messages.timestamp": -1
                }
            },
            {
                $project: {
                    _id: "$messages._id",
                    imageUrl: "$messages.content",
                    userName: "$userName"
                }
            }
        ]);

        return res.status(200).json({
            success: true,
            images: publishedImageMessages
        });

    } catch (error) {
        console.error("Published Images Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};









