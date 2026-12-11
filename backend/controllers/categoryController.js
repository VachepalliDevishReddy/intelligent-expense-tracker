const Category = require("../models/Category");
const Budget = require("../models/Budget");
const Transaction = require("../models/Transaction");

const handleError = (res, error) => {
  const status = error.code === 11000 ? 409 : ["ValidationError", "CastError"].includes(error.name) ? 400 : 500;
  const message = error.code === 11000 ? "A category with this name already exists" : error.message;
  res.status(status).json({ message });
};

const moveBudgetCategory = async (userId, from, to) => {
  if (from === to) return;
  const sourceBudget = await Budget.findOne({ user: userId, category: from });
  if (!sourceBudget) return;

  const targetBudget = await Budget.findOne({ user: userId, category: to });
  if (targetBudget) {
    targetBudget.limit += sourceBudget.limit;
    await targetBudget.save();
    await sourceBudget.deleteOne();
    return;
  }

  sourceBudget.category = to;
  await sourceBudget.save();
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await Category.find({ user: req.user.id }).sort({ name: 1 });
    res.json(categories);
  } catch (error) {
    handleError(res, error);
  }
};

exports.createCategory = async (req, res) => {
  const { name } = req.body || {};
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ message: "Category name is required" });
  }

  try {
    const category = await Category.create({ user: req.user.id, name: name.trim() });
    res.status(201).json(category);
  } catch (error) {
    handleError(res, error);
  }
};

exports.updateCategory = async (req, res) => {
  const { name } = req.body || {};
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ message: "Category name is required" });
  }

  try {
    const category = await Category.findOne({ _id: req.params.id, user: req.user.id });
    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }
    if (category.name === "General") {
      return res.status(400).json({ message: "The General category cannot be renamed" });
    }
    const newName = name.trim();
    const duplicate = await Category.findOne({ user: req.user.id, name: newName });
    if (duplicate && duplicate._id.toString() !== category._id.toString()) {
      return res.status(409).json({ message: "A category with this name already exists" });
    }

    const oldName = category.name;
    category.name = newName;
    await category.save();
    await Transaction.updateMany(
      { user: req.user.id, category: oldName },
      { $set: { category: newName } }
    );
    await moveBudgetCategory(req.user.id, oldName, newName);
    res.json(category);
  } catch (error) {
    handleError(res, error);
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const category = await Category.findOne({ _id: req.params.id, user: req.user.id });
    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }
    if (category.name === "General") {
      return res.status(400).json({ message: "The General category cannot be deleted" });
    }
    if (category.name === "Other") {
      return res.status(400).json({ message: "The Other category is reserved for reassigned transactions" });
    }

    const otherCategory = await Category.findOne({ user: req.user.id, name: "Other" });
    if (!otherCategory) {
      await Category.create({ user: req.user.id, name: "Other" });
    }
    await Transaction.updateMany(
      { user: req.user.id, category: category.name },
      { $set: { category: "Other" } }
    );
    await moveBudgetCategory(req.user.id, category.name, "Other");
    await category.deleteOne();
    res.json({ message: "Category removed" });
  } catch (error) {
    handleError(res, error);
  }
};
