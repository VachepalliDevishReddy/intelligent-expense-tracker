const Transaction = require("../models/Transaction");
const { categorizeDescription } = require("./aiController");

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
  const { title, amount, type, category, date } = req.body;

  try {
    const transaction = await Transaction.create({
      user: req.user.id,
      title,
      amount,
      type,
      category,
      date,
    });

    res.status(201).json(transaction);
  } catch (error) {
    res.status(500).json({ message: error.message });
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
    if (!Number.isFinite(amount)) {
      return res.status(400).json({ message: `Row ${rowNumber} has an invalid amount` });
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
    if (row.date !== undefined && row.date !== null && String(row.date).trim()) {
      date = new Date(row.date);
      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({ message: `Row ${rowNumber} has an invalid date` });
      }
    }

    transactions.push({
      user: req.user.id,
      title: cleanTitle,
      amount,
      type,
      category,
      ...(date ? { date } : {}),
    });
  }

  try {
    const imported = await Transaction.insertMany(transactions, { ordered: true });
    res.status(201).json({ imported: imported.length, transactions: imported });
  } catch (error) {
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ message: error.message });
  }
};

// @desc    Update a user transaction
// @route   PUT /api/transactions/:id
exports.updateTransaction = async (req, res) => {
  const updates = {};

  if (req.body.title !== undefined) {
    if (typeof req.body.title !== "string" || !req.body.title.trim()) {
      return res.status(400).json({ message: "Title is required" });
    }
    updates.title = req.body.title.trim();
  }

  if (req.body.amount !== undefined) {
    if (!Number.isFinite(Number(req.body.amount))) {
      return res.status(400).json({ message: "Amount must be a number" });
    }
    updates.amount = Number(req.body.amount);
  }

  if (req.body.type !== undefined) {
    if (!["income", "expense"].includes(req.body.type)) {
      return res.status(400).json({ message: "Type must be income or expense" });
    }
    updates.type = req.body.type;
  }

  if (req.body.category !== undefined) {
    if (typeof req.body.category !== "string" || !req.body.category.trim()) {
      return res.status(400).json({ message: "Category is required" });
    }
    updates.category = req.body.category.trim();
  }

  if (req.body.date !== undefined) {
    const date = new Date(req.body.date);
    if (Number.isNaN(date.getTime())) {
      return res.status(400).json({ message: "Date is invalid" });
    }
    updates.date = date;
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
  try {
    const transaction = await Transaction.findById(req.params.id);

    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    if (transaction.user.toString() !== req.user.id) {
      return res.status(401).json({ message: "Not authorized" });
    }

    await transaction.deleteOne();
    res.json({ message: "Transaction removed" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};