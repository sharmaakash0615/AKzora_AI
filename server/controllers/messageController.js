

import Chat from "../models/Chat.js";
import openai from "../configs/openai.js";
import User from "../models/User.js";
import axios from "axios";
import imagekit from "../configs/imageKit.js";
import { hasValidChatUnlockToken } from "../middlewares/chatUnlock.js";

// Credit costs
const IMAGE_GENERATION_CREDITS = 2;
const IMAGE_UNDERSTANDING_CREDITS = 2;

// Reusable locked-chat access check
const canAccessChat = (req, res, chat) => {
  if (!chat) {
    res.status(404).json({
      success: false,
      message: "Chat not found",
    });
    return false;
  }

  if (chat.isLocked && !hasValidChatUnlockToken(req, chat._id)) {
    res.status(403).json({
      success: false,
      message: "This chat is locked. Please unlock it with your PIN.",
    });
    return false;
  }

  return true;
};

// Reset daily credits when the reset time has passed
const refreshDailyCredits = async (userId) => {
  const now = new Date();

  const user = await User.findById(userId).select(
    "dailyCreditLimit dailyCreditsRemaining dailyCreditsResetAt"
  );

  if (!user) throw new Error("User not found");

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
      dailyCreditsResetAt: user.dailyCreditsResetAt,
    },
    {
      $set: {
        dailyCreditsRemaining: user.dailyCreditLimit,
        dailyCreditsResetAt: nextReset,
      },
    }
  );
};

// Get current available credits
const getAvailableCredits = async (userId) => {
  const now = new Date();

  const user = await User.findById(userId).select(
    "dailyCreditsRemaining purchasedCreditPacks"
  );

  if (!user) throw new Error("User not found");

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

// Refund credits using the original deduction allocation
const refundCredits = async (userId, allocations = []) => {
  let refunded = 0;

  for (const allocation of allocations) {
    if (allocation.type === "daily") {
      await User.updateOne(
        { _id: userId },
        {
          $inc: {
            dailyCreditsRemaining: allocation.amount,
            credits: allocation.amount,
          },
        }
      );

      refunded += allocation.amount;
    }

    if (allocation.type === "pack") {
      const now = new Date();

      const result = await User.updateOne(
        {
          _id: userId,
          purchasedCreditPacks: {
            $elemMatch: {
              _id: allocation.packId,
              expiresAt: { $gt: now },
            },
          },
        },
        {
          $inc: {
            "purchasedCreditPacks.$[pack].remainingCredits":
              allocation.amount,
            credits: allocation.amount,
          },
        },
        {
          arrayFilters: [
            {
              "pack._id": allocation.packId,
              "pack.expiresAt": { $gt: now },
            },
          ],
        }
      );

      if (result.modifiedCount > 0) {
        refunded += allocation.amount;
      }
    }
  }

  return refunded;
};

// Deduct credits: daily credits first, then purchased packs
const consumeCredits = async (userId, amount) => {
  await refreshDailyCredits(userId);

  const user = await User.findById(userId).select(
    "dailyCreditsRemaining purchasedCreditPacks"
  );

  if (!user) throw new Error("User not found");

  const now = new Date();

  const dailyAvailable = Math.max(
    0,
    user.dailyCreditsRemaining || 0
  );

  const packAvailable = user.purchasedCreditPacks.reduce(
    (total, pack) => {
      if (pack.expiresAt > now) {
        return total + Math.max(0, pack.remainingCredits);
      }
      return total;
    },
    0
  );

  if (dailyAvailable + packAvailable < amount) {
    return {
      success: false,
      message: "You don't have enough credits",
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
        dailyCreditsRemaining: { $gte: dailyTake },
      },
      {
        $inc: {
          dailyCreditsRemaining: -dailyTake,
          credits: -dailyTake,
        },
      },
      { new: true }
    );

    if (!updatedUser) {
      return {
        success: false,
        message: "Credits changed. Please try again.",
      };
    }

    allocations.push({
      type: "daily",
      amount: dailyTake,
    });

    remaining -= dailyTake;
  }

  // Deduct purchased packs, earliest expiry first
  if (remaining > 0) {
    const packs = [...user.purchasedCreditPacks]
      .filter(
        (pack) =>
          pack.expiresAt > now &&
          pack.remainingCredits > 0
      )
      .sort(
        (a, b) => a.expiresAt - b.expiresAt
      );

    for (const pack of packs) {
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
              expiresAt: { $gt: new Date() },
            },
          },
        },
        {
          $inc: {
            "purchasedCreditPacks.$[pack].remainingCredits":
              -take,
            credits: -take,
          },
        },
        {
          new: true,
          arrayFilters: [
            {
              "pack._id": pack._id,
              "pack.remainingCredits": { $gte: take },
              "pack.expiresAt": { $gt: new Date() },
            },
          ],
        }
      );

      if (!updatedUser) continue;

      allocations.push({
        type: "pack",
        packId: pack._id,
        amount: take,
      });

      remaining -= take;
    }
  }

  // If another request consumed credits concurrently, rollback
  if (remaining > 0) {
    await refundCredits(userId, allocations);

    return {
      success: false,
      message: "Credits changed. Please try again.",
    };
  }

  const updatedUser = await User.findById(userId).select("credits");

  return {
    success: true,
    allocations,
    credits: updatedUser?.credits ?? 0,
    availableCredits: await getAvailableCredits(userId),
  };
};


