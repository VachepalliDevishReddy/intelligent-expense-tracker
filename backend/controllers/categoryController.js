const Category = require("../models/Category");

const handleError = (res, error) => {
  const status = error.code === 11000 ? 409 : error.name === "ValidationError" ? 400 : 500;
  const message = error.code === 11000 ? "A category with this name already exists" : error.message;
  res.status(status).json({ message });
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
  const { name } = req.body;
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
  const { name } = req.body;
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
    category.name = name.trim();
    await category.save();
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
    await category.deleteOne();
    res.json({ message: "Category removed" });
  } catch (error) {
    handleError(res, error);
  }
};
