const express = require("express");
const router = express.Router();
const { categorizeTransaction, getAIInsights } = require("../controllers/aiController");
const { protect } = require("../middleware/authMiddleware");

router.post("/categorize", protect, categorizeTransaction);
router.post("/analyze", protect, getAIInsights);

module.exports = router;