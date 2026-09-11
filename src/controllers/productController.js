const { Product, Business, Category } = require("../models");
const { Op } = require("sequelize");
const bwipjs = require("bwip-js");
const sequelize = require("../../config/database");

// CREATE PRODUCT
const createProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      barcode,
      price,
      quantity,
      businessId,
      categoryId,
    } = req.body;

    // Check required fields
    if (!name || price === undefined || !businessId || !categoryId) {
      return res.status(400).json({
        message: "Name, price, business ID and category ID are required",
      });
    }

    // Check that the business belongs to the logged-in owner
    const business = await Business.findOne({
      where: {
        id: businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Check that the category belongs to this business
    const category = await Category.findOne({
      where: {
        id: categoryId,
        businessId,
      },
    });

    if (!category) {
      return res.status(400).json({
        message: "Category does not belong to this business",
      });
    }

    // Generate an internal barcode if the product does not have one
    let productBarcode = barcode;

    if (!productBarcode) {
      productBarcode = `NX${Date.now()}`;
    }

    // Check if this barcode already exists for this business
    const existingProduct = await Product.findOne({
      where: {
        barcode: productBarcode,
        businessId,
      },
    });

    if (existingProduct) {
      return res.status(409).json({
        message: "A product with this barcode already exists",
      });
    }

    // Create product
    const product = await Product.create({
      name,
      description,
      barcode: productBarcode,
      price,
      quantity: quantity || 0,
      businessId,
      categoryId,
    });

    return res.status(201).json({
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    console.error("Create product error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

// GET PRODUCTS FOR A BUSINESS
const getProducts = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Check business ownership
    const business = await Business.findOne({
      where: {
        id: businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    const products = await Product.findAll({
      where: {
        businessId,
      },
    });

    return res.status(200).json({
      products,
    });
  } catch (error) {
    console.error("Get products error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

// UPDATE PRODUCT
const updateProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const {
      name,
      description,
      price,
      quantity,
      categoryId,
    } = req.body;

    const product = await Product.findOne({
      where: {
        id: productId,
      },
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Check that the business belongs to the logged-in owner
    const business = await Business.findOne({
      where: {
        id: product.businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this product",
      });
    }

    // If category is being changed, make sure it belongs to the same business
    if (categoryId) {
      const category = await Category.findOne({
        where: {
          id: categoryId,
          businessId: product.businessId,
        },
      });

      if (!category) {
        return res.status(400).json({
          message: "Category does not belong to this business",
        });
      }

      product.categoryId = categoryId;
    }

    if (name !== undefined) product.name = name;
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = price;
    if (quantity !== undefined) product.quantity = quantity;

    await product.save();

    return res.status(200).json({
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    console.error("Update product error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


// DELETE PRODUCT
const deleteProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    const product = await Product.findOne({
      where: {
        id: productId,
      },
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Check ownership
    const business = await Business.findOne({
      where: {
        id: product.businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this product",
      });
    }

    await product.destroy();

    return res.status(200).json({
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Delete product error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getProductByBarcode = async (req, res) => {
  try {
    const { barcode } = req.params;

    const product = await Product.findOne({
      where: {
        barcode,
      },
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Check that the logged-in user owns the business
    const business = await Business.findOne({
      where: {
        id: product.businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this product",
      });
    }

    return res.status(200).json({
      product,
    });
  } catch (error) {
    console.error("Barcode search error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const searchProducts = async (req, res) => {
  try {
    const { businessId, query } = req.query;

    if (!businessId || !query) {
      return res.status(400).json({
        message: "Business ID and search query are required",
      });
    }

    const business = await Business.findOne({
      where: {
        id: businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    const products = await Product.findAll({
      where: {
        businessId,
        name: {
          [Op.iLike]: `%${query}%`,
        },
      },
    });

    return res.status(200).json({
      products,
    });
  } catch (error) {
    console.error("Search products error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getProductBarcodeImage = async (req, res) => {
  try {
    const { productId } = req.params;

    // Find the product
    const product = await Product.findByPk(productId);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Check that the product belongs to the logged-in owner's business
    const business = await Business.findOne({
      where: {
        id: product.businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this product",
      });
    }

    // Generate barcode image
    const barcodeImage = await bwipjs.toBuffer({
      bcid: "code128",
      text: product.barcode,
      scale: 3,
      height: 10,
      includetext: true,
      textxalign: "center",
    });

    res.set("Content-Type", "image/png");

    return res.send(barcodeImage);
  } catch (error) {
    console.error("Generate barcode error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


const getLowStockProducts = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Find products at or below their reorder level
    const products = await Product.findAll({
      where: {
        businessId,
        quantity: {
          [Op.lte]: sequelize.col("reorderLevel"),
        },
      },
      order: [["quantity", "ASC"]],
    });

    return res.status(200).json({
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Get low stock products error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getOutOfStockProducts = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Find products with zero quantity
    const products = await Product.findAll({
      where: {
        businessId,
        quantity: 0,
      },
      order: [["name", "ASC"]],
    });

    return res.status(200).json({
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Get out of stock products error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getStockStatus = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Get all products belonging to the business
    const products = await Product.findAll({
      where: {
        businessId,
      },
      order: [["name", "ASC"]],
    });

    // Determine the stock status of each product
    const stockStatus = products.map((product) => {
      let status;

      if (product.quantity === 0) {
        status = "out_of_stock";
      } else if (product.quantity <= product.reorderLevel) {
        status = "low_stock";
      } else {
        status = "normal";
      }

      return {
        productId: product.id,
        productName: product.name,
        quantity: product.quantity,
        reorderLevel: product.reorderLevel,
        status,
      };
    });

    return res.status(200).json({
      count: stockStatus.length,
      products: stockStatus,
    });
  } catch (error) {
    console.error("Get stock status error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


const getRestockRecommendations = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Find products that need restocking
    const products = await Product.findAll({
      where: {
        businessId,
        quantity: {
          [Op.lte]: sequelize.col("reorderLevel"),
        },
      },
      order: [["quantity", "ASC"]],
    });

    const recommendations = products.map((product) => {
      let priority;

      if (product.quantity === 0) {
        priority = "urgent";
      } else {
        priority = "high";
      }

      return {
        productId: product.id,
        productName: product.name,
        currentQuantity: product.quantity,
        reorderLevel: product.reorderLevel,
        priority,
      };
    });

    return res.status(200).json({
      count: recommendations.length,
      recommendations,
    });
  } catch (error) {
    console.error(
      "Get restock recommendations error:",
      error
    );

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getInventoryValue = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Get all products belonging to the business
    const products = await Product.findAll({
      where: {
        businessId,
      },
    });

    let totalInventoryValue = 0;

    const inventory = products.map((product) => {
      const value =
        Number(product.price) * Number(product.quantity);

      totalInventoryValue += value;

      return {
        productId: product.id,
        productName: product.name,
        price: Number(product.price),
        quantity: product.quantity,
        inventoryValue: value,
      };
    });

    return res.status(200).json({
      totalInventoryValue,
      products: inventory,
    });
  } catch (error) {
    console.error("Get inventory value error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


module.exports = {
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
};