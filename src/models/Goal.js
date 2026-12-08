const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Goal = sequelize.define(
  'Goal',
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
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    targetAmount: {
      type: DataTypes.DECIMAL(14, 2),
      field: 'target_amount',
      allowNull: false,
    },
    currentAmount: {
      type: DataTypes.DECIMAL(14, 2),
      field: 'current_amount',
      allowNull: false,
      defaultValue: 0.0,
    },
    targetDate: {
      type: DataTypes.DATEONLY,
      field: 'target_date',
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
    },
  },
  {
    tableName: 'goals',
    underscored: true,
    timestamps: true,
  }
);

Goal.associate = (models) => {
  if (models.GoalEntry) {
    Goal.hasMany(models.GoalEntry, {
      foreignKey: 'goalId',
      as: 'entries',
      onDelete: 'CASCADE',
    });
  }
};

module.exports = Goal;
