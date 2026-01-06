// models/Payment.js
const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/db'); // adjust path as needed

class Payment extends Model {
  //   static associate(models) {
  //     Payment.belongsTo(models.Booking, {
  //       foreignKey: 'bookingId',
  //       as: 'booking'
  //     });
  //   }
}

Payment.init({
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  walletId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },

  orderId: {
    type: DataTypes.STRING(255),
    allowNull: true
  },

  amount: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  status: {
    type: DataTypes.ENUM('deposit', 'refund', 'purchase'),
    allowNull: false,
    defaultValue: 'deposit' // Uncomment if you want a default value
  }
}, {
  sequelize,
  modelName: 'Payment',
  tableName: 'payments',
  timestamps: true // adds createdAt and updatedAt
});

module.exports = Payment;
