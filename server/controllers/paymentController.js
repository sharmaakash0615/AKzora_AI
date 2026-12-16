

import User from "../models/User.js";
import Payment from "../models/Payment.js";
import Razorpay from "razorpay";
import crypto from "crypto";
import mongoose from "mongoose";

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// Subscription plans
const plans = [
  {
    _id: "basic",
    name: "Basic",
    price: 149,
    dailyCredits: 120,
    planId: process.env.RAZORPAY_PLAN_BASIC,
  },
  {
    _id: "pro",
    name: "Pro",
    price: 249,
    dailyCredits: 250,
    planId: process.env.RAZORPAY_PLAN_PRO,
  },
  {
    _id: "premium",
    name: "Premium",
    price: 349,
    dailyCredits: 380,
    planId: process.env.RAZORPAY_PLAN_PREMIUM,
  },
];

// One-time credit pack
const CREDIT_PACK = {
  _id: "daily-credit-pack",
  name: "Daily Credit Pack",
  price: 20,
  credits: 30,
  validityHours: 24,
};

const getPlan = (planId) =>
  plans.find((plan) => plan._id === planId);

const verifySignature = (body, signature, secret) => {
  if (!signature || !secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest();

  let received;

  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return false;
  }

  return (
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected)
  );
};

// Get available plans
export const getPlans = async (req, res) => {
  try {
    const subscriptionPlans = plans.map(
      ({ planId, ...plan }) => ({
        ...plan,
        paymentType: "subscription",
        configured: Boolean(planId),
      })
    );

    return res.json({
      success: true,
      plans: [
        ...subscriptionPlans,
        {
          ...CREDIT_PACK,
          paymentType: "credit_pack",
          unlimitedPurchases: true,
        },
      ],
    });
  } catch (error) {
    console.error("Get Plans Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch plans",
    });
  }
};

// Create subscription or credit-pack order
export const purchasePlan = async (req, res) => {
  try {
    const { planId } = req.body;
    const userId = req.user._id;

    if (!planId) {
      return res.status(400).json({
        success: false,
        message: "Plan ID is required",
      });
    }

    // Credit pack purchase
    if (planId === CREDIT_PACK._id) {
      const order = await razorpayInstance.orders.create({
        amount: CREDIT_PACK.price * 100,
        currency: "INR",
        receipt: `pack_${Date.now()}`,
        notes: {
          userId: userId.toString(),
          planId: CREDIT_PACK._id,
        },
      });

      await Payment.create({
        userId,
        paymentType: "credit_pack",
        planId: CREDIT_PACK._id,
        amount: CREDIT_PACK.price,
        currency: "INR",
        credits: CREDIT_PACK.credits,
        razorpayOrderId: order.id,
        status: "pending",
        isPaid: false,
      });

      return res.json({
        success: true,
        paymentType: "credit_pack",
        order,
        key: process.env.RAZORPAY_KEY_ID,
      });
    }

    // Subscription purchase
    const plan = getPlan(planId);

    if (!plan) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan",
      });
    }

    if (!plan.planId) {
      return res.status(503).json({
        success: false,
        message: `${plan.name} Razorpay Plan ID is not configured`,
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Prevent creating multiple active subscriptions
    if (
      user.razorpaySubscriptionId &&
      ["active", "authenticated", "pending"].includes(
        user.subscriptionStatus
      )
    ) {
      return res.status(409).json({
        success: false,
        message: "You already have an active or pending subscription",
      });
    }

    const subscription =
      await razorpayInstance.subscriptions.create({
        plan_id: plan.planId,
        customer_notify: 1,
        total_count: 12,
        notes: {
          userId: userId.toString(),
          planId: plan._id,
        },
      });

    try {
      await Payment.create({
        userId,
        paymentType: "subscription",
        planId: plan._id,
        amount: plan.price,
        currency: "INR",
        credits: 0,
        dailyCreditLimit: plan.dailyCredits,
        razorpaySubscriptionId: subscription.id,
        status: "pending",
        isPaid: false,
      });

      await User.updateOne(
        { _id: userId },
        {
          $set: {
            razorpaySubscriptionId: subscription.id,
            subscriptionStatus: "pending",
          },
        }
      );
    } catch (databaseError) {
      // Do not silently leave an untracked subscription.
      try {
        await razorpayInstance.subscriptions.cancel(
          subscription.id
        );
      } catch (cancelError) {
        console.error(
          "Subscription cleanup error:",
          cancelError.message
        );
      }

      throw databaseError;
    }

    return res.json({
      success: true,
      paymentType: "subscription",
      subscription,
      key: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("Purchase Plan Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to initiate payment",
    });
  }
};

// Activate a purchased credit pack exactly once
const activateCreditPack = async (
  payment,
  razorpayPaymentId,
  eventId = null
) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const purchasedAt = new Date();

      const expiresAt = new Date(
        purchasedAt.getTime() +
          CREDIT_PACK.validityHours * 60 * 60 * 1000
      );

      const updatedPayment = await Payment.findOneAndUpdate(
        {
          _id: payment._id,
          status: "pending",
          isPaid: false,
        },
        {
          $set: {
            status: "paid",
            isPaid: true,
            razorpayPaymentId,
            purchasedAt,
            expiresAt,
            razorpayEventId: eventId,
          },
        },
        {
          new: true,
          session,
        }
      );

      // Already processed by checkout or webhook
      if (!updatedPayment) return;

      const updatedUser = await User.updateOne(
        { _id: payment.userId },
        {
          $inc: {
            credits: CREDIT_PACK.credits,
          },
          $push: {
            purchasedCreditPacks: {
              paymentId: razorpayPaymentId,
              totalCredits: CREDIT_PACK.credits,
              remainingCredits: CREDIT_PACK.credits,
              purchasedAt,
              expiresAt,
            },
          },
        },
        { session }
      );

      if (updatedUser.matchedCount !== 1) {
        throw new Error("User not found while activating credit pack");
      }
    });
  } finally {
    await session.endSession();
  }
};

