const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Category = sequelize.define(
  'Category',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      field: 'user_id',
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: {
        isIn: [['income', 'expense']],
      },
    },
    icon: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    color: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    isDefault: {
      type: DataTypes.BOOLEAN,
      field: 'is_default',
      allowNull: false,
      defaultValue: false,
    },
    isSystem: {
      type: DataTypes.BOOLEAN,
      field: 'is_system',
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
    tableName: 'categories',
    underscored: true,
    timestamps: true,
  }
);

Category.associate = (models) => {
  if (models.User) {
    Category.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
  }
};

module.exports = Category;