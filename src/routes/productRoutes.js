const express = require("express");

const {
  createProduct,
  getProducts,
  updateProduct,
  deleteProduct,
  getProductByBarcode,
  searchProducts,
  getProductBarcodeImage,
  getLowStockProducts,
  getOutOfStockProducts,
  getStockStatus,
  getRestockRecommendations,
  getInventoryValue
} = require("../controllers/productController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, createProduct);


router.get("/barcode/:barcode", protect, getProductByBarcode);


router.get("/search", protect, searchProducts);

router.get("/:businessId", protect, getProducts);

// Update product
router.put("/:productId", protect, updateProduct);

// Delete product
router.delete("/:productId", protect, deleteProduct);

router.get(
  "/:productId/barcode-image",
  protect,
  getProductBarcodeImage
);

router.get(
  "/business/:businessId/low-stock",
  protect,
  getLowStockProducts
);

router.get(
  "/business/:businessId/out-of-stock",
  protect,
  getOutOfStockProducts
);

router.get(
  "/business/:businessId/stock-status",
  protect,
  getStockStatus
);

router.get(
  "/business/:businessId/restock-recommendations",
  protect,
  getRestockRecommendations
);

router.get(
  "/business/:businessId/inventory-value",
  protect,
  getInventoryValue
);
module.exports = router;