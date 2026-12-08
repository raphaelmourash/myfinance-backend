const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Budget = sequelize.define(
  'Budget',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      field: 'user_id',
      allowNull: false,
    },
    categoryId: {
      type: DataTypes.INTEGER,
      field: 'category_id',
      allowNull: false,
    },
    month: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    amountLimit: {
      type: DataTypes.DECIMAL(14, 2),
      field: 'amount_limit',
      allowNull: false,
    },
  },
  {
    tableName: 'budgets',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'category_id', 'month', 'year'],
      },
    ],
  }
);

Budget.associate = (models) => {
  if (models.Category) {
    Budget.belongsTo(models.Category, {
      foreignKey: 'categoryId',
      as: 'category',
    });
  }
};

module.exports = Budget;
