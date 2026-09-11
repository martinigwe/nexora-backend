const express = require("express");

const {
  createBusiness,
  getMyBusinesses,
} = require("../controllers/businessController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, createBusiness);
router.get("/", protect, getMyBusinesses);

module.exports = router;