const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Transaction = sequelize.define(
  'Transaction',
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
    familyId: {
      type: DataTypes.INTEGER,
      field: 'family_id',
      allowNull: true,
    },
    settlementItemId: {
      type: DataTypes.INTEGER,
      field: 'settlement_item_id',
      allowNull: true,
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
    destinationAccountId: {
      type: DataTypes.INTEGER,
      field: 'destination_account_id',
      allowNull: true,
    },
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: {
        isIn: [['income', 'expense', 'transfer']],
      },
    },
    amount: {
      type: DataTypes.DECIMAL(14, 2),
      allowNull: false,
      validate: {
        min: 0.01,
      },
    },
    description: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    transactionDate: {
      type: DataTypes.DATEONLY,
      field: 'transaction_date',
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'paid',
      validate: {
        isIn: [['pending', 'paid', 'cancelled']],
      },
    },
    installmentNumber: {
      type: DataTypes.INTEGER,
      field: 'installment_number',
      allowNull: true,
    },
    totalInstallments: {
      type: DataTypes.INTEGER,
      field: 'total_installments',
      allowNull: true,
    },
    isRecurring: {
      type: DataTypes.BOOLEAN,
      field: 'is_recurring',
      allowNull: false,
      defaultValue: false,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'transactions',
    underscored: true,
    timestamps: true,
  }
);

Transaction.associate = (models) => {
  if (models.User) {
    Transaction.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
  }
  if (models.Family) {
    Transaction.belongsTo(models.Family, { foreignKey: 'familyId', as: 'family' });
  }
  if (models.Category) {
    Transaction.belongsTo(models.Category, { foreignKey: 'categoryId', as: 'category' });
  }
  if (models.Account) {
    Transaction.belongsTo(models.Account, { foreignKey: 'accountId', as: 'account' });
    Transaction.belongsTo(models.Account, {
      foreignKey: 'destinationAccountId',
      as: 'destinationAccount',
    });
  }
  if (models.CreditCard) {
    Transaction.belongsTo(models.CreditCard, {
      foreignKey: 'creditCardId',
      as: 'creditCard',
    });
  }
};

module.exports = Transaction;