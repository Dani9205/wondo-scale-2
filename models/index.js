// models/index.js
const sequelize = require('../config/db'); // Sequelize instance
const User = require('./User '); // Import User model
const Language = require('./Language'); // Import Language model

// Define associations after models have been initialized
//User.belongsTo(Language, { foreignKey: 'uid', targetKey: 'uid', as: 'language' });


module.exports = { sequelize, User, Language };