// Activate a successful subscription payment
const activateSubscriptionPayment = async ({
  subscriptionId,
  paymentId,
  planId,
  subscriptionEntity,
  eventId = null,
}) => {
  const plan = getPlan(planId);

  if (!plan) {
    throw new Error("Subscription plan not found");
  }

  const userId =
    subscriptionEntity.notes?.userId;

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Prevent duplicate payment processing
      const existingPayment = await Payment.findOne({
        razorpayPaymentId: paymentId,
        status: "paid",
      }).session(session);

      if (existingPayment) return;

      let payment = await Payment.findOne({
        razorpaySubscriptionId: subscriptionId,
        status: "pending",
      }).session(session);

      if (payment) {
        const updatedPayment = await Payment.findOneAndUpdate(
          {
            _id: payment._id,
            status: "pending",
          },
          {
            $set: {
              status: "paid",
              isPaid: true,
              razorpayPaymentId: paymentId,
              purchasedAt: new Date(),
              razorpayEventId: eventId,
            },
          },
          {
            new: true,
            session,
          }
        );

        if (!updatedPayment) {
          throw new Error("Unable to update subscription payment");
        }

        payment = updatedPayment;
      } else {
        const resolvedUserId = userId;

        if (!resolvedUserId) {
          throw new Error("Subscription user ID is missing");
        }

        const createdPayments = await Payment.create(
          [
            {
              userId: resolvedUserId,
              paymentType: "subscription",
              planId: plan._id,
              amount: plan.price,
              currency: "INR",
              credits: 0,
              dailyCreditLimit: plan.dailyCredits,
              razorpaySubscriptionId: subscriptionId,
              razorpayPaymentId: paymentId,
              status: "paid",
              isPaid: true,
              purchasedAt: new Date(),
              razorpayEventId: eventId,
            },
          ],
          { session }
        );

        payment = createdPayments[0];
      }

      const resolvedUserId = payment.userId || userId;

      if (!resolvedUserId) {
        throw new Error("Subscription user not found");
      }

      const currentUser = await User.findById(
        resolvedUserId
      ).session(session);

      if (!currentUser) {
        throw new Error("User not found");
      }

      const renewalDate = subscriptionEntity.current_end
        ? new Date(subscriptionEntity.current_end * 1000)
        : null;

      await User.updateOne(
        { _id: resolvedUserId },
        {
          $set: {
            plan: plan.name,
            subscriptionStatus: "active",
            razorpaySubscriptionId: subscriptionId,
            subscriptionStartDate:
              currentUser.subscriptionStartDate || new Date(),
            subscriptionRenewalDate: renewalDate,
            dailyCreditLimit: plan.dailyCredits,
            dailyCreditsRemaining: plan.dailyCredits,
            dailyCreditsResetAt: null,
          },
        },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
};

// Verify Razorpay checkout payment
export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      razorpay_subscription_id,
    } = req.body;

    const userId = req.user._id;

    if (!razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Payment details are missing",
      });
    }

    // Subscription verification
    if (razorpay_subscription_id) {
      const payment = await Payment.findOne({
        userId,
        razorpaySubscriptionId: razorpay_subscription_id,
        paymentType: "subscription",
      });

      if (!payment) {
        return res.status(404).json({
          success: false,
          message: "Subscription record not found",
        });
      }

      const valid = verifySignature(
        `${razorpay_payment_id}|${razorpay_subscription_id}`,
        razorpay_signature,
        process.env.RAZORPAY_KEY_SECRET
      );

      if (!valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid subscription signature",
        });
      }

      const plan = getPlan(payment.planId);

      if (!plan) {
        return res.status(400).json({
          success: false,
          message: "Subscription plan not found",
        });
      }

      const razorpayPayment =
        await razorpayInstance.payments.fetch(
          razorpay_payment_id
        );

      if (
        razorpayPayment.status !== "captured" ||
        razorpayPayment.currency !== "INR" ||
        razorpayPayment.amount !== plan.price * 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Subscription payment details do not match",
        });
      }

      const subscription =
        await razorpayInstance.subscriptions.fetch(
          razorpay_subscription_id
        );

      await activateSubscriptionPayment({
        subscriptionId: razorpay_subscription_id,
        paymentId: razorpay_payment_id,
        planId: payment.planId,
        subscriptionEntity: subscription,
      });

      return res.json({
        success: true,
        message: "Subscription payment verified",
      });
    }

    // Credit pack order verification
    if (!razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Order ID is missing",
      });
    }

    const payment = await Payment.findOne({
      userId,
      razorpayOrderId: razorpay_order_id,
      paymentType: "credit_pack",
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    if (payment.status === "paid" || payment.isPaid) {
      return res.json({
        success: true,
        message: "Payment already verified",
      });
    }

    const valid = verifySignature(
      `${razorpay_order_id}|${razorpay_payment_id}`,
      razorpay_signature,
      process.env.RAZORPAY_KEY_SECRET
    );

    if (!valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature",
      });
    }

    const razorpayPayment =
      await razorpayInstance.payments.fetch(
        razorpay_payment_id
      );

    if (
      razorpayPayment.order_id !== payment.razorpayOrderId ||
      razorpayPayment.status !== "captured" ||
      razorpayPayment.amount !== Math.round(payment.amount * 100) ||
      razorpayPayment.currency !== "INR"
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details do not match",
      });
    }

    await activateCreditPack(
      payment,
      razorpay_payment_id
    );

    return res.json({
      success: true,
      message: "30 credits added. Valid for 24 hours.",
    });
  } catch (error) {
    console.error("Verify Payment Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Payment verification failed",
    });
  }
};

