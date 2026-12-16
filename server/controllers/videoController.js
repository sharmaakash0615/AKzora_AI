
import Video from "../models/Video.js";
import User from "../models/User.js";
import Chat from "../models/Chat.js";

import { generateVideoScript } from "../services/videoAI.js";
import { generateSpeech } from "../services/videoTTS.js";
import { renderVideo } from "../services/videoRenderer.js";

import { hasValidChatUnlockToken } from "../middlewares/chatUnlock.js";

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

// Duration-based credit costs
const VIDEO_CREDIT_COSTS = {
    1: 5,
    3: 8,
    5: 12,
    10: 20
};


// Check whether the user can access the parent chat of a video
const checkVideoChatAccess = async (req, res, chatId) => {
    if (!chatId) return true;

    const chat = await Chat.findOne({
        _id: chatId,
        userId: String(req.user._id)
    });

    if (!chat) {
        res.status(404).json({
            success: false,
            message: "Chat not found."
        });
        return false;
    }

    if (
        chat.isLocked &&
        !hasValidChatUnlockToken(req, chat._id)
    ) {
        res.status(403).json({
            success: false,
            message: "This chat is locked. Please unlock it with your PIN."
        });
        return false;
    }

    return true;
};


// Helper: Update video message inside Chat collection
const updateChatVideoMessage = async ({
    chatId,
    userId,
    videoId,
    content,
    status
}) => {
    if (!chatId) return;

    try {
        await Chat.updateOne(
            {
                _id: chatId,
                userId: String(userId),
                "messages.videoId": String(videoId)
            },
            {
                $set: {
                    "messages.$.content": content,
                    "messages.$.status": status
                }
            }
        );
    } catch (error) {
        console.error("Chat Video Update Error:", error);
    }
};


// Reset daily credits if the reset date has passed
const refreshDailyCredits = async (userId) => {
    const now = new Date();

    const user = await User.findById(userId).select(
        "dailyCreditLimit dailyCreditsRemaining dailyCreditsResetAt"
    );

    if (!user) {
        throw new Error("User not found");
    }

    if (
        user.dailyCreditsResetAt &&
        user.dailyCreditsResetAt > now
    ) {
        return;
    }

    const nextReset = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate() + 1
        )
    );

    await User.updateOne(
        {
            _id: userId,
            dailyCreditsResetAt: user.dailyCreditsResetAt
        },
        {
            $set: {
                dailyCreditsRemaining: user.dailyCreditLimit,
                dailyCreditsResetAt: nextReset
            }
        }
    );
};


// Get available daily and purchased credits
const getAvailableCredits = async (userId) => {
    const now = new Date();

    const user = await User.findById(userId).select(
        "dailyCreditsRemaining purchasedCreditPacks"
    );

    if (!user) {
        throw new Error("User not found");
    }

    const dailyCredits = Math.max(
        0,
        user.dailyCreditsRemaining || 0
    );

    const purchasedCredits = user.purchasedCreditPacks.reduce(
        (total, pack) => {
            if (pack.expiresAt > now) {
                return total + Math.max(0, pack.remainingCredits);
            }

            return total;
        },
        0
    );

    return dailyCredits + purchasedCredits;
};


// Refund the exact credit allocations used by a generation request
const refundCredits = async (userId, allocations = []) => {
    for (const allocation of allocations) {
        if (allocation.type === "daily") {
            await User.updateOne(
                { _id: userId },
                {
                    $inc: {
                        dailyCreditsRemaining: allocation.amount,
                        credits: allocation.amount
                    }
                }
            );
        }

        if (allocation.type === "pack") {
            await User.updateOne(
                {
                    _id: userId,
                    purchasedCreditPacks: {
                        $elemMatch: {
                            _id: allocation.packId,
                            expiresAt: { $gt: new Date() }
                        }
                    }
                },
                {
                    $inc: {
                        "purchasedCreditPacks.$[pack].remainingCredits":
                            allocation.amount,
                        credits: allocation.amount
                    }
                },
                {
                    arrayFilters: [
                        {
                            "pack._id": allocation.packId,
                            "pack.expiresAt": { $gt: new Date() }
                        }
                    ]
                }
            );
        }
    }
};


