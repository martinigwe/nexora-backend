const { Category, Business } = require("../models");

const createCategory = async (req, res) => {
  try {
    const { name, businessId } = req.body;

    // Check required fields
    if (!name || !businessId) {
      return res.status(400).json({
        message: "Category name and business ID are required",
      });
    }

    // Check that the business belongs to the logged-in user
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

    // Create category
    const category = await Category.create({
      name,
      businessId,
    });

    return res.status(201).json({
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    console.error("Create category error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getCategories = async (req, res) => {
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

    const categories = await Category.findAll({
      where: {
        businessId,
      },
    });

    return res.status(200).json({
      categories,
    });
  } catch (error) {
    console.error("Get categories error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

module.exports = {
  createCategory,
  getCategories,
};