const { DataTypes } = require("sequelize");
const sequelize = require("../config/db"); // Adjust path if needed
const User = require("./User"); // Import User model

const Offer = sequelize.define(
  "Offer",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    uid: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    shopperId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    // products: {
    //   type: DataTypes.TEXT("long"), // Allows up to 4GB of data
    //   allowNull: false,
    // },
    products: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },

    deliveryDate: {
      type: DataTypes.STRING(255), // Adjusted to DATEONLY to match MySQL `date` type
      allowNull: false,
    },
    deliveryTime: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    price: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    lat: {
      type: DataTypes.DOUBLE,
      allowNull: false,
    },
    lng: {
      type: DataTypes.DOUBLE,
      allowNull: false,
    },
    deliveryLocation: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    shopLat: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    shopLng: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    shopAddress: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT("long"),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("withdraw", "accepted", "decline", "pending", "completed", "refunded", 'delivered', "cancelled"),
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM("default offer", "booking"),
      allowNull: false,
    },
    deliveryFile: {
      type: DataTypes.TEXT("medium"),
      allowNull: true,
    },
    notes: {
      type: DataTypes.TEXT("medium"),
      allowNull: true
    },
    deliveredDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    acceptedDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    completedDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    cancelledDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    cancelReason: {
      type: DataTypes.TEXT("long"),
      allowNull: true,
    },
    refundDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    deletedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    timestamps: true,
    paranoid: true,
    tableName: "offers",
    hooks: {
      beforeUpdate: (offer) => {
        offer.updatedAt = new Date(); // Ensure updatedAt is set on updates
      },
    },
  }
);

// Set up association: Offer belongs to User
Offer.belongsTo(User, { foreignKey: "uid", as: "user" });

module.exports = Offer;
