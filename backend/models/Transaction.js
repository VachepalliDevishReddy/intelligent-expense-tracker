const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (amount) => amount > 0,
        message: "Amount must be greater than zero",
      },
    },
    type: { type: String, enum: ["income", "expense"], required: true },
    category: { type: String, required: true },
    date: { type: Date, default: Date.now },
    source: { type: String, enum: ["manual", "upi_sms", "csv_import"], default: "manual" },
    utr: { type: String, sparse: true },
    rawMessage: { type: String },
    needsReview: { type: Boolean, default: false },
  },
  { timestamps: true }
);

transactionSchema.index(
  { user: 1, utr: 1 },
  { unique: true, partialFilterExpression: { utr: { $type: "string" } } }
);

module.exports = mongoose.model("Transaction", transactionSchema);