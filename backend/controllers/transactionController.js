const Transaction = require("../models/Transaction");
const mongoose = require("mongoose");
const { categorizeDescription } = require("./aiController");

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);
const isValidAmount = (amount) => Number.isFinite(Number(amount)) && Number(amount) > 0;
const parseDate = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;
  const normalized = value.trim();
  const calendarDate = normalized.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (calendarDate) {
    const [, year, month, day] = calendarDate;
    const parsedCalendarDate = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
    if (
      Number.isNaN(parsedCalendarDate.getTime())
      || parsedCalendarDate.getUTCFullYear() !== Number(year)
      || parsedCalendarDate.getUTCMonth() !== Number(month) - 1
      || parsedCalendarDate.getUTCDate() !== Number(day)
    ) {
      return null;
    }
  }
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
};

// @desc    Get user transactions
// @route   GET /api/transactions
exports.getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({ user: req.user.id }).sort({ date: -1 });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Add new transaction
// @route   POST /api/transactions
exports.addTransaction = async (req, res) => {
  const { title, amount, type, category, date } = req.body || {};
  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ message: "Title is required" });
  }
  if (!isValidAmount(amount)) {
    return res.status(400).json({ message: "Amount must be greater than zero" });
  }
  if (!["income", "expense"].includes(type)) {
    return res.status(400).json({ message: "Type must be income or expense" });
  }
  if (typeof category !== "string" || !category.trim()) {
    return res.status(400).json({ message: "Category is required" });
  }
  const parsedDate = date === undefined ? undefined : parseDate(date);
  if (date !== undefined && !parsedDate) {
    return res.status(400).json({ message: "Date is invalid" });
  }

  try {
    const transaction = await Transaction.create({
      user: req.user.id,
      title: title.trim(),
      amount: Number(amount),
      type,
      category: category.trim(),
      ...(parsedDate ? { date: parsedDate } : {}),
    });

    res.status(201).json(transaction);
  } catch (error) {
    const status = error.name === "ValidationError" || error.name === "CastError" ? 400 : 500;
    res.status(status).json({ message: error.message });
  }
};

// @desc    Export a user's transactions as CSV
// @route   GET /api/transactions/export
exports.exportTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({ user: req.user.id }).sort({ date: -1 });
    const escapeCsv = (value) => {
      const text = String(value ?? "");
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const rows = [
      ["title", "amount", "type", "category", "date"].join(","),
      ...transactions.map((transaction) => [
        transaction.title,
        transaction.amount,
        transaction.type,
        transaction.category,
        transaction.date.toISOString(),
      ].map(escapeCsv).join(",")),
    ];

    res
      .set("Content-Type", "text/csv; charset=utf-8")
      .set("Content-Disposition", 'attachment; filename="transactions.csv"')
      .send(rows.join("\r\n"));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Import a user's transactions
// @route   POST /api/transactions/import
exports.importTransactions = async (req, res) => {
  const rows = Array.isArray(req.body) ? req.body : req.body?.transactions;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ message: "Provide at least one transaction row" });
  }
  if (rows.length > 1000) {
    return res.status(400).json({ message: "A maximum of 1000 transactions can be imported at once" });
  }

  const transactions = [];
  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 1;
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      return res.status(400).json({ message: `Row ${rowNumber} must be an object` });
    }

    const title = typeof row.title === "string" ? row.title.trim() : "";
    if (!title) {
      return res.status(400).json({ message: `Row ${rowNumber} is missing a title` });
    }

    if (row.amount === undefined || row.amount === null || String(row.amount).trim() === "") {
      return res.status(400).json({ message: `Row ${rowNumber} is missing an amount` });
    }
    const amount = Number(row.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: `Row ${rowNumber} amount must be greater than zero` });
    }

    const type = typeof row.type === "string" ? row.type.trim().toLowerCase() : "";
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({ message: `Row ${rowNumber} has an invalid type` });
    }

    let category = typeof row.category === "string" ? row.category.trim() : "";
    let cleanTitle = title;
    if (!category) {
      try {
        const suggestion = await categorizeDescription(title);
        category = suggestion.category;
        cleanTitle = suggestion.cleanTitle || title;
      } catch (error) {
        console.error(`Failed to categorize imported transaction on row ${rowNumber}:`, error.message);
        return res.status(502).json({ message: `Could not categorize transaction on row ${rowNumber}` });
      }
    }

    let date;
    if (Object.prototype.hasOwnProperty.call(row, "date")) {
      date = parseDate(row.date);
      if (!date) {
        return res.status(400).json({ message: `Row ${rowNumber} has an invalid date` });
      }
    }

    transactions.push({
      user: req.user.id,
      title: cleanTitle,
      amount,
      type,
      category,
      source: "csv_import",
      ...(date ? { date } : {}),
    });
  }

  try {
    const imported = await Transaction.insertMany(transactions, { ordered: true });
    res.status(201).json({ imported: imported.length, transactions: imported });
  } catch (error) {
    const status = error.name === "ValidationError" || error.name === "CastError" ? 400 : 500;
    res.status(status).json({ message: error.message });
  }
};

// @desc    Update a user transaction
// @route   PUT /api/transactions/:id
exports.updateTransaction = async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Transaction ID is invalid" });
  }

  const body = req.body || {};
  const updates = {};

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim()) {
      return res.status(400).json({ message: "Title is required" });
    }
    updates.title = body.title.trim();
  }

  if (body.amount !== undefined) {
    if (!isValidAmount(body.amount)) {
      return res.status(400).json({ message: "Amount must be greater than zero" });
    }
    updates.amount = Number(body.amount);
  }

  if (body.type !== undefined) {
    if (!["income", "expense"].includes(body.type)) {
      return res.status(400).json({ message: "Type must be income or expense" });
    }
    updates.type = body.type;
  }

  if (body.category !== undefined) {
    if (typeof body.category !== "string" || !body.category.trim()) {
      return res.status(400).json({ message: "Category is required" });
    }
    updates.category = body.category.trim();
  }

  if (body.date !== undefined) {
    const date = parseDate(body.date);
    if (!date) {
      return res.status(400).json({ message: "Date is invalid" });
    }
    updates.date = date;
  }

  if (body.needsReview !== undefined) {
    if (typeof body.needsReview !== "boolean") {
      return res.status(400).json({ message: "needsReview must be a boolean" });
    }
    updates.needsReview = body.needsReview;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: "At least one transaction field is required" });
  }

  try {
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      updates,
      { new: true, runValidators: true }
    );
    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }
    res.json(transaction);
  } catch (error) {
    const status = error.name === "ValidationError" || error.name === "CastError" ? 400 : 500;
    res.status(status).json({ message: error.message });
  }
};

// @desc    Delete transaction
// @route   DELETE /api/transactions/:id
exports.deleteTransaction = async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Transaction ID is invalid" });
  }

  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, user: req.user.id });

    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    await transaction.deleteOne();
    res.json({ message: "Transaction removed" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};