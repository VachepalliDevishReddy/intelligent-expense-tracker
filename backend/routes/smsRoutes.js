const crypto = require("crypto");
const express = require("express");
const router = express.Router();
const Transaction = require("../models/Transaction");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");
const { categorizeDescription } = require("../controllers/aiController");
const parseUpiSms = require("../utils/upiSmsParser");

const authenticateIncoming = (req, res, next) => {
  if (req.headers.authorization?.startsWith("Bearer ")) {
    return protect(req, res, next);
  }

  const expectedSecret = process.env.WEBHOOK_SECRET;
  const suppliedSecret = req.get("x-webhook-secret");
  if (!expectedSecret || !suppliedSecret) {
    return res.status(401).json({ message: "Webhook authentication is required" });
  }

  const expected = Buffer.from(expectedSecret);
  const supplied = Buffer.from(suppliedSecret);
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    return res.status(401).json({ message: "Invalid webhook secret" });
  }

  return next();
};

const findWebhookUser = async (phone) => {
  if (typeof phone !== "string" || !phone.trim()) return null;
  const rawPhone = phone.trim().replace(/^whatsapp:/i, "");
  const normalizedPhone = rawPhone.replace(/[^\d+]/g, "");
  const digitsOnly = normalizedPhone.replace(/\D/g, "");
  const candidates = [...new Set([rawPhone, normalizedPhone, digitsOnly, digitsOnly ? `+${digitsOnly}` : ""])]
    .filter(Boolean);
  return User.findOne({ phone: { $in: candidates } }).select("-password");
};

router.post("/incoming", authenticateIncoming, async (req, res) => {
  const message = req.body?.Body ?? req.body?.body ?? req.body?.message;
  const sender = req.body?.Sender
    ?? req.body?.senderId
    ?? req.body?.From
    ?? req.body?.from
    ?? req.body?.sender
    ?? "";
  const parsed = parseUpiSms(message, sender);
  if (!parsed.valid) {
    return res.json({ ignored: true, reason: parsed.reason });
  }

  try {
    const user = req.user || await findWebhookUser(req.body?.From ?? req.body?.from);
    if (!user) {
      return res.json({ ignored: true, reason: "No account matches the sender phone number" });
    }

    const existing = await Transaction.findOne({ user: user._id, utr: parsed.utr });
    if (existing) {
      return res.json({ ignored: true, reason: "Duplicate UTR; transaction was already logged" });
    }

    let category = "General";
    let title = parsed.merchant;
    let needsReview = parsed.needsReview;
    try {
      const suggestion = await categorizeDescription(parsed.merchant);
      category = suggestion.category || "General";
      title = suggestion.cleanTitle || parsed.merchant;
      needsReview = needsReview || suggestion.confidence < 0.6;
    } catch (error) {
      console.error("Failed to categorize UPI transaction:", error.message);
      needsReview = true;
    }

    const transaction = await Transaction.create({
      user: user._id,
      title,
      amount: parsed.amount,
      type: parsed.type,
      category,
      source: "upi_sms",
      utr: parsed.utr,
      rawMessage: String(message).trim(),
      needsReview,
    });

    return res.status(201).json({
      ignored: false,
      reason: needsReview
        ? "Transaction auto-logged and flagged for review"
        : "Transaction auto-logged",
      transaction,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.json({ ignored: true, reason: "Duplicate UTR; transaction was already logged" });
    }
    console.error("Failed to log transaction via SMS:", error.message);
    return res.status(500).json({ message: "Failed to log transaction via SMS" });
  }
});

module.exports = router;
