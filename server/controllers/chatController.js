

// API Controller for creating a new chat

// here we are creating a new chat for the user. We will get the user id from the request object and create a new chat for that user. We will also set the name of the chat to "New Chat" and the userName to the name of the user.






import Chat from "../models/Chat.js";
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { createChatUnlockToken } from "../middlewares/chatUnlock.js";


// Create a new chat
export const createChat = async (req, res) => {
    try {
        const userId = req.user._id;

        const chat = await Chat.create({
            userId,
            messages: [],
            name: "New Chat",
            userName: req.user.name
        });

        return res.status(201).json({
            success: true,
            message: "Chat created successfully",
            chatId: chat._id,
            chat
        });

    } catch (error) {
        console.error("Create Chat Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create chat."
        });
    }
};


// Get all chats of logged-in user
export const getChats = async (req, res) => {
    try {
        const userId = req.user._id;

        const chats = await Chat.find({ userId })
            .sort({ updatedAt: -1 })
            .lean();

        // Never expose locked chat messages through this API
        const safeChats = chats.map(chat => {
            if (chat.isLocked) {
                return {
                    ...chat,
                    messages: []
                };
            }

            return chat;
        });

        return res.json({
            success: true,
            chats: safeChats
        });

    } catch (error) {
        console.error("Get Chats Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch chats."
        });
    }
};


// Rename a chat
export const renameChat = async (req, res) => {
    try {
        const userId = req.user._id;
        const { chatId, name } = req.body;

        if (!chatId || !name?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Chat ID and new name are required."
            });
        }

        const chat = await Chat.findOneAndUpdate(
            { _id: chatId, userId },
            { $set: { name: name.trim() } },
            { returnDocument: "after", runValidators: true }
        );

        if (!chat) {
            return res.status(404).json({
                success: false,
                message: "Chat not found."
            });
        }

        return res.json({
            success: true,
            message: "Chat renamed successfully.",
            chat
        });

    } catch (error) {
        console.error("Rename Chat Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to rename chat."
        });
    }
};


// Pin or unpin a chat
export const updateChatPin = async (req, res) => {
    try {
        const userId = req.user._id;
        const { chatId, isPinned } = req.body;

        if (!chatId || typeof isPinned !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Chat ID and valid pin status are required."
            });
        }

        const chat = await Chat.findOneAndUpdate(
            { _id: chatId, userId },
            {
                $set: {
                    isPinned,
                    pinnedAt: isPinned ? new Date() : null
                }
            },
            { returnDocument: "after" }
        );

        if (!chat) {
            return res.status(404).json({
                success: false,
                message: "Chat not found."
            });
        }

        return res.json({
            success: true,
            message: isPinned
                ? "Chat pinned successfully."
                : "Chat unpinned successfully.",
            chat
        });

    } catch (error) {
        console.error("Update Chat Pin Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update chat pin."
        });
    }
};


// Lock a chat
export const lockChat = async (req, res) => {
    try {
        const userId = req.user._id;
        const { chatId } = req.body;

        if (!chatId) {
            return res.status(400).json({
                success: false,
                message: "Chat ID is required."
            });
        }

        const user = await User.findById(userId)
            .select("+chatPinHash");

        if (!user?.chatPinHash) {
            return res.status(400).json({
                success: false,
                message: "Please set up your 6-digit chat PIN first."
            });
        }

        const chat = await Chat.findOneAndUpdate(
            { _id: chatId, userId },
            {
                $set: {
                    isLocked: true,
                    lockedAt: new Date()
                }
            },
            { returnDocument: "after" }
        );

        if (!chat) {
            return res.status(404).json({
                success: false,
                message: "Chat not found."
            });
        }

        return res.json({
            success: true,
            message: "Chat locked successfully."
        });

    } catch (error) {
        console.error("Lock Chat Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to lock chat."
        });
    }
};


