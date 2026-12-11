const Budget = require("../models/Budget");

const handleError = (res, error) => {
  const status = error.code === 11000 ? 409 : error.name === "ValidationError" ? 400 : 500;
  const message = error.code === 11000 ? "A budget already exists for this category" : error.message;
  res.status(status).json({ message });
};

exports.getBudgets = async (req, res) => {
  try {
    const budgets = await Budget.find({ user: req.user.id }).sort({ category: 1 });
    res.json(budgets);
  } catch (error) {
    handleError(res, error);
  }
};

exports.createBudget = async (req, res) => {
  const { category, limit } = req.body;

  if (typeof category !== "string" || !category.trim() || !Number.isFinite(Number(limit)) || Number(limit) < 0) {
    return res.status(400).json({ message: "Category and a non-negative limit are required" });
  }

  try {
    const budget = await Budget.create({
      user: req.user.id,
      category: category.trim(),
      limit: Number(limit),
    });
    res.status(201).json(budget);
  } catch (error) {
    handleError(res, error);
  }
};

exports.updateBudget = async (req, res) => {
  const updates = {};

  if (req.body.category !== undefined) {
    if (typeof req.body.category !== "string" || !req.body.category.trim()) {
      return res.status(400).json({ message: "Category is required" });
    }
    updates.category = req.body.category.trim();
  }

  if (req.body.limit !== undefined) {
    if (!Number.isFinite(Number(req.body.limit)) || Number(req.body.limit) < 0) {
      return res.status(400).json({ message: "Limit must be a non-negative number" });
    }
    updates.limit = Number(req.body.limit);
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: "At least one budget field is required" });
  }

  try {
    const budget = await Budget.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      updates,
      { new: true, runValidators: true }
    );
    if (!budget) {
      return res.status(404).json({ message: "Budget not found" });
    }
    res.json(budget);
  } catch (error) {
    handleError(res, error);
  }
};

exports.deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!budget) {
      return res.status(404).json({ message: "Budget not found" });
    }
    res.json({ message: "Budget removed" });
  } catch (error) {
    handleError(res, error);
  }
};
