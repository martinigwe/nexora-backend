"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      "products",
      "reorderLevel",
      {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 5,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn(
      "products",
      "reorderLevel"
    );
  },
};