// Deduct daily credits first, then purchased packs by earliest expiry
const consumeCredits = async (userId, amount) => {
    await refreshDailyCredits(userId);

    const user = await User.findById(userId).select(
        "dailyCreditsRemaining purchasedCreditPacks"
    );

    if (!user) {
        throw new Error("User not found");
    }

    const now = new Date();

    const dailyAvailable = Math.max(
        0,
        user.dailyCreditsRemaining || 0
    );

    const validPacks = [...user.purchasedCreditPacks]
        .filter(
            pack =>
                pack.expiresAt > now &&
                pack.remainingCredits > 0
        )
        .sort((a, b) => a.expiresAt - b.expiresAt);

    const packAvailable = validPacks.reduce(
        (total, pack) => total + pack.remainingCredits,
        0
    );

    if (dailyAvailable + packAvailable < amount) {
        return {
            success: false,
            message: `You need ${amount} credits to generate this video.`
        };
    }

    const allocations = [];
    let remaining = amount;

    // Deduct daily credits first
    const dailyTake = Math.min(dailyAvailable, remaining);

    if (dailyTake > 0) {
        const updatedUser = await User.findOneAndUpdate(
            {
                _id: userId,
                dailyCreditsRemaining: { $gte: dailyTake }
            },
            {
                $inc: {
                    dailyCreditsRemaining: -dailyTake,
                    credits: -dailyTake
                }
            },
            { new: true }
        );

        if (!updatedUser) {
            return {
                success: false,
                message: "Credits changed. Please try again."
            };
        }

        allocations.push({
            type: "daily",
            amount: dailyTake
        });

        remaining -= dailyTake;
    }

    // Deduct purchased packs, earliest expiry first
    if (remaining > 0) {
        for (const pack of validPacks) {
            if (remaining <= 0) break;

            const take = Math.min(
                pack.remainingCredits,
                remaining
            );

            const updatedUser = await User.findOneAndUpdate(
                {
                    _id: userId,
                    purchasedCreditPacks: {
                        $elemMatch: {
                            _id: pack._id,
                            remainingCredits: { $gte: take },
                            expiresAt: { $gt: new Date() }
                        }
                    }
                },
                {
                    $inc: {
                        "purchasedCreditPacks.$[pack].remainingCredits":
                            -take,
                        credits: -take
                    }
                },
                {
                    new: true,
                    arrayFilters: [
                        {
                            "pack._id": pack._id,
                            "pack.remainingCredits": { $gte: take },
                            "pack.expiresAt": { $gt: new Date() }
                        }
                    ]
                }
            );

            if (!updatedUser) {
                continue;
            }

            allocations.push({
                type: "pack",
                packId: pack._id,
                amount: take
            });

            remaining -= take;
        }
    }

    // Roll back partial deductions if another request consumed credits
    if (remaining > 0) {
        await refundCredits(userId, allocations);

        return {
            success: false,
            message: "Credits changed. Please try again."
        };
    }

    const updatedUser = await User.findById(userId).select("credits");

    return {
        success: true,
        allocations,
        credits: updatedUser?.credits ?? 0,
        availableCredits: await getAvailableCredits(userId)
    };
};