// Unlock a locked chat using 6-digit PIN
export const unlockChat = async (req, res) => {
    try {
        const userId = req.user._id;
        const { chatId, pin } = req.body;

        if (!chatId || !pin) {
            return res.status(400).json({
                success: false,
                message: "Chat ID and PIN are required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(chatId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid chat ID."
            });
        }

        if (!/^\d{6}$/.test(String(pin))) {
            return res.status(400).json({
                success: false,
                message: "PIN must contain exactly 6 digits."
            });
        }

        const chat = await Chat.findOne({
            _id: chatId,
            userId,
            isLocked: true
        });

        if (!chat) {
            return res.status(404).json({
                success: false,
                message: "Locked chat not found."
            });
        }

        const user = await User.findById(userId)
            .select("+chatPinHash");

        if (!user?.chatPinHash) {
            return res.status(400).json({
                success: false,
                message: "Chat PIN has not been configured."
            });
        }

        const isPinValid = await bcrypt.compare(
            String(pin),
            user.chatPinHash
        );

        if (!isPinValid) {
            return res.status(401).json({
                success: false,
                message: "Incorrect PIN. Please try again."
            });
        }

        // Generate a chat-specific 12-hour unlock token
        const unlockToken = createChatUnlockToken({
            userId,
            chatId: chat._id
        });

        return res.status(200).json({
            success: true,
            message: "Chat unlocked for 12 hours.",
            unlockToken,
            expiresIn: 12 * 60 * 60,

            // AppContext reads data.messages
            messages: chat.messages,

            chat: {
                _id: chat._id,
                name: chat.name,
                isLocked: chat.isLocked,
                isPinned: chat.isPinned,
                messages: chat.messages
            }
        });

    } catch (error) {
        console.error("Unlock Chat Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to unlock chat."
        });
    }
};


// Delete a single chat
export const deleteChat = async (req, res) => {
    try {
        const userId = req.user._id;
        const { chatId } = req.body;

        if (!chatId) {
            return res.status(400).json({
                success: false,
                message: "Chat ID is required."
            });
        }

        const deletedChat = await Chat.findOneAndDelete({
            _id: chatId,
            userId
        });

        if (!deletedChat) {
            return res.status(404).json({
                success: false,
                message: "Chat not found."
            });
        }

        return res.json({
            success: true,
            message: "Chat deleted successfully."
        });

    } catch (error) {
        console.error("Delete Chat Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete chat."
        });
    }
};


// Delete all chats of logged-in user
export const deleteAllChats = async (req, res) => {
    try {
        const userId = req.user._id;

        const result = await Chat.deleteMany({ userId });

        return res.status(200).json({
            success: true,
            message: "All chats deleted successfully.",
            deletedCount: result.deletedCount
        });

    } catch (error) {
        console.error("Delete All Chats Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete all chats."
        });
    }
};


// Export all chat data of logged-in user
export const exportMyData = async (req, res) => {
    try {
        const userId = req.user._id;

        const chats = await Chat.find({ userId })
            .sort({ createdAt: 1 })
            .lean();

        const exportData = {
            exportInfo: {
                application: "Akzora AI",
                exportType: "User Data Export",
                exportedAt: new Date().toISOString(),
                format: "JSON"
            },

            account: {
                userId: String(userId),
                name: req.user.name || "User"
            },

            chats: chats.map(chat => ({
                chatId: String(chat._id),
                name: chat.name,
                userName: chat.userName,
                messages: chat.messages || [],
                isPinned: chat.isPinned || false,
                isLocked: chat.isLocked || false,
                createdAt: chat.createdAt,
                updatedAt: chat.updatedAt
            })),

            summary: {
                totalChats: chats.length,
                totalMessages: chats.reduce(
                    (total, chat) =>
                        total + (chat.messages?.length || 0),
                    0
                )
            }
        };

        return res.status(200).json({
            success: true,
            message: "Your data has been exported successfully.",
            data: exportData
        });

    } catch (error) {
        console.error("Export My Data Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to export your data."
        });
    }
};
