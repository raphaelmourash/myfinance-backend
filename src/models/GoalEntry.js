const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const GoalEntry = sequelize.define(
  'GoalEntry',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    goalId: {
      type: DataTypes.INTEGER,
      field: 'goal_id',
      allowNull: false,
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
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(14, 2),
      allowNull: false,
    },
    entryDate: {
      type: DataTypes.DATEONLY,
      field: 'entry_date',
      allowNull: false,
    },
    notes: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  {
    tableName: 'goal_entries',
    underscored: true,
    timestamps: true,
  }
);

GoalEntry.associate = (models) => {
  if (models.Goal) {
    GoalEntry.belongsTo(models.Goal, {
      foreignKey: 'goalId',
      as: 'goal',
    });
  }
};

module.exports = GoalEntry;
