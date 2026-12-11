const express = require("express");
const router = express.Router();
const {
  getTransactions,
  addTransaction,
  exportTransactions,
  importTransactions,
  updateTransaction,
  deleteTransaction,
} = require("../controllers/transactionController");
const { protect } = require("../middleware/authMiddleware");

router.route("/")
  .get(protect, getTransactions)
  .post(protect, addTransaction);

router.get("/export", protect, exportTransactions);
router.post("/import", protect, importTransactions);

router.route("/:id")
  .put(protect, updateTransaction)
  .delete(protect, deleteTransaction);

module.exports = router;