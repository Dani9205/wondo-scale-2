// models/EmailOtp.js
const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/db'); // Adjust the path to your database configuration

class EmailOtp extends Model { }

EmailOtp.init(
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        email: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        otp: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        expiresAt: {
            type: DataTypes.DATE,
            allowNull: false,
        },
    },
    {
        sequelize,
        modelName: 'EmailOtp',
        tableName: 'email_otps', // Table name in DB
        timestamps: true, // Adds createdAt and updatedAt
    }
);

module.exports = EmailOtp;
