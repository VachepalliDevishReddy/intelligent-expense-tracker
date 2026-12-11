const express = require("express");
const router = express.Router();
const Transaction = require("../models/Transaction");
const User = require("../models/User");

// Webhook endpoint hit by Twilio on incoming SMS
router.post("/incoming", async (req, res) => {
  try {
    const incomingMsg = req.body.Body ? req.body.Body.trim() : "";
    const parts = incomingMsg ? incomingMsg.split(/\s+/) : [];

    if (parts.length >= 2) {
      const title = parts[0];
      const amount = Number(parts[1]);
      const category = parts[2] || "General";

      if (isNaN(amount)) {
        res.type("text/xml");
        return res.send(`<Response><Message>⚠️ Invalid amount! Format: Item Amount Category (e.g. Swiggy 450 Food)</Message></Response>`);
      }

      const senderPhone = req.body.From?.trim();
      let user = senderPhone ? await User.findOne({ phone: senderPhone }) : null;
      if (!user && process.env.NODE_ENV !== "production") {
        user = await User.findOne().sort({ createdAt: 1 });
      }
      if (!user) {
        res.type("text/xml");
        return res.status(404).send("<Response><Message>❌ No account found for this phone number.</Message></Response>");
      }

      await Transaction.create({
        user: user._id,
        title,
        amount,
        type: "expense",
        category,
      });

      res.type("text/xml");
      res.send(`<Response><Message>✅ Logged ₹${amount} for ${title} under ${category}!</Message></Response>`);
    } else {
      res.type("text/xml");
      res.send(`<Response><Message>⚠️ Invalid format! Send text as: Title Amount Category (e.g., Swiggy 450 Food)</Message></Response>`);
    }
  } catch (err) {
    console.error("Failed to log transaction via SMS:", err.message);
    res.type("text/xml");
    res.status(500).send(`<Response><Message>❌ Failed to log transaction via SMS.</Message></Response>`);
  }
});

module.exports = router; // Or module.exports = connectDB for db.js