// Razorpay webhook
export const razorpayWebhook = async (req, res) => {
  try {
    const signature =
      req.headers["x-razorpay-signature"];

    if (!Buffer.isBuffer(req.body) || !signature) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook request",
      });
    }

    const valid = verifySignature(
      req.body,
      signature,
      process.env.RAZORPAY_WEBHOOK_SECRET
    );

    if (!valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature",
      });
    }

    const event = JSON.parse(req.body.toString("utf8"));
    const eventId = req.headers["x-razorpay-event-id"];

    // Credit pack payment captured
    if (event.event === "payment.captured") {
      const razorpayPayment =
        event.payload?.payment?.entity;

      if (razorpayPayment?.order_id) {
        const payment = await Payment.findOne({
          razorpayOrderId: razorpayPayment.order_id,
          paymentType: "credit_pack",
        });

        if (payment) {
          if (
            razorpayPayment.amount !==
              Math.round(payment.amount * 100) ||
            razorpayPayment.currency !== "INR" ||
            razorpayPayment.status !== "captured"
          ) {
            throw new Error(
              "Credit pack payment details mismatch"
            );
          }

          await activateCreditPack(
            payment,
            razorpayPayment.id,
            eventId
          );
        }
      }
    }

    // Subscription payment charged (initial or renewal)
    if (event.event === "subscription.charged") {
      const subscription =
        event.payload?.subscription?.entity;

      const razorpayPayment =
        event.payload?.payment?.entity;

      if (subscription && razorpayPayment) {
        const pendingPayment = await Payment.findOne({
          razorpaySubscriptionId: subscription.id,
          paymentType: "subscription",
        });

        const planId =
          pendingPayment?.planId ||
          subscription.notes?.planId;

        const plan = getPlan(planId);

        if (!plan) {
          throw new Error("Subscription plan not found");
        }

        if (
          razorpayPayment.status !== "captured" ||
          razorpayPayment.amount !== plan.price * 100 ||
          razorpayPayment.currency !== "INR"
        ) {
          throw new Error(
            "Subscription payment details mismatch"
          );
        }

        await activateSubscriptionPayment({
          subscriptionId: subscription.id,
          paymentId: razorpayPayment.id,
          planId,
          subscriptionEntity: subscription,
          eventId,
        });
      }
    }

    // Subscription activated
    if (event.event === "subscription.activated") {
      const subscription =
        event.payload?.subscription?.entity;

      if (subscription?.id) {
        const payment = await Payment.findOne({
          razorpaySubscriptionId: subscription.id,
          paymentType: "subscription",
        });

        const plan = payment
          ? getPlan(payment.planId)
          : getPlan(subscription.notes?.planId);

        const resolvedUserId =
          payment?.userId || subscription.notes?.userId;

        if (plan && resolvedUserId) {
          await User.updateOne(
            { _id: resolvedUserId },
            {
              $set: {
                plan: plan.name,
                subscriptionStatus: "active",
                razorpaySubscriptionId: subscription.id,
                dailyCreditLimit: plan.dailyCredits,
              },
            }
          );
        }
      }
    }

    // Subscription cancelled
    if (event.event === "subscription.cancelled") {
      const subscription =
        event.payload?.subscription?.entity;

      if (subscription?.id) {
        await User.updateOne(
          { razorpaySubscriptionId: subscription.id },
          {
            $set: {
              subscriptionStatus: "cancelled",
            },
          }
        );

        await Payment.updateMany(
          {
            razorpaySubscriptionId: subscription.id,
            status: "pending",
          },
          {
            $set: {
              status: "cancelled",
            },
          }
        );
      }
    }

    // Subscription halted due to payment failures
    // User model supports "failed", not "halted".
    if (event.event === "subscription.halted") {
      const subscription =
        event.payload?.subscription?.entity;

      if (subscription?.id) {
        await User.updateOne(
          { razorpaySubscriptionId: subscription.id },
          {
            $set: {
              subscriptionStatus: "failed",
            },
          }
        );
      }
    }

    // Failed one-time payment
    if (event.event === "payment.failed") {
      const razorpayPayment =
        event.payload?.payment?.entity;

      if (razorpayPayment?.order_id) {
        await Payment.updateOne(
          {
            razorpayOrderId: razorpayPayment.order_id,
            status: "pending",
          },
          {
            $set: {
              status: "failed",
              isPaid: false,
              razorpayPaymentId: razorpayPayment.id,
              razorpayEventId: eventId || null,
            },
          }
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Webhook processed",
    });
  } catch (error) {
    console.error("Razorpay Webhook Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed",
    });
  }
};
