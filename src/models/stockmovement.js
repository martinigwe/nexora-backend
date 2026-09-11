"use strict";

const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class StockMovement extends Model {
    static associate(models) {
      StockMovement.belongsTo(models.Product, {
        foreignKey: "productId",
        as: "product",
      });

      StockMovement.belongsTo(models.Business, {
        foreignKey: "businessId",
        as: "business",
      });

      StockMovement.belongsTo(models.User, {
        foreignKey: "userId",
        as: "user",
      });
    }
  }

  StockMovement.init(
    {
      productId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      businessId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      type: {
        type: DataTypes.ENUM(
          "in",
          "out",
          "adjustment"
        ),
        allowNull: false,
      },

      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      reason: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: "StockMovement",
    }
  );

  return StockMovement;
};