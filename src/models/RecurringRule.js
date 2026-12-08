const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const RecurringRule = sequelize.define(
  'RecurringRule',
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
    accountId: {
      type: DataTypes.INTEGER,
      field: 'account_id',
      allowNull: true,
    },
    creditCardId: {
      type: DataTypes.INTEGER,
      field: 'credit_card_id',
      allowNull: true,
    },
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(14, 2),
      allowNull: false,
    },
    description: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    frequency: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'monthly',
    },
    nextRunDate: {
      type: DataTypes.DATEONLY,
      field: 'next_run_date',
      allowNull: false,
    },
    endDate: {
      type: DataTypes.DATEONLY,
      field: 'end_date',
      allowNull: true,
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'recurring_rules',
    underscored: true,
    timestamps: true,
  }
);

RecurringRule.associate = (models) => {
  if (models.Category) {
    RecurringRule.belongsTo(models.Category, {
      foreignKey: 'categoryId',
      as: 'category',
    });
  }
  if (models.Account) {
    RecurringRule.belongsTo(models.Account, {
      foreignKey: 'accountId',
      as: 'account',
    });
  }
  if (models.CreditCard) {
    RecurringRule.belongsTo(models.CreditCard, {
      foreignKey: 'creditCardId',
      as: 'creditCard',
    });
  }
};

module.exports = RecurringRule;
