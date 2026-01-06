// models/Wallet.js
const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/db');

class Wallet extends Model { }

Wallet.init(
  {
    id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    balance: {
      type: DataTypes.DECIMAL(60, 2),
      allowNull: false,
      defaultValue: 0.00,
    },
  },
  {
    sequelize,
    modelName: 'Wallet',
    tableName: 'wallets',
    timestamps: true, // automatically adds createdAt and updatedAt
  }
);

module.exports = Wallet;
