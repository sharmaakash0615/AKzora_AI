import mongoose from "mongoose";

const ChatSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            ref: "User",
            required: true,
            index: true
        },

        userName: {
            type: String,
            required: true
        },

        name: {
            type: String,
            required: true
        },

        // Pinned Chat
        isPinned: {
            type: Boolean,
            default: false,
            index: true
        },

        pinnedAt: {
            type: Date,
            default: null
        },

        // Locked Chat
        isLocked: {
            type: Boolean,
            default: false,
            index: true
        },

        lockedAt: {
            type: Date,
            default: null
        },

        messages: [
            {
                isImage: {
                    type: Boolean,
                    default: false
                },

                isVideo: {
                    type: Boolean,
                    default: false
                },

                isPublished: {
                    type: Boolean,
                    default: false
                },

                role: {
                    type: String,
                    required: true,
                    enum: ["user", "assistant"]
                },

                content: {
                    type: String,
                    required: true,
                    default: ""
                },

                imageUrl: {
                    type: String,
                    default: null
                },

                videoId: {
                    type: String,
                    default: null
                },

                status: {
                    type: String,
                    enum: [
                        "queued",
                        "generating_script",
                        "generating_audio",
                        "rendering",
                        "uploading",
                        "completed",
                        "failed",
                        "cancelled",
                        null
                    ],
                    default: null
                },

                timestamp: {
                    type: Number,
                    required: true,
                    default: Date.now
                }
            }
        ]
    },
    {
        timestamps: true
    }
);

// Efficient chat filtering and sorting
ChatSchema.index({ userId: 1, isPinned: 1, pinnedAt: -1 });
ChatSchema.index({ userId: 1, isLocked: 1, lockedAt: -1 });
ChatSchema.index({ userId: 1, updatedAt: -1 });

const Chat = mongoose.model("Chat", ChatSchema);

export default Chat;
