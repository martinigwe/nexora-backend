const express = require("express");

const {
  createSale,
  getSales,
  getSaleById,
  getSalesSummary,
  getSalesComparison,
  getProductSales,
  getProductSalesGrowth,
  getDailySalesTrend,
  getDayOfWeekSales,
  getMonthlySalesTrend
} = require("../controllers/saleController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, createSale);

router.get(
  "/business/:businessId/summary",
  protect,
  getSalesSummary
);

router.get("/business/:businessId", protect, getSales);

router.get(
  "/business/:businessId/comparison",
  protect,
  getSalesComparison
);

router.get(
  "/business/:businessId/products",
  protect,
  getProductSales
);

router.get(
  "/business/:businessId/products/growth",
  protect,
  getProductSalesGrowth
);


router.get(
  "/business/:businessId/daily-trend",
  protect,
  getDailySalesTrend
);

router.get(
  "/business/:businessId/day-of-week",
  protect,
  getDayOfWeekSales
);

router.get(
  "/business/:businessId/monthly-trend",
  protect,
  getMonthlySalesTrend
);


router.get("/:saleId", protect, getSaleById);

module.exports = router;