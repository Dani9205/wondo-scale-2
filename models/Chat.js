const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/db');

class Chat extends Model { }

Chat.init({
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  senderId: {
    type: DataTypes.INTEGER,
    references: {
      model: 'users', // references the 'users' table
      key: 'id',
    },
    allowNull: false,
  },
  receiverId: {
    type: DataTypes.INTEGER,
    references: {
      model: 'users',
      key: 'id',
    },
    allowNull: false,
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'text',
  },
  readStatus: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  deletedBy: {
    type: DataTypes.JSON, // Use TEXT instead of LONGTEXT
    allowNull: true,
    defaultValue: [], // Initialize with an empty array as a JSON string
  },
}, {
  sequelize,
  modelName: 'Chat',
  tableName: 'chats',
  timestamps: true,
  // Add indexes here
  indexes: [
    {
      name: 'idx_chats_sender_receiver_created',
      fields: ['senderId', 'receiverId', 'createdAt']
    },
    {
      name: 'idx_chats_receiver_read',
      fields: ['receiverId', 'readStatus']
    },
    {
      name: 'idx_chats_sender_receiver',
      fields: ['senderId', 'receiverId']
    },
    {
      name: 'idx_chats_created_at',
      fields: ['createdAt']
    }
  ]
});

module.exports = Chat;