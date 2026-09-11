const User = require("./User");
const Business = require("./Business");
const Category = require("./Category");
const Product = require("./Product");
const Sale = require("./Sale");
const SaleItem = require("./SaleItem");

// User → Business
User.hasMany(Business, {
  foreignKey: "ownerId",
  as: "businesses",
});

Business.belongsTo(User, {
  foreignKey: "ownerId",
  as: "owner",
});

// Business → Category
Business.hasMany(Category, {
  foreignKey: "businessId",
  as: "categories",
});

Category.belongsTo(Business, {
  foreignKey: "businessId",
  as: "business",
});

// Business → Product
Business.hasMany(Product, {
  foreignKey: "businessId",
  as: "products",
});

Product.belongsTo(Business, {
  foreignKey: "businessId",
  as: "business",
});

// Category → Product
Category.hasMany(Product, {
  foreignKey: "categoryId",
  as: "products",
});

Product.belongsTo(Category, {
  foreignKey: "categoryId",
  as: "category",
});

// Business → Sale
Business.hasMany(Sale, {
  foreignKey: "businessId",
  as: "sales",
});

Sale.belongsTo(Business, {
  foreignKey: "businessId",
  as: "business",
});

// User → Sale
User.hasMany(Sale, {
  foreignKey: "userId",
  as: "sales",
});

Sale.belongsTo(User, {
  foreignKey: "userId",
  as: "user",
});

// Sale → SaleItem
Sale.hasMany(SaleItem, {
  foreignKey: "saleId",
  as: "items",
});

SaleItem.belongsTo(Sale, {
  foreignKey: "saleId",
  as: "sale",
});

// Product → SaleItem
Product.hasMany(SaleItem, {
  foreignKey: "productId",
  as: "saleItems",
});

SaleItem.belongsTo(Product, {
  foreignKey: "productId",
  as: "product",
});

module.exports = {
  User,
  Business,
  Category,
  Product,
  Sale,
  SaleItem,
};