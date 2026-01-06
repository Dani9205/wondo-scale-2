const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/db'); // Ensure the correct path to your database configuration

class Language extends Model {
 e
   
}

Language.init({
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    uid: {
        type: DataTypes.INTEGER,
        allowNull: false,
        // unique: true, // Ensure this UID is unique
    },
    lang: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    level: {
        type: DataTypes.STRING, // Can also be ENUM('beginner', 'intermediate', 'expert') if levels are predefined
        allowNull: false,
    },
    status: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0, // Default status value can represent 'active'
    },
}, {
    sequelize,
    modelName: 'Language',
    tableName: 'languages',
    timestamps: true, // Enable createdAt and updatedAt by default
});



module.exports = Language;
