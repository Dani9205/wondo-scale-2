// models/Favourites.js
const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/db'); // Adjust the path to your database configuration

class Favourites extends Model {}

Favourites.init(
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        uid: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        shopperId: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
    },
    {
        sequelize, // Pass the connection instance
        modelName: 'Favourites',
        tableName: 'favourites', // Name of the table in the database
        timestamps: true, // Automatically adds createdAt and updatedAt
    }
);

module.exports = Favourites;
