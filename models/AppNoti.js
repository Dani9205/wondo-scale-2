const { DataTypes } = require('sequelize');
const sequelize = require('../config/db'); // Sequelize connection instance

const AppNoti = sequelize.define('AppNoti', {
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    app_notifications_enabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    order_notifications_enabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    booking_notifications_enabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    message_notifications_enabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
}, {
    tableName: 'app_noti',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = AppNoti;
