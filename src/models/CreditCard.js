const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const CreditCard = sequelize.define(
  'CreditCard',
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
    accountId: {
      type: DataTypes.INTEGER,
      field: 'account_id',
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    brand: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    lastFourDigits: {
      type: DataTypes.STRING(4),
      field: 'last_four_digits',
      allowNull: true,
    },
    creditLimit: {
      type: DataTypes.DECIMAL(14, 2),
      field: 'credit_limit',
      allowNull: false,
      defaultValue: 0.0,
    },
    availableLimit: {
      type: DataTypes.DECIMAL(14, 2),
      field: 'available_limit',
      allowNull: false,
      defaultValue: 0.0,
    },
    closingDay: {
      type: DataTypes.INTEGER,
      field: 'closing_day',
      allowNull: false,
      validate: {
        min: 1,
        max: 31,
      },
    },
    dueDay: {
      type: DataTypes.INTEGER,
      field: 'due_day',
      allowNull: false,
      validate: {
        min: 1,
        max: 31,
      },
    },
    color: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
      validate: {
        isIn: [['active', 'inactive', 'blocked']],
      },
    },
  },
  {
    tableName: 'credit_cards',
    underscored: true,
    timestamps: true,
  }
);

CreditCard.associate = (models) => {
  if (models.User) {
    CreditCard.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
  }
  if (models.Account) {
    CreditCard.belongsTo(models.Account, {
      foreignKey: 'accountId',
      as: 'account',
    });
  }
};

module.exports = CreditCard;