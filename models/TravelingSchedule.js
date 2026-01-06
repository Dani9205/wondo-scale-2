const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/db'); // Adjust the path to your database configuration

class TravelingSchedule extends Model {}

TravelingSchedule.init(
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        shopperId: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        fromCountry: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        fromCity: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        toCountry: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        notravelers: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
        },
        toCity: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        status: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0, // You can set a default value if needed
        },
        travelDate: {
            type: DataTypes.DATE,
            allowNull: false,
        },
        returnDate: {
            type: DataTypes.DATE,
            allowNull: true, // In case the user has not specified the return date
        },
    },
    {
        sequelize, // Pass the connection instance
        modelName: 'TravelingSchedule',
        tableName: 'traveling_schedules',
        timestamps: true, // Automatically adds createdAt and updatedAt
        paranoid: true,   // Enables soft deletes (deletedAt column)
    }
);

module.exports = TravelingSchedule;
