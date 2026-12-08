const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PasswordReset = sequelize.define(
  'PasswordReset',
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
    tokenHash: {
      type: DataTypes.STRING(128),
      field: 'token_hash',
      allowNull: false,
    },
    expiresAt: {
      type: DataTypes.DATE,
      field: 'expires_at',
      allowNull: false,
    },
    usedAt: {
      type: DataTypes.DATE,
      field: 'used_at',
      allowNull: true,
    },
  },
  {
    tableName: 'password_resets',
    underscored: true,
    timestamps: true,
  }
);

PasswordReset.associate = (models) => {
  if (models.User) {
    PasswordReset.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
  }
};

module.exports = PasswordReset;
