const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Account = sequelize.define(
  'Account',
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
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: 'checking',
      validate: {
        isIn: [['checking', 'savings', 'wallet', 'investment', 'other']],
      },
    },
    institution: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    initialBalance: {
      type: DataTypes.DECIMAL(14, 2),
      field: 'initial_balance',
      allowNull: false,
      defaultValue: 0.0,
    },
    currentBalance: {
      type: DataTypes.DECIMAL(14, 2),
      field: 'current_balance',
      allowNull: false,
      defaultValue: 0.0,
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'BRL',
    },
    color: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    icon: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    isDefault: {
      type: DataTypes.BOOLEAN,
      field: 'is_default',
      allowNull: false,
      defaultValue: false,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
      validate: {
        isIn: [['active', 'inactive']],
      },
    },
  },
  {
    tableName: 'accounts',
    underscored: true,
    timestamps: true,
  }
);

Account.associate = (models) => {
  if (models.User) {
    Account.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
  }
};

module.exports = Account;