// Generate Educational Video
export const generateVideo = async (req, res) => {
    let creditsDeducted = false;
    let creditAllocations = [];
    let video = null;

    const userId = req.user._id;

    const {
        prompt,
        language = "en-US",
        duration = 1,
        chatId = null,
        saveToLibrary = false
    } = req.body;

    try {
        const numericDuration = Number(duration);
        const creditCost = VIDEO_CREDIT_COSTS[numericDuration];

        const shouldSave =
            saveToLibrary === true ||
            saveToLibrary === "true";

        // STEP 1: Validate prompt
        if (!prompt || !prompt.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a video topic or prompt."
            });
        }

        if (!creditCost) {
            return res.status(400).json({
                success: false,
                message: "Invalid video duration."
            });
        }

        if (prompt.trim().length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Prompt cannot exceed 2000 characters."
            });
        }

        // STEP 2: Verify parent chat access
        if (chatId) {
            const canAccess = await checkVideoChatAccess(
                req,
                res,
                chatId
            );

            if (!canAccess) return;
        }

        // STEP 3: Deduct duration-based credits
        const charge = await consumeCredits(userId, creditCost);

        if (!charge.success) {
            return res.status(403).json({
                success: false,
                message: charge.message
            });
        }

        creditAllocations = charge.allocations;
        creditsDeducted = true;

        // STEP 4: Create video record
        video = await Video.create({
            userId: String(userId),
            chatId: chatId || null,
            title: prompt.trim().slice(0, 80),
            prompt: prompt.trim(),
            language,
            duration: numericDuration,
            status: "generating_script",
            progress: 10,
            creditsUsed: creditCost,
            isSaved: false,
            savedAt: null,
            startedAt: new Date()
        });

        // STEP 5: Save user and assistant messages in Chat
        if (chatId) {
            await Chat.updateOne(
                {
                    _id: chatId,
                    userId: String(userId)
                },
                {
                    $push: {
                        messages: {
                            $each: [
                                {
                                    role: "user",
                                    content: prompt.trim(),
                                    isImage: false,
                                    isVideo: false,
                                    timestamp: Date.now()
                                },
                                {
                                    role: "assistant",
                                    content: "",
                                    isImage: false,
                                    isVideo: true,
                                    videoId: String(video._id),
                                    status: "generating_script",
                                    timestamp: Date.now()
                                }
                            ]
                        }
                    }
                }
            );
        }

        // STEP 6: Generate educational script
        const script = await generateVideoScript({
            prompt: prompt.trim(),
            language,
            duration: numericDuration
        });

        if (!script?.scenes?.length) {
            throw new Error("AI did not generate any video scenes.");
        }

        video.title = script.title || video.title;

        video.script = script.scenes
            .map(scene => scene.narration || "")
            .join("\n\n");

        video.scenes = script.scenes;
        video.progress = 30;

        await video.save();

        // STEP 7: Generate speech
        video.status = "generating_audio";
        video.progress = 40;

        await video.save();

        await updateChatVideoMessage({
            chatId,
            userId,
            videoId: video._id,
            content: "",
            status: "generating_audio"
        });

        const speech = await generateSpeech({
            text: video.script,
            voiceName: "Kore"
        });

        if (!speech?.filePath || !speech?.audioUrl) {
            throw new Error("Audio generation failed.");
        }

        video.audioUrl = speech.audioUrl;
        video.audioPath = speech.filePath;
        video.status = "rendering";
        video.progress = 50;

        await video.save();

        await updateChatVideoMessage({
            chatId,
            userId,
            videoId: video._id,
            content: "",
            status: "rendering"
        });

        // STEP 8: Prepare server URL
        const serverBaseUrl = (
            process.env.SERVER_URL ||
            `http://localhost:${process.env.PORT || 3000}`
        ).replace(/\/$/, "");

        const absoluteAudioUrl = speech.audioUrl.startsWith("http")
            ? speech.audioUrl
            : `${serverBaseUrl}${speech.audioUrl}`;

        // STEP 9: Render MP4 using Remotion
        const renderedVideo = await renderVideo({
            videoId: String(video._id),
            scenes: script.scenes,
            audioUrl: absoluteAudioUrl,
            duration: numericDuration,

            onProgress: (renderProgress) => {
                const progress = Math.min(
                    95,
                    50 + Math.round(renderProgress * 0.45)
                );

                Video.updateOne(
                    { _id: video._id },
                    {
                        $set: {
                            status: "rendering",
                            progress
                        }
                    }
                ).catch(error => {
                    console.error("Progress Update Error:", error);
                });
            }
        });

        if (!renderedVideo?.videoUrl) {
            throw new Error("Video rendering failed.");
        }

        const absoluteVideoUrl = renderedVideo.videoUrl.startsWith("http")
            ? renderedVideo.videoUrl
            : `${serverBaseUrl}${renderedVideo.videoUrl}`;

        // STEP 10: Save completed video
        video.videoUrl = absoluteVideoUrl;
        video.videoPath = renderedVideo.filePath;
        video.status = "completed";
        video.progress = 100;
        video.completedAt = new Date();

        video.isSaved = shouldSave;
        video.savedAt = shouldSave ? new Date() : null;

        await video.save();

        // STEP 11: Update assistant message in Chat
        await updateChatVideoMessage({
            chatId,
            userId,
            videoId: video._id,
            content: absoluteVideoUrl,
            status: "completed"
        });

        creditsDeducted = false;

        const updatedUser = await User.findById(userId).select("credits");

        // STEP 12: Return response
        return res.status(201).json({
            success: true,
            message: "Educational video generated successfully!",
            video,
            credits: updatedUser?.credits ?? 0,
            availableCredits: await getAvailableCredits(userId)
        });

    } catch (error) {
        console.error("Video Generation Error:", error);

        if (video) {
            video.status = "failed";
            video.error = error.message;
            video.isSaved = false;
            video.savedAt = null;

            await video.save().catch(saveError => {
                console.error("Video Failure Save Error:", saveError);
            });

            await updateChatVideoMessage({
                chatId: video.chatId,
                userId,
                videoId: video._id,
                content: "",
                status: "failed"
            });
        }

        // Refund exactly what was deducted
        if (creditsDeducted) {
            let refundedUser = null;

            try {
                await refundCredits(userId, creditAllocations);

                refundedUser = await User.findById(userId)
                    .select("credits");
            } catch (refundError) {
                console.error("Video Credit Refund Error:", refundError);
            }

            creditsDeducted = false;

            return res.status(500).json({
                success: false,
                message: "Video generation failed. Your deducted credits have been refunded.",
                credits: refundedUser?.credits
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to generate video."
        });
    }
};


