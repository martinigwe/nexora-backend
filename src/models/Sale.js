const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const Sale = sequelize.define(
  "Sale",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    businessId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    totalAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },

    paymentMethod: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    tableName: "sales",
  }
);

module.exports = Sale;
