
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const purchasedCreditPackSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      default: null,
    },
    totalCredits: {
      type: Number,
      required: true,
      min: 0,
    },
    remainingCredits: {
      type: Number,
      required: true,
      min: 0,
    },
    purchasedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { _id: true }
);

// Appearance preferences
const appearancePreferencesSchema = new mongoose.Schema(
  {
    theme: {
      type: String,
      enum: ["light", "dark", "system"],
      default: "light",
    },
    accentColor: {
      type: String,
      enum: ["blue", "purple", "green", "orange", "rose"],
      default: "blue",
    },
    fontSize: {
      type: String,
      enum: ["small", "medium", "large"],
      default: "medium",
    },
    chatDensity: {
      type: String,
      enum: ["compact", "comfortable"],
      default: "comfortable",
    },
    chatBackground: {
      type: String,
      enum: ["default", "gray", "warm"],
      default: "default",
    },
  },
  { _id: false }
);

// Chat preferences
const chatPreferencesSchema = new mongoose.Schema(
  {
    enterToSend: {
      type: Boolean,
      default: true,
    },
    autoScroll: {
      type: Boolean,
      default: true,
    },
    soundNotifications: {
      type: Boolean,
      default: false,
    },
    defaultModel: {
      type: String,
      default: "default",
    },
  },
  { _id: false }
);

// Notification preferences
const notificationPreferencesSchema = new mongoose.Schema(
  {
    emailNotifications: {
      type: Boolean,
      default: true,
    },
    securityAlerts: {
      type: Boolean,
      default: true,
    },
    productUpdates: {
      type: Boolean,
      default: false,
    },
    promotionalEmails: {
      type: Boolean,
      default: false,
    },
    inAppNotifications: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    // Authentication
    clerkId: {
      type: String,
      unique: true,
      sparse: true,
    },

    name: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
    },

    mobile: {
      type: String,
      default: "",
    },

    password: {
      type: String,
      default: undefined,
    },

    // Settings preferences
    appearancePreferences: {
      type: appearancePreferencesSchema,
      default: () => ({}),
    },

    chatPreferences: {
      type: chatPreferencesSchema,
      default: () => ({}),
    },

    notificationPreferences: {
      type: notificationPreferencesSchema,
      default: () => ({}),
    },

    // Legacy credits field
    credits: {
      type: Number,
      default: 20,
      min: 0,
    },

    // Subscription plan
    plan: {
      type: String,
      enum: ["Free", "Basic", "Pro", "Premium"],
      default: "Free",
    },

    subscriptionStatus: {
      type: String,
      enum: [
        "inactive",
        "active",
        "authenticated",
        "pending",
        "cancelled",
        "expired",
        "failed",
        "halted",
      ],
      default: "inactive",
    },

    razorpaySubscriptionId: {
      type: String,
      default: null,
    },

    subscriptionStartDate: {
      type: Date,
      default: null,
    },

    subscriptionRenewalDate: {
      type: Date,
      default: null,
    },

    // Daily plan credits
    dailyCreditLimit: {
      type: Number,
      default: 20,
      min: 0,
    },

    dailyCreditsRemaining: {
      type: Number,
      default: 20,
      min: 0,
    },

    dailyCreditsResetAt: {
      type: Date,
      default: Date.now,
    },

    // Purchased credit packs
    purchasedCreditPacks: {
      type: [purchasedCreditPackSchema],
      default: [],
    },

    // Activity streak
    currentStreak: {
      type: Number,
      default: 0,
      min: 0,
    },

    longestStreak: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastActiveDate: {
      type: Date,
      default: null,
    },

    // Chat PIN security
    chatPinHash: {
      type: String,
      select: false,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

// Password hashing
userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

const User = mongoose.model("User", userSchema);

export default User;