// Get My Videos
// Videos from locked chats are returned only with a valid unlock token.
export const getMyVideos = async (req, res) => {
    try {
        const videos = await Video.find({
            userId: String(req.user._id),
            isSaved: true,
            status: "completed"
        }).sort({ savedAt: -1, createdAt: -1 });

        // Videos without a parent chat remain accessible.
        const chatIds = [
            ...new Set(
                videos
                    .filter(video => video.chatId)
                    .map(video => String(video.chatId))
            )
        ];

        const chats = chatIds.length
            ? await Chat.find({
                _id: { $in: chatIds },
                userId: String(req.user._id)
            }).select("_id isLocked")
            : [];

        const chatMap = new Map(
            chats.map(chat => [String(chat._id), chat])
        );

        const accessibleVideos = videos.filter(video => {
            if (!video.chatId) return true;

            const parentChat = chatMap.get(String(video.chatId));

            // Do not expose videos whose parent chat no longer exists.
            if (!parentChat) return false;

            if (!parentChat.isLocked) return true;

            return hasValidChatUnlockToken(req, parentChat._id);
        });

        return res.status(200).json({
            success: true,
            videos: accessibleVideos
        });

    } catch (error) {
        console.error("Get My Videos Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch saved videos."
        });
    }
};


// Get Single Video
export const getVideoById = async (req, res) => {
    try {
        const video = await Video.findOne({
            _id: req.params.id,
            userId: String(req.user._id)
        });

        if (!video) {
            return res.status(404).json({
                success: false,
                message: "Video not found."
            });
        }

        // Check parent chat lock before returning video data.
        if (video.chatId) {
            const canAccess = await checkVideoChatAccess(
                req,
                res,
                video.chatId
            );

            if (!canAccess) return;
        }

        return res.status(200).json({
            success: true,
            video
        });

    } catch (error) {
        console.error("Get Video Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch video."
        });
    }
};


// Save or Unsave Video
export const updateVideoSaveStatus = async (req, res) => {
    try {
        const { isSaved } = req.body;

        if (typeof isSaved !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isSaved must be a boolean value."
            });
        }

        const video = await Video.findOne({
            _id: req.params.id,
            userId: String(req.user._id),
            status: "completed"
        });

        if (!video) {
            return res.status(404).json({
                success: false,
                message: "Completed video not found."
            });
        }

        if (video.chatId) {
            const canAccess = await checkVideoChatAccess(
                req,
                res,
                video.chatId
            );

            if (!canAccess) return;
        }

        video.isSaved = isSaved;
        video.savedAt = isSaved ? new Date() : null;

        await video.save();

        return res.status(200).json({
            success: true,
            message: isSaved
                ? "Video saved to My Videos."
                : "Video removed from My Videos.",
            video
        });

    } catch (error) {
        console.error("Update Video Save Status Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update video save status."
        });
    }
};


