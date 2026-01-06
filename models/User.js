const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/db'); // Assuming you have your db.js ready
const Review = require('./Review'); // Import the Review model

class User extends Model {

}

User.init({
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    }, 
    email: {
        type: DataTypes.STRING,
        allowNull: false, // Email cannot be null
        validate: {
            isEmail: true,
        },
    },
    customerId: {
        type: DataTypes.STRING,
        allowNull: true, // Email cannot be null
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,

    },
    password: {
        type: DataTypes.STRING,
        allowNull: false, // Password cannot be null
    },
    thumbnailUrl: {
        type: DataTypes.STRING,
        allowNull: true, // Thumbnail URL cannot be null
    },
    videoUrl: {
        type: DataTypes.STRING,
        allowNull: true, // Video URL cannot be null
    },
    badge: {
        type: DataTypes.BOOLEAN,
        defaultValue: false, // Video URL cannot be null
    },
    authToken: {
        type: DataTypes.STRING,
        allowNull: true, // authToken can be null
    },
    userType: {
        type: DataTypes.ENUM('buyer', 'shopper'), // Enums for userType
        allowNull: false, // userType cannot be null
        defaultValue: 'buyer',
    },
    status: {
        type: DataTypes.INTEGER, // Use INTEGER for status
        allowNull: false, // Status cannot be null
        defaultValue: 0, // Default status value (1 for active) 
    },
    blockStatus: {
        type: DataTypes.INTEGER, // Use INTEGER for block status
        allowNull: false, // Block status cannot be null
        defaultValue: 0, // Default block status value (0 for unblocked)
    },
    dp: {
        type: DataTypes.STRING,
        allowNull: true, // Profile picture can be null
    },
    gender: {
        type: DataTypes.STRING,
        allowNull: true, // Gender can be null
    },
    countryCode: {
        type: DataTypes.STRING,
        allowNull: true, // Country code can be null
    },
    phoneNumber: {
        type: DataTypes.STRING,
        allowNull: true, // Phone number can be null
    },
    phoneOtp: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    phoneOtpExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
    },
    serviceType: {
        type: DataTypes.ENUM('local', 'schedule'), // Restrict to "local" and "schedule"
        allowNull: true,  // It can be null
        defaultValue: 'local',  // Default value is "local"
    },

    address: {
        type: DataTypes.STRING,
        allowNull: true, // Address can be null
    },
    lat: {
        type: DataTypes.DOUBLE,
        allowNull: true, // Latitude can be null
    },
    lng: {
        type: DataTypes.DOUBLE,
        allowNull: true, // Longitude can be null
    },
    about: {
        type: DataTypes.TEXT,
        allowNull: true, // About can be null
    },
    lastSeen: {
        type: DataTypes.DATE,
        allowNull: true, // Last seen can be null
    },
    isOnline: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },
    experience: {
        type: DataTypes.STRING,
        allowNull: true, // Experience can be null
    },
    stripeAccountId: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    accountStatus: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'e.g., deleted, deactivated',
    },
    accountStatusReason: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'e.g., Just need a break, Something else.',
    },
}, {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    timestamps: true,
    paranoid: true, // Enable soft deletes (will create deletedAt)

});

// Define association
User.hasMany(Review, { foreignKey: 'uid', as: 'reviews' });

module.exports = User;