// Text Message Generation
// Text messages are completely FREE
export const textMessageController = async (req, res) => {
  try {
    const userId = req.user._id;
    const { chatId, prompt } = req.body;

    if (!chatId || !prompt?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Chat ID and prompt are required",
      });
    }

    const chat = await Chat.findOne({
      userId,
      _id: chatId,
    });

    if (!canAccessChat(req, res, chat)) return;

    const { choices } = await openai.chat.completions.create({
      model: "gemini-4-hydrogen",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const aiContent = choices[0]?.message?.content;

    if (!aiContent) {
      throw new Error("AI returned an empty response");
    }

    const userMessage = {
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    };

    const reply = {
      ...choices[0].message,
      timestamp: Date.now(),
      isImage: false,
    };

    chat.messages.push(userMessage);
    chat.messages.push(reply);

    await chat.save();

    return res.json({
      success: true,
      reply,
      credits: req.user.credits,
      message: "Text generation is free",
    });
  } catch (error) {
    console.error("Text Message Error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// Image Generation
export const imageMessageController = async (req, res) => {
  let allocations = [];
  let charged = false;

  try {
    const userId = req.user._id;
    const { prompt, chatId, isPublished } = req.body;

    if (!prompt?.trim() || !chatId) {
      return res.status(400).json({
        success: false,
        message: "Prompt and chatId are required",
      });
    }

    const chat = await Chat.findOne({
      userId,
      _id: chatId,
    });

    if (!canAccessChat(req, res, chat)) return;

    // Charge only when image processing is about to begin
    const charge = await consumeCredits(
      userId,
      IMAGE_GENERATION_CREDITS
    );

    if (!charge.success) {
      return res.status(400).json({
        success: false,
        message: charge.message,
      });
    }

    allocations = charge.allocations;
    charged = true;

    const encodedPrompt = encodeURIComponent(prompt);

    const generatedImageUrl =
      `${process.env.IMAGEKIT_URL_ENDPOINT}/ik-genimg-prompt-${encodedPrompt}/AKzora AI/${Date.now()}.png?tr=w-800,h-800`;

    let aiImageResponse;
    let imageReady = false;

    for (let i = 0; i < 12; i++) {
      aiImageResponse = await axios.get(generatedImageUrl, {
        responseType: "arraybuffer",
      });

      const contentType =
        aiImageResponse.headers["content-type"];

      const isIntermediate =
        aiImageResponse.headers["is-intermediate-response"];

      if (contentType?.startsWith("image/")) {
        imageReady = true;
        break;
      }

      if (isIntermediate !== "true") {
        throw new Error(
          "ImageKit returned an invalid image response"
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 5000)
      );
    }

    if (!imageReady) {
      throw new Error("Image generation timed out");
    }

    const imageBuffer = Buffer.from(aiImageResponse.data);

    if (imageBuffer.length < 1000) {
      throw new Error("Generated image data is too small");
    }

    const contentType =
      aiImageResponse.headers["content-type"];

    const base64Image =
      `data:${contentType};base64,${imageBuffer.toString("base64")}`;

    const uploadResponse = await imagekit.upload({
      file: base64Image,
      fileName: `${Date.now()}.png`,
      folder: "quickgpt",
    });

    const verifyImage = await axios.get(uploadResponse.url, {
      responseType: "arraybuffer",
    });

    const finalContentType =
      verifyImage.headers["content-type"];

    if (!finalContentType?.startsWith("image/")) {
      throw new Error(
        "Uploaded URL is not returning a valid image"
      );
    }

    const reply = {
      role: "assistant",
      content: uploadResponse.url,
      timestamp: Date.now(),
      isImage: true,
      isPublished: Boolean(isPublished),
    };

    chat.messages.push({
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    });

    chat.messages.push(reply);

    await chat.save();

    charged = false;

    const updatedUser = await User.findById(userId).select("credits");

    return res.json({
      success: true,
      reply,
      credits: updatedUser?.credits ?? 0,
      availableCredits: await getAvailableCredits(userId),
    });
  } catch (error) {
    console.error("Image Generation Error:", error.message);

    if (charged) {
      try {
        await refundCredits(userId, allocations);
      } catch (refundError) {
        console.error(
          "Image Credit Refund Error:",
          refundError.message
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// Image Understanding (Vision)
export const visionMessageController = async (req, res) => {
  let allocations = [];
  let charged = false;

  try {
    const userId = req.user._id;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an image",
      });
    }

    const { chatId, prompt } = req.body;

    if (!chatId) {
      return res.status(400).json({
        success: false,
        message: "Chat ID is required",
      });
    }

    const chat = await Chat.findOne({
      userId,
      _id: chatId,
    });

    if (!canAccessChat(req, res, chat)) return;

    // Image upload/understanding costs 2 credits
    const charge = await consumeCredits(
      userId,
      IMAGE_UNDERSTANDING_CREDITS
    );

    if (!charge.success) {
      return res.status(400).json({
        success: false,
        message: charge.message,
      });
    }

    allocations = charge.allocations;
    charged = true;

    const userPrompt =
      prompt?.trim() || "Please describe this image.";

    const imageBase64 = req.file.buffer.toString("base64");

    const imageDataUrl =
      `data:${req.file.mimetype};base64,${imageBase64}`;

    const uploadResponse = await imagekit.upload({
      file: imageDataUrl,
      fileName: `chat-image-${Date.now()}`,
      folder: "akzora-chat-images",
    });

    const { choices } = await openai.chat.completions.create({
      model: "gemini-4-hydrogen",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: userPrompt,
            },
            {
              type: "image_url",
              image_url: {
                url: imageDataUrl,
              },
            },
          ],
        },
      ],
    });

    const aiContent = choices[0]?.message?.content;

    if (!aiContent) {
      throw new Error("AI returned an empty response");
    }

    const userMessage = {
      role: "user",
      content: userPrompt,
      imageUrl: uploadResponse.url,
      timestamp: Date.now(),
      isImage: false,
    };

    const reply = {
      role: "assistant",
      content: aiContent,
      timestamp: Date.now(),
      isImage: false,
    };

    chat.messages.push(userMessage);
    chat.messages.push(reply);

    await chat.save();

    charged = false;

    const updatedUser = await User.findById(userId).select("credits");

    return res.json({
      success: true,
      reply,
      userMessage,
      credits: updatedUser?.credits ?? 0,
      availableCredits: await getAvailableCredits(userId),
    });
  } catch (error) {
    console.error("Vision Message Error:", error.message);

    if (charged) {
      try {
        await refundCredits(userId, allocations);
      } catch (refundError) {
        console.error(
          "Vision Credit Refund Error:",
          refundError.message
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
