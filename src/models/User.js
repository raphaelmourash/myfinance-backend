const { DataTypes } = require('sequelize');
const bcrypt = require('bcrypt');
const sequelize = require('../config/database');

const User = sequelize.define(
  'User',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        len: [8, 255],
      },
    },
    phone: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    birthDate: {
      type: DataTypes.DATEONLY,
      field: 'birth_date',
      allowNull: true,
    },
    role: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: 'user',
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: 'active',
    },
  },
  {
    tableName: 'users',
    underscored: true,
    timestamps: true,
    hooks: {
      async beforeCreate(user) {
        if (user.password) {
          user.password = await bcrypt.hash(user.password, 10);
        }
      },
      async beforeUpdate(user) {
        if (user.changed('password') && user.password) {
          user.password = await bcrypt.hash(user.password, 10);
        }
      },
    },
  }
);

User.prototype.checkPassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

module.exports = User;