// Delete Video from My Videos
// Only unsaves the video. Original MP4 and chat history are preserved.
export const deleteVideo = async (req, res) => {
    try {
        const video = await Video.findOne({
            _id: req.params.id,
            userId: String(req.user._id),
            isSaved: true
        });

        if (!video) {
            return res.status(404).json({
                success: false,
                message: "Saved video not found."
            });
        }

        if (video.chatId) {
            const canAccess = await checkVideoChatAccess(
                req,
                res,
                video.chatId
            );

            if (!canAccess) return;
        }

        video.isSaved = false;
        video.savedAt = null;

        await video.save();

        return res.status(200).json({
            success: true,
            message: "Video removed from My Videos successfully."
        });

    } catch (error) {
        console.error("Delete Video Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to remove video from My Videos."
        });
    }
};


// Protected Video Streaming
export const streamVideo = async (req, res) => {
    try {
        const video = await Video.findOne({
            _id: req.params.id,
            userId: String(req.user._id),
            status: "completed"
        });

        if (!video) {
            return res.status(404).json({
                success: false,
                message: "Video not found."
            });
        }

        // Verify parent chat access
        if (video.chatId) {
            const canAccess = await checkVideoChatAccess(
                req,
                res,
                video.chatId
            );

            if (!canAccess) return;
        }

        if (!video.videoPath) {
            return res.status(404).json({
                success: false,
                message: "Video file path not found."
            });
        }

        // Verify file exists
        const fileStats = await stat(video.videoPath);
        const fileSize = fileStats.size;

        const range = req.headers.range;

        res.setHeader("Content-Type", "video/mp4");
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader(
            "Cache-Control",
            "private, no-store, no-cache, must-revalidate"
        );
        res.setHeader("X-Content-Type-Options", "nosniff");

        // Full video response when Range is not requested
        if (!range) {
            res.writeHead(200, {
                "Content-Length": fileSize
            });

            createReadStream(video.videoPath).pipe(res);
            return;
        }

        // Parse HTTP Range header
        const match = range.match(/^bytes=(\d*)-(\d*)$/);

        if (!match || (!match[1] && !match[2])) {
            res.setHeader("Content-Range", `bytes */${fileSize}`);
            return res.status(416).end();
        }

        let start;
        let end;

        if (!match[1]) {
            const suffixLength = Number(match[2]);

            if (
                !Number.isSafeInteger(suffixLength) ||
                suffixLength <= 0
            ) {
                res.setHeader("Content-Range", `bytes */${fileSize}`);
                return res.status(416).end();
            }

            start = Math.max(fileSize - suffixLength, 0);
            end = fileSize - 1;
        } else {
            start = Number(match[1]);
            end = match[2] ? Number(match[2]) : fileSize - 1;
        }

        if (
            !Number.isSafeInteger(start) ||
            !Number.isSafeInteger(end) ||
            start < 0 ||
            start >= fileSize ||
            end < start
        ) {
            res.setHeader("Content-Range", `bytes */${fileSize}`);
            return res.status(416).end();
        }

        end = Math.min(end, fileSize - 1);

        const chunkSize = end - start + 1;

        res.writeHead(206, {
            "Content-Range": `bytes ${start}-${end}/${fileSize}`,
            "Content-Length": chunkSize
        });

        createReadStream(video.videoPath, {
            start,
            end
        }).pipe(res);

    } catch (error) {
        if (error.code === "ENOENT") {
            return res.status(404).json({
                success: false,
                message: "Video file not found on server."
            });
        }

        console.error("Stream Video Error:", error);

        if (!res.headersSent) {
            return res.status(500).json({
                success: false,
                message: "Unable to stream video."
            });
        }

        res.destroy(error);
    